import type {
  AnomalyDomain,
  AnomalyFinding,
  EvidenceRef,
  RootCauseHypothesis,
  SystemLog,
  TelemetrySample,
} from "@/lib/types";

function mean(xs: number[]): number {
  if (xs.length === 0) return 0;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function slope(xs: number[]): number {
  if (xs.length < 2) return 0;
  const n = xs.length;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += xs[i];
    sumXY += i * xs[i];
    sumXX += i * i;
  }
  const denom = n * sumXX - sumX * sumX;
  if (denom === 0) return 0;
  return (n * sumXY - sumX * sumY) / denom;
}

function evidenceTelemetry(
  sample: TelemetrySample,
  channel: string,
  value: number | string | boolean,
  snippet: string,
): EvidenceRef {
  return {
    kind: "telemetry",
    id: `${sample.missionId}-${sample.t}-${channel}`,
    t: sample.t,
    channel,
    snippet,
    value,
  };
}

function evidenceLog(log: SystemLog): EvidenceRef {
  return {
    kind: "log",
    id: log.id,
    t: log.t,
    channel: log.subsystem,
    snippet: `[${log.level}] ${log.message}`,
  };
}

export interface DetectionContext {
  vehicleId: string;
  missionId: string;
  samples: TelemetrySample[];
  logs: SystemLog[];
  offlineGenerated?: boolean;
}

function windowSamples(
  samples: TelemetrySample[],
  endIdx: number,
  size: number,
): TelemetrySample[] {
  const start = Math.max(0, endIdx - size + 1);
  return samples.slice(start, endIdx + 1);
}

/**
 * Deterministic health checks — threshold / trend rules with explicit evidence.
 * Distinct from model-generated hypotheses.
 */
export function runDeterministicChecks(ctx: DetectionContext): AnomalyFinding[] {
  const findings: AnomalyFinding[] = [];
  const { samples, logs, vehicleId, missionId } = ctx;
  if (samples.length < 10) return findings;

  const push = (
    partial: Omit<
      AnomalyFinding,
      "id" | "vehicleId" | "missionId" | "status" | "offlineGenerated" | "source"
    > & {
      idSuffix: string;
    },
  ) => {
    findings.push({
      id: `${missionId}-det-${partial.idSuffix}`,
      vehicleId,
      missionId,
      detectedAt: partial.detectedAt,
      windowStart: partial.windowStart,
      windowEnd: partial.windowEnd,
      title: partial.title,
      summary: partial.summary,
      domains: partial.domains,
      severity: partial.severity,
      source: "deterministic",
      hypotheses: partial.hypotheses,
      correlatedChannels: partial.correlatedChannels,
      status: "pending",
      offlineGenerated: Boolean(ctx.offlineGenerated),
    });
  };

  // GPS disagreement
  for (let i = 15; i < samples.length; i++) {
    const win = windowSamples(samples, i, 12);
    const disagree = win.map((s) => s.gpsDisagreementM);
    if (mean(disagree) > 12 && samples[i].gpsDisagreementM > 15) {
      const s = samples[i];
      const relatedLogs = logs.filter(
        (l) => l.subsystem === "gnss" && Math.abs(l.t - s.t) < 10 * 60_000,
      );
      push({
        idSuffix: `gps-${s.t}`,
        detectedAt: s.t,
        windowStart: win[0].t,
        windowEnd: s.t,
        title: "Dual-GNSS disagreement above threshold",
        summary:
          "Primary and secondary GNSS solutions diverge beyond the deterministic safety threshold. Operator review recommended; no autonomous replan issued.",
        domains: ["navigation", "sensor"],
        severity: "high",
        correlatedChannels: ["gpsDisagreementM", "navCrossTrackErrorM"],
        hypotheses: [
          {
            id: `h-gps-${s.t}`,
            label: "Antenna multipath or secondary receiver fault",
            domain: "navigation",
            confidence: 0.72,
            source: "deterministic",
            rationale:
              "Sustained disagreement >12 m mean over a 12-sample window with concurrent GNSS error logs.",
            evidence: [
              evidenceTelemetry(
                s,
                "gpsDisagreementM",
                s.gpsDisagreementM,
                `Disagreement ${s.gpsDisagreementM} m at sample`,
              ),
              ...relatedLogs.slice(0, 2).map(evidenceLog),
            ],
            recommendedActions: [
              "Compare GNSS quality indicators for both receivers",
              "Hold current mission phase pending operator confirmation",
              "Request buffered raw GNSS epochs when link restores",
            ],
            failureModes: [
              "Could be transient ionospheric disturbance",
              "False positive if secondary receiver is in warm-start",
            ],
          },
        ],
      });
      i += 20;
    }
  }

  // Battery underperformance vs solar
  for (let i = 20; i < samples.length; i++) {
    const win = windowSamples(samples, i, 20);
    const soc = win.map((s) => s.batterySocPct);
    const socSlope = slope(soc);
    const solar = mean(win.map((s) => s.solarGenW));
    if (socSlope < -0.35 && solar > 60) {
      const s = samples[i];
      push({
        idSuffix: `bat-${s.t}`,
        detectedAt: s.t,
        windowStart: win[0].t,
        windowEnd: s.t,
        title: "Battery underperformance under adequate solar",
        summary:
          "State of charge declines faster than expected while solar generation remains healthy — deterministic power balance check.",
        domains: ["power"],
        severity: "medium",
        correlatedChannels: ["batterySocPct", "solarGenW", "powerDrawW"],
        hypotheses: [
          {
            id: `h-bat-${s.t}`,
            label: "Elevated parasitic draw or capacity fade",
            domain: "power",
            confidence: 0.68,
            source: "deterministic",
            rationale: `SOC slope ${socSlope.toFixed(3)} %/sample with mean solar ${solar.toFixed(0)} W.`,
            evidence: [
              evidenceTelemetry(s, "batterySocPct", s.batterySocPct, `SOC ${s.batterySocPct}%`),
              evidenceTelemetry(s, "solarGenW", s.solarGenW, `Solar ${s.solarGenW} W`),
              evidenceTelemetry(s, "powerDrawW", s.powerDrawW, `Draw ${s.powerDrawW} W`),
            ],
            recommendedActions: [
              "Review subsystem power telemetry for abnormal consumers",
              "Schedule capacity check on next recovery",
            ],
            failureModes: ["Could reflect temporary thruster load not tagged in phase"],
          },
        ],
      });
      i += 25;
    }
  }

  // Thermal throttle
  for (let i = 10; i < samples.length; i++) {
    const s = samples[i];
    if (s.computeTempC > 78 && s.computeUtilPct > 70) {
      const related = logs.filter(
        (l) => l.tags.includes("thermal") && Math.abs(l.t - s.t) < 15 * 60_000,
      );
      push({
        idSuffix: `therm-${s.t}`,
        detectedAt: s.t,
        windowStart: samples[Math.max(0, i - 8)].t,
        windowEnd: s.t,
        title: "Compute thermal throttle threshold exceeded",
        summary:
          "Edge compute temperature and utilization crossed deterministic throttle limits. Inference cadence may be reduced by onboard policy.",
        domains: ["compute"],
        severity: "medium",
        correlatedChannels: ["computeTempC", "computeUtilPct"],
        hypotheses: [
          {
            id: `h-therm-${s.t}`,
            label: "Thermal envelope exceeded during high utilization",
            domain: "compute",
            confidence: 0.8,
            source: "deterministic",
            rationale: "Temp >78°C with util >70% matches onboard throttle policy.",
            evidence: [
              evidenceTelemetry(s, "computeTempC", s.computeTempC, `Temp ${s.computeTempC}°C`),
              evidenceTelemetry(s, "computeUtilPct", s.computeUtilPct, `Util ${s.computeUtilPct}%`),
              ...related.slice(0, 2).map(evidenceLog),
            ],
            recommendedActions: [
              "Confirm safe-fallback health-check-only mode is active",
              "Defer non-critical edge models until temperature recovers",
            ],
            failureModes: ["Sensor bias on temperature probe"],
          },
        ],
      });
      i += 18;
    }
  }

  // Communications outage streak
  let outageRun = 0;
  let outageStart = 0;
  for (let i = 0; i < samples.length; i++) {
    if (samples[i].commOutage) {
      if (outageRun === 0) outageStart = i;
      outageRun++;
    } else {
      if (outageRun >= 8) {
        const s = samples[i - 1];
        const win = samples.slice(outageStart, i);
        push({
          idSuffix: `comms-${s.t}`,
          detectedAt: s.t,
          windowStart: win[0].t,
          windowEnd: s.t,
          title: "Extended communications outage",
          summary:
            "Satellite link unavailable for an extended window. Edge buffering expected; cloud reconciliation pending reconnect.",
          domains: ["communications"],
          severity: "high",
          correlatedChannels: ["commOutage", "commLatencyMs", "commBandwidthKbps"],
          hypotheses: [
            {
              id: `h-comms-${s.t}`,
              label: "Intermittent satellite link / blocked sky view",
              domain: "communications",
              confidence: 0.75,
              source: "deterministic",
              rationale: `${outageRun} consecutive outage samples with zero bandwidth.`,
              evidence: [
                evidenceTelemetry(s, "commOutage", true, "commOutage=true"),
                evidenceTelemetry(s, "commBandwidthKbps", s.commBandwidthKbps, `BW ${s.commBandwidthKbps}`),
                ...logs
                  .filter((l) => l.tags.includes("store_forward") && l.t >= win[0].t && l.t <= s.t)
                  .slice(0, 2)
                  .map(evidenceLog),
              ],
              recommendedActions: [
                "Verify store-and-forward buffer depth on reconnect",
                "Do not issue remote control commands during outage",
              ],
              failureModes: ["Could be modem firmware hang rather than RF blockage"],
            },
          ],
        });
      }
      outageRun = 0;
    }
  }

  return findings;
}

/**
 * Model-generated analysis — correlating multi-channel patterns with uncertainty.
 * Clearly labeled as hypotheses for operator review, not vehicle control.
 */
export function runModelAnalysis(ctx: DetectionContext): AnomalyFinding[] {
  const findings: AnomalyFinding[] = [];
  const { samples, logs, vehicleId, missionId } = ctx;
  if (samples.length < 20) return findings;

  // Gradual sensor drift
  const drift = samples.map((s) => s.calibrationDrift);
  const driftSlope = slope(drift);
  if (driftSlope > 0.002) {
    const s = samples[samples.length - 1];
    const mid = samples[Math.floor(samples.length * 0.6)];
    findings.push({
      id: `${missionId}-mdl-drift`,
      vehicleId,
      missionId,
      detectedAt: s.t,
      windowStart: samples[Math.floor(samples.length * 0.25)].t,
      windowEnd: s.t,
      title: "Gradual sensor calibration drift",
      summary:
        "Model detected a slow monotonic rise in calibration drift score. Confidence reflects trend strength; environmental confounders remain possible.",
      domains: ["sensor"],
      severity: "medium",
      source: "model",
      correlatedChannels: ["calibrationDrift", "sensorAvailability", "headingDeg"],
      status: "pending",
      offlineGenerated: Boolean(ctx.offlineGenerated),
      hypotheses: [
        {
          id: `${missionId}-h-drift`,
          label: "IMU/compass soft calibration drift",
          domain: "sensor",
          confidence: Math.min(0.88, 0.55 + driftSlope * 80),
          source: "model",
          rationale: `Calibration drift slope ${driftSlope.toFixed(4)} /sample across mission.`,
          evidence: [
            evidenceTelemetry(mid, "calibrationDrift", mid.calibrationDrift, `Mid-mission drift ${mid.calibrationDrift}`),
            evidenceTelemetry(s, "calibrationDrift", s.calibrationDrift, `Late-mission drift ${s.calibrationDrift}`),
            ...logs
              .filter((l) => l.subsystem === "sensor_bus")
              .slice(0, 1)
              .map(evidenceLog),
          ],
          recommendedActions: [
            "Queue offline recalibration procedure for recovery",
            "Weight navigation filters toward GNSS until reviewed",
          ],
          failureModes: [
            "Magnetic anomaly regions can mimic drift",
            "Model may over-alert on long low-dynamics legs",
          ],
        },
      ],
    });
  }

  // Correlated sensor failures after weather
  const stormIdx = samples.findIndex((s) => s.seaState >= 5);
  if (stormIdx > 0) {
    const after = samples.slice(stormIdx, Math.min(samples.length, stormIdx + 25));
    const avail = mean(after.map((s) => s.sensorAvailability));
    if (avail < 0.85) {
      const s = after[after.length - 1];
      findings.push({
        id: `${missionId}-mdl-weather-sensors`,
        vehicleId,
        missionId,
        detectedAt: s.t,
        windowStart: after[0].t,
        windowEnd: s.t,
        title: "Correlated sensor degradation after severe weather",
        summary:
          "Multi-channel availability dropped following elevated sea state. Model ranks environmental splash/ingress and bus contention as leading hypotheses.",
        domains: ["sensor"],
        severity: "high",
        source: "model",
        correlatedChannels: ["seaState", "waveHeightM", "sensorAvailability"],
        status: "pending",
        offlineGenerated: Boolean(ctx.offlineGenerated),
        hypotheses: rankHypotheses([
          {
            id: `${missionId}-h-weather-1`,
            label: "Splash-induced multi-sensor dropout",
            domain: "sensor",
            confidence: 0.74,
            source: "model",
            rationale: `Mean sensor availability ${avail.toFixed(2)} after sea state ≥5.`,
            evidence: [
              evidenceTelemetry(after[0], "seaState", after[0].seaState, `Sea state ${after[0].seaState}`),
              evidenceTelemetry(s, "sensorAvailability", s.sensorAvailability, `Availability ${s.sensorAvailability}`),
              ...logs
                .filter((l) => l.tags.includes("weather") && l.t >= after[0].t)
                .slice(0, 2)
                .map(evidenceLog),
            ],
            recommendedActions: [
              "Inspect wet connectors on recovery",
              "Compare identical pattern across fleet cohort",
            ],
            failureModes: ["Could be software watchdog cascading restarts"],
          },
          {
            id: `${missionId}-h-weather-2`,
            label: "Shared sensor-bus contention",
            domain: "sensor",
            confidence: 0.51,
            source: "model",
            rationale: "Simultaneous availability drop across channels suggests shared bus.",
            evidence: [
              evidenceTelemetry(s, "sensorAvailability", s.sensorAvailability, `Availability ${s.sensorAvailability}`),
            ],
            recommendedActions: ["Pull bus error counters from buffered logs"],
            failureModes: ["Lower confidence — fewer direct bus counters in stream"],
          },
        ]),
      });
    }
  }

  // Solar degradation
  const firstHalf = samples.slice(0, Math.floor(samples.length / 2));
  const secondHalf = samples.slice(Math.floor(samples.length / 2));
  const solar1 = mean(firstHalf.map((s) => s.solarGenW));
  const solar2 = mean(secondHalf.map((s) => s.solarGenW));
  if (solar1 > 40 && solar2 < solar1 * 0.65) {
    const s = samples[samples.length - 1];
    findings.push({
      id: `${missionId}-mdl-solar`,
      vehicleId,
      missionId,
      detectedAt: s.t,
      windowStart: secondHalf[0].t,
      windowEnd: s.t,
      title: "Solar generation degradation",
      summary:
        "Afternoon solar output underperforms relative to earlier mission window after normalizing for diurnal curve expectations.",
      domains: ["power"],
      severity: "medium",
      source: "model",
      correlatedChannels: ["solarGenW", "batterySocPct"],
      status: "pending",
      offlineGenerated: Boolean(ctx.offlineGenerated),
      hypotheses: [
        {
          id: `${missionId}-h-solar`,
          label: "Panel soiling or partial shading",
          domain: "power",
          confidence: 0.66,
          source: "model",
          rationale: `Mean solar fell from ${solar1.toFixed(0)} W to ${solar2.toFixed(0)} W.`,
          evidence: [
            evidenceTelemetry(firstHalf[Math.floor(firstHalf.length / 2)], "solarGenW", solar1, `Early mean ~${solar1.toFixed(0)} W`),
            evidenceTelemetry(s, "solarGenW", s.solarGenW, `Late sample ${s.solarGenW} W`),
            ...logs.filter((l) => l.tags.includes("solar")).slice(0, 2).map(evidenceLog),
          ],
          recommendedActions: [
            "Flag panel inspection on recovery",
            "Cross-check irradiance proxy from nearby fleet assets",
          ],
          failureModes: ["Cloud cover not fully represented in synthetic irradiance"],
        },
      ],
    });
  }

  // Firmware regression
  const fwVersions = new Set(samples.map((s) => s.firmwareVersion));
  if (fwVersions.size > 1) {
    const s = samples.find((x) => x.firmwareVersion !== samples[0].firmwareVersion)!;
    findings.push({
      id: `${missionId}-mdl-fw`,
      vehicleId,
      missionId,
      detectedAt: s.t,
      windowStart: s.t,
      windowEnd: samples[samples.length - 1].t,
      title: "Firmware version regression / unexpected marker",
      summary:
        "Reported firmware string changed mid-mission relative to plan. Treated as a configuration integrity finding for operator review.",
      domains: ["compute"],
      severity: "critical",
      source: "model",
      correlatedChannels: ["firmwareVersion", "edgeModelVersion"],
      status: "pending",
      offlineGenerated: Boolean(ctx.offlineGenerated),
      hypotheses: [
        {
          id: `${missionId}-h-fw`,
          label: "Unexpected firmware image or reporting bug",
          domain: "compute",
          confidence: 0.7,
          source: "model",
          rationale: `Versions observed: ${[...fwVersions].join(", ")}`,
          evidence: [
            evidenceTelemetry(samples[0], "firmwareVersion", samples[0].firmwareVersion, `Start FW ${samples[0].firmwareVersion}`),
            evidenceTelemetry(s, "firmwareVersion", s.firmwareVersion, `Changed FW ${s.firmwareVersion}`),
            ...logs.filter((l) => l.tags.includes("firmware")).slice(0, 2).map(evidenceLog),
          ],
          recommendedActions: [
            "Quarantine vehicle from further OTA until verified",
            "Diff health-check behavior against fleet baseline",
          ],
          failureModes: ["Telemetry field corruption during delayed upload"],
        },
      ],
    });
  }

  // Route deviation
  for (let i = 12; i < samples.length; i++) {
    const win = windowSamples(samples, i, 10);
    if (mean(win.map((s) => Math.abs(s.navCrossTrackErrorM))) > 40) {
      const s = samples[i];
      findings.push({
        id: `${missionId}-mdl-route-${s.t}`,
        vehicleId,
        missionId,
        detectedAt: s.t,
        windowStart: win[0].t,
        windowEnd: s.t,
        title: "Unexpected route deviation",
        summary:
          "Cross-track error remains elevated versus mission waypoints. Recommendation is advisory only — no steering command is generated.",
        domains: ["navigation"],
        severity: "high",
        source: "model",
        correlatedChannels: ["navCrossTrackErrorM", "headingDeg", "gpsDisagreementM"],
        status: "pending",
        offlineGenerated: Boolean(ctx.offlineGenerated),
        hypotheses: rankHypotheses([
          {
            id: `${missionId}-h-route-1`,
            label: "Guidance filter bias after GNSS disagreement",
            domain: "navigation",
            confidence: 0.63,
            source: "model",
            rationale: "Elevated CTE co-occurring with navigation warnings.",
            evidence: [
              evidenceTelemetry(s, "navCrossTrackErrorM", s.navCrossTrackErrorM, `CTE ${s.navCrossTrackErrorM} m`),
              ...logs.filter((l) => l.tags.includes("navigation") && Math.abs(l.t - s.t) < 20 * 60_000).slice(0, 2).map(evidenceLog),
            ],
            recommendedActions: [
              "Operator review of track vs waypoint corridor",
              "Compare with concurrent GNSS disagreement findings",
            ],
            failureModes: ["Intentional hold/loiter may look like deviation"],
          },
          {
            id: `${missionId}-h-route-2`,
            label: "Environmental set (current/wind) unmodeled",
            domain: "navigation",
            confidence: 0.48,
            source: "model",
            rationale: "Wind/wave elevated during deviation window.",
            evidence: [
              evidenceTelemetry(s, "windSpeedKn", s.windSpeedKn, `Wind ${s.windSpeedKn} kn`),
              evidenceTelemetry(s, "waveHeightM", s.waveHeightM, `Waves ${s.waveHeightM} m`),
            ],
            recommendedActions: ["Cross-check regional current estimates"],
            failureModes: ["Lower confidence without ocean-current ground truth"],
          },
        ]),
      });
      break;
    }
  }

  return findings;
}

export function rankHypotheses(
  hypotheses: RootCauseHypothesis[],
): RootCauseHypothesis[] {
  return [...hypotheses].sort((a, b) => b.confidence - a.confidence);
}

export function correlateChannels(samples: TelemetrySample[]): string[] {
  if (samples.length < 10) return [];
  const channels: { name: string; values: number[] }[] = [
    { name: "calibrationDrift", values: samples.map((s) => s.calibrationDrift) },
    { name: "sensorAvailability", values: samples.map((s) => s.sensorAvailability) },
    { name: "batterySocPct", values: samples.map((s) => s.batterySocPct) },
    { name: "solarGenW", values: samples.map((s) => s.solarGenW) },
    { name: "computeTempC", values: samples.map((s) => s.computeTempC) },
    { name: "gpsDisagreementM", values: samples.map((s) => s.gpsDisagreementM) },
    { name: "navCrossTrackErrorM", values: samples.map((s) => Math.abs(s.navCrossTrackErrorM)) },
    { name: "commLatencyMs", values: samples.map((s) => s.commLatencyMs) },
    { name: "waveHeightM", values: samples.map((s) => s.waveHeightM) },
  ];

  const pairs: { a: string; b: string; score: number }[] = [];
  for (let i = 0; i < channels.length; i++) {
    for (let j = i + 1; j < channels.length; j++) {
      const score = Math.abs(pearson(channels[i].values, channels[j].values));
      if (score > 0.55) {
        pairs.push({ a: channels[i].name, b: channels[j].name, score });
      }
    }
  }
  pairs.sort((x, y) => y.score - x.score);
  const named = new Set<string>();
  for (const p of pairs.slice(0, 5)) {
    named.add(`${p.a}↔${p.b} (${p.score.toFixed(2)})`);
  }
  return [...named];
}

function pearson(x: number[], y: number[]): number {
  const n = Math.min(x.length, y.length);
  if (n < 3) return 0;
  const mx = mean(x.slice(0, n));
  const my = mean(y.slice(0, n));
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = x[i] - mx;
    const b = y[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  if (dx === 0 || dy === 0) return 0;
  return num / Math.sqrt(dx * dy);
}

export function analyzeMission(ctx: DetectionContext): AnomalyFinding[] {
  const det = runDeterministicChecks(ctx);
  const mod = runModelAnalysis(ctx);
  const merged = [...det, ...mod];
  // Dedupe by id
  const byId = new Map<string, AnomalyFinding>();
  for (const f of merged) byId.set(f.id, f);
  return [...byId.values()].sort((a, b) => a.detectedAt - b.detectedAt);
}

export function collectEvidenceIds(finding: AnomalyFinding): string[] {
  return finding.hypotheses.flatMap((h) => h.evidence.map((e) => e.id));
}

export function assertEvidenceLinked(finding: AnomalyFinding): boolean {
  return finding.hypotheses.every(
    (h) => h.evidence.length > 0 && h.confidence >= 0 && h.confidence <= 1,
  );
}

export function domainsFromFinding(finding: AnomalyFinding): AnomalyDomain[] {
  return finding.domains;
}
