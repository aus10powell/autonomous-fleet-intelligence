"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  AnomalyFinding,
  AuditEntry,
  EvaluationMetrics,
  FleetPattern,
  Mission,
  OperatorEvent,
  SystemLog,
  TelemetrySample,
  Vehicle,
} from "@/lib/types";
import { confidenceLabel, formatDuration, formatTime, severityColor, cn } from "@/lib/utils";
import { OfflineBuffer } from "@/lib/analysis/offline";

export interface ConsoleMissionPayload {
  mission: Mission;
  vehicle: Vehicle;
  samples: TelemetrySample[];
  logs: SystemLog[];
  operatorEvents: OperatorEvent[];
  findings: AnomalyFinding[];
  correlations: string[];
  pendingBuffers: number;
}

interface Props {
  missions: ConsoleMissionPayload[];
  patterns: FleetPattern[];
  metrics: EvaluationMetrics;
  initialAudit: AuditEntry[];
}

type ReviewAction = "approved" | "rejected" | "annotated";

export function MissionConsole({ missions, patterns, metrics, initialAudit }: Props) {
  const [missionId, setMissionId] = useState(missions[0]?.mission.id ?? "");
  const bundle = missions.find((m) => m.mission.id === missionId) ?? missions[0];
  const [playIdx, setPlayIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [findings, setFindings] = useState<AnomalyFinding[]>(bundle?.findings ?? []);
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(
    bundle?.findings[0]?.id ?? null,
  );
  const [audit, setAudit] = useState<AuditEntry[]>(initialAudit);
  const [annotation, setAnnotation] = useState("");
  const [simulateOutage, setSimulateOutage] = useState(false);
  const [bufferPending, setBufferPending] = useState(bundle?.pendingBuffers ?? 0);
  const [reconcileNote, setReconcileNote] = useState<string | null>(null);

  useEffect(() => {
    setFindings(bundle.findings);
    setSelectedFindingId(bundle.findings[0]?.id ?? null);
    setPlayIdx(0);
    setPlaying(false);
    setBufferPending(bundle.pendingBuffers);
    setReconcileNote(null);
    setAnnotation("");
  }, [bundle]);

  useEffect(() => {
    if (!playing || !bundle) return;
    const id = window.setInterval(() => {
      setPlayIdx((i) => {
        if (i >= bundle.samples.length - 1) {
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, simulateOutage ? 900 : 450);
    return () => window.clearInterval(id);
  }, [playing, bundle, simulateOutage]);

  const sample = bundle?.samples[playIdx];
  const visibleFindings = useMemo(() => {
    if (!sample) return [];
    return findings.filter((f) => f.detectedAt <= sample.t);
  }, [findings, sample]);

  const selected = findings.find((f) => f.id === selectedFindingId) ?? null;

  const fleetPositions = useMemo(() => {
    return missions.map((m) => {
      const idx =
        m.mission.id === missionId
          ? playIdx
          : Math.min(playIdx, m.samples.length - 1);
      const s = m.samples[Math.max(0, idx)] ?? m.samples[0];
      return {
        id: m.vehicle.id,
        name: m.vehicle.name,
        missionId: m.mission.id,
        lat: s.position.lat,
        lon: s.position.lon,
        phase: s.phase,
        connectivity: s.connectivity,
        active: m.mission.id === missionId,
      };
    });
  }, [missions, missionId, playIdx]);

  const review = useCallback(
    (action: ReviewAction) => {
      if (!selected) return;
      const now = Date.now();
      setFindings((prev) =>
        prev.map((f) =>
          f.id === selected.id
            ? {
                ...f,
                status: action === "annotated" ? "annotated" : action,
                annotation:
                  action === "annotated" ? annotation || f.annotation : f.annotation,
              }
            : f,
        ),
      );
      setAudit((a) => [
        {
          id: `audit-${now}-${action}`,
          t: now,
          actor: "operator",
          action: `finding_${action}`,
          findingId: selected.id,
          detail:
            action === "annotated"
              ? `Annotated: ${annotation || "(empty)"}`
              : `Operator ${action} finding "${selected.title}"`,
        },
        ...a,
      ]);
      if (action === "annotated") setAnnotation("");
    },
    [selected, annotation],
  );

  const runReconcile = () => {
    if (!bundle) return;
    const { buffer } = OfflineBuffer.partitionByConnectivity(
      bundle.vehicle.id,
      bundle.samples,
      bundle.logs,
    );
    const result = buffer.reconcileOnReconnect(Date.now());
    setBufferPending(0);
    setSimulateOutage(false);
    setReconcileNote(
      `Reconciled ${result.reconciledPacketIds.length} packet(s), ${result.samples.length} buffered samples merged by timestamp.`,
    );
    setAudit((a) => [...buffer.getAudit().reverse(), ...a]);
  };

  if (!bundle || !sample) {
    return <p className="p-8 text-slate-300">No synthetic missions available.</p>;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <header className="mb-8">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-cyan-400">
          Interactive demonstration
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-3xl text-off-white sm:text-4xl">
          Synthetic ASV mission console
        </h1>
        <p className="mt-3 max-w-3xl text-sm text-slate-400 sm:text-base">
          Fleet map, mission replay, anomaly investigation, evidence-backed
          root-cause ranking, offline buffering, and human review. Advisory only —
          no vehicle control commands are issued.
        </p>
      </header>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="text-sm text-slate-300" htmlFor="mission-select">
          Mission
        </label>
        <select
          id="mission-select"
          className="focus-ring rounded-md border border-cyan-400/25 bg-navy-800 px-3 py-2 text-sm text-off-white"
          value={missionId}
          onChange={(e) => setMissionId(e.target.value)}
        >
          {missions.map((m) => (
            <option key={m.mission.id} value={m.mission.id}>
              {m.mission.name} · {m.vehicle.name}
            </option>
          ))}
        </select>
        <span
          className={cn(
            "rounded-full border px-3 py-1 text-xs",
            simulateOutage || sample.connectivity === "offline"
              ? "border-amber-400/40 bg-amber-500/10 text-amber-200"
              : sample.connectivity === "degraded"
                ? "border-cyan-400/40 bg-cyan-500/10 text-cyan-200"
                : "border-emerald-400/40 bg-emerald-500/10 text-emerald-200",
          )}
          role="status"
        >
          Link: {simulateOutage ? "offline (simulated)" : sample.connectivity}
          {bufferPending > 0 ? ` · ${bufferPending} buffer(s)` : ""}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <FleetMap
            positions={fleetPositions}
            waypoints={bundle.mission.waypoints}
            onSelect={(id) => setMissionId(id)}
          />

          <div className="glass rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-medium text-off-white">Mission replay</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="focus-ring rounded-md border border-cyan-400/30 px-3 py-1.5 text-xs text-cyan-100 hover:bg-cyan-400/10"
                  onClick={() => setPlaying((p) => !p)}
                >
                  {playing ? "Pause" : "Play"}
                </button>
                <button
                  type="button"
                  className="focus-ring rounded-md border border-cyan-400/30 px-3 py-1.5 text-xs text-cyan-100 hover:bg-cyan-400/10"
                  onClick={() => {
                    setPlayIdx(0);
                    setPlaying(false);
                  }}
                >
                  Reset
                </button>
                <button
                  type="button"
                  className="focus-ring rounded-md border border-amber-400/30 px-3 py-1.5 text-xs text-amber-100 hover:bg-amber-400/10"
                  onClick={() => setSimulateOutage((v) => !v)}
                  aria-pressed={simulateOutage}
                >
                  {simulateOutage ? "Clear outage sim" : "Simulate comms loss"}
                </button>
                <button
                  type="button"
                  className="focus-ring rounded-md border border-emerald-400/30 px-3 py-1.5 text-xs text-emerald-100 hover:bg-emerald-400/10"
                  onClick={runReconcile}
                >
                  Reconcile buffers
                </button>
              </div>
            </div>
            <p className="mt-2 font-mono text-xs text-slate-400">
              {formatTime(sample.t)} · phase {sample.phase} ·{" "}
              {playIdx + 1}/{bundle.samples.length}
            </p>
            <input
              type="range"
              min={0}
              max={bundle.samples.length - 1}
              value={playIdx}
              onChange={(e) => setPlayIdx(Number(e.target.value))}
              className="mt-3 w-full accent-cyan-400"
              aria-label="Mission replay scrubber"
            />
            {reconcileNote ? (
              <p className="mt-2 text-xs text-emerald-300" role="status">
                {reconcileNote}
              </p>
            ) : null}
            <TelemetryStrip sample={sample} />
          </div>

          <div className="glass rounded-xl p-4">
            <h2 className="text-sm font-medium text-off-white">
              Fleet reliability patterns
            </h2>
            <ul className="mt-3 space-y-2">
              {patterns.map((p) => (
                <li
                  key={p.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 border-b border-cyan-400/10 py-2 text-sm last:border-0"
                >
                  <span className="text-slate-200">{p.title}</span>
                  <span className="font-mono text-xs text-slate-400">
                    {p.primaryDomain} · ×{p.recurrenceCount} · {p.trend}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <div className="glass rounded-xl p-4">
            <h2 className="text-sm font-medium text-off-white">
              Anomaly investigation
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Deterministic alerts vs model hypotheses are labeled. Visible
              findings update as replay advances.
            </p>
            <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto" role="listbox" aria-label="Findings">
              {visibleFindings.length === 0 ? (
                <li className="text-sm text-slate-500">No findings yet in replay window.</li>
              ) : (
                visibleFindings.map((f) => (
                  <li key={f.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={f.id === selectedFindingId}
                      onClick={() => setSelectedFindingId(f.id)}
                      className={cn(
                        "focus-ring w-full rounded-lg border px-3 py-2 text-left transition",
                        f.id === selectedFindingId
                          ? "border-cyan-400/50 bg-cyan-400/10"
                          : "border-transparent bg-navy-900/50 hover:border-cyan-400/20",
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "rounded border px-1.5 py-0.5 text-[10px] uppercase",
                            severityColor(f.severity),
                          )}
                        >
                          {f.severity}
                        </span>
                        <span className="rounded bg-navy-700 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                          {f.source}
                        </span>
                        {f.offlineGenerated ? (
                          <span className="font-mono text-[10px] text-amber-300">
                            edge/offline
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-sm text-off-white">{f.title}</p>
                      <p className="text-[11px] text-slate-500">Status: {f.status}</p>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>

          {selected ? (
            <FindingDetail
              finding={selected}
              annotation={annotation}
              setAnnotation={setAnnotation}
              onReview={review}
              correlations={bundle.correlations}
            />
          ) : null}

          <div className="glass rounded-xl p-4">
            <h2 className="text-sm font-medium text-off-white">
              Model evaluation (synthetic)
            </h2>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div>
                <dt className="text-[11px] text-slate-500">Precision</dt>
                <dd className="font-mono text-lg text-cyan-300">{metrics.precision}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">Recall</dt>
                <dd className="font-mono text-lg text-cyan-300">{metrics.recall}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">FP rate</dt>
                <dd className="font-mono text-lg text-cyan-300">
                  {metrics.falsePositiveRate}
                </dd>
              </div>
            </dl>
            <ul className="mt-3 space-y-1 text-xs text-slate-400">
              {metrics.notes.map((n) => (
                <li key={n}>· {n}</li>
              ))}
            </ul>
          </div>

          <div className="glass rounded-xl p-4">
            <h2 className="text-sm font-medium text-off-white">Audit trail</h2>
            <ul className="mt-3 max-h-48 space-y-2 overflow-y-auto font-mono text-[11px] text-slate-400">
              {audit.slice(0, 40).map((a) => (
                <li key={a.id} className="border-b border-cyan-400/5 pb-1">
                  <span className="text-cyan-500/80">{a.actor}</span> · {a.action}
                  <br />
                  {a.detail}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <p className="mt-8 text-xs text-slate-500">
        Mission duration {formatDuration(
          Date.parse(bundle.mission.endIso) - Date.parse(bundle.mission.startIso),
        )}
        . Scenarios: {bundle.mission.scenarioIds.join(", ")}. Firmware{" "}
        {bundle.vehicle.firmwareVersion} · edge model {bundle.vehicle.edgeModelVersion}.
      </p>
    </div>
  );
}

function TelemetryStrip({ sample }: { sample: TelemetrySample }) {
  const cells = [
    ["SOG", `${sample.speedKn.toFixed(1)} kn`],
    ["HDG", `${sample.headingDeg.toFixed(0)}°`],
    ["Wind", `${sample.windSpeedKn.toFixed(0)} kn`],
    ["Waves", `${sample.waveHeightM.toFixed(1)} m`],
    ["SOC", `${sample.batterySocPct.toFixed(0)}%`],
    ["Solar", `${sample.solarGenW.toFixed(0)} W`],
    ["CPU°", `${sample.computeTempC.toFixed(0)}`],
    ["GPSΔ", `${sample.gpsDisagreementM.toFixed(1)} m`],
    ["CTE", `${sample.navCrossTrackErrorM.toFixed(0)} m`],
    ["RTT", `${sample.commLatencyMs} ms`],
  ];
  return (
    <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
      {cells.map(([k, v]) => (
        <div key={k} className="rounded-md bg-navy-900/70 px-2 py-1.5">
          <dt className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
            {k}
          </dt>
          <dd className="font-mono text-sm text-cyan-100">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function FleetMap({
  positions,
  waypoints,
  onSelect,
}: {
  positions: Array<{
    id: string;
    name: string;
    missionId: string;
    lat: number;
    lon: number;
    phase: string;
    connectivity: string;
    active: boolean;
  }>;
  waypoints: { lat: number; lon: number }[];
  onSelect: (missionId: string) => void;
}) {
  const all = [
    ...positions.map((p) => ({ lat: p.lat, lon: p.lon })),
    ...waypoints,
  ];
  const minLat = Math.min(...all.map((p) => p.lat)) - 0.15;
  const maxLat = Math.max(...all.map((p) => p.lat)) + 0.15;
  const minLon = Math.min(...all.map((p) => p.lon)) - 0.2;
  const maxLon = Math.max(...all.map((p) => p.lon)) + 0.2;
  const project = (lat: number, lon: number) => {
    const x = ((lon - minLon) / (maxLon - minLon)) * 100;
    const y = (1 - (lat - minLat) / (maxLat - minLat)) * 100;
    return { x, y };
  };

  return (
    <div className="glass relative overflow-hidden rounded-xl p-4">
      <h2 className="text-sm font-medium text-off-white">Fleet map</h2>
      <p className="text-xs text-slate-400">
        Synthetic NE Pacific operating area — click a vehicle to switch mission.
      </p>
      <div
        className="relative mt-3 aspect-[16/10] overflow-hidden rounded-lg border border-cyan-400/15 bg-[radial-gradient(ellipse_at_center,#0c2744_0%,#06101c_70%)]"
        role="img"
        aria-label="Synthetic fleet map with vehicle positions"
      >
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden preserveAspectRatio="none">
          <defs>
            <pattern id="ocean" width="8" height="8" patternUnits="userSpaceOnUse">
              <path
                d="M0 4 Q2 2.5 4 4 T8 4"
                fill="none"
                stroke="rgba(34,211,238,0.1)"
                strokeWidth="0.4"
              />
            </pattern>
          </defs>
          <rect width="100" height="100" fill="url(#ocean)" />
          {waypoints.length > 1 ? (
            <polyline
              fill="none"
              stroke="rgba(103,232,249,0.4)"
              strokeWidth="0.6"
              strokeDasharray="1.5 1.5"
              points={waypoints
                .map((w) => {
                  const p = project(w.lat, w.lon);
                  return `${p.x},${p.y}`;
                })
                .join(" ")}
            />
          ) : null}
          {positions.map((p) => {
            const { x, y } = project(p.lat, p.lon);
            return (
              <circle
                key={`dot-${p.id}`}
                cx={x}
                cy={y}
                r={p.active ? 1.8 : 1.2}
                fill={p.active ? "#22d3ee" : "#67e8f9"}
                opacity={p.active ? 1 : 0.55}
              />
            );
          })}
        </svg>
        {positions.map((p) => {
          const { x, y } = project(p.lat, p.lon);
          return (
            <button
              key={p.id}
              type="button"
              className={cn(
                "focus-ring absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2 py-1 text-[10px] transition",
                p.active
                  ? "z-10 border-cyan-300 bg-cyan-400 text-navy-950 shadow-[0_0_16px_rgba(34,211,238,0.45)]"
                  : "border-cyan-400/40 bg-navy-800/90 text-cyan-100 hover:border-cyan-300",
              )}
              style={{ left: `${x}%`, top: `${y}%` }}
              onClick={() => onSelect(p.missionId)}
              aria-label={`${p.name}, ${p.phase}, ${p.connectivity}`}
              title={`${p.name} · ${p.phase}`}
            >
              {p.name.replace("Horizon-", "H")}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FindingDetail({
  finding,
  annotation,
  setAnnotation,
  onReview,
  correlations,
}: {
  finding: AnomalyFinding;
  annotation: string;
  setAnnotation: (v: string) => void;
  onReview: (a: ReviewAction) => void;
  correlations: string[];
}) {
  const top = finding.hypotheses[0];
  return (
    <div className="glass rounded-xl p-4">
      <h2 className="text-sm font-medium text-off-white">
        Evidence-backed root cause
      </h2>
      <p className="mt-2 text-sm text-slate-300">{finding.summary}</p>
      <p className="mt-2 text-xs text-slate-500">
        Correlated channels: {finding.correlatedChannels.join(", ") || "—"}
      </p>
      {correlations.length > 0 ? (
        <p className="mt-1 text-xs text-slate-500">
          Mission correlations: {correlations.slice(0, 3).join("; ")}
        </p>
      ) : null}

      <ol className="mt-4 space-y-3">
        {finding.hypotheses.map((h, i) => (
          <li key={h.id} className="rounded-lg border border-cyan-400/15 bg-navy-900/50 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-cyan-400">#{i + 1}</span>
              <span className="text-sm text-off-white">{h.label}</span>
              <span className="ml-auto font-mono text-xs text-slate-400">
                {confidenceLabel(h.confidence)} ({(h.confidence * 100).toFixed(0)}%)
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">{h.rationale}</p>
            <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">
              Evidence
            </p>
            <ul className="mt-1 space-y-1">
              {h.evidence.map((e) => (
                <li key={e.id} className="font-mono text-[11px] text-cyan-100/90">
                  [{e.kind}] {formatTime(e.t)} — {e.snippet}
                </li>
              ))}
            </ul>
            <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">
              Recommended operator actions
            </p>
            <ul className="mt-1 list-disc pl-4 text-xs text-slate-300">
              {h.recommendedActions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-amber-200/80">
              Failure modes: {h.failureModes.join("; ")}
            </p>
          </li>
        ))}
      </ol>

      {top ? (
        <p className="mt-3 text-xs text-slate-500">
          Leading hypothesis confidence is shown with uncertainty — not a control
          authorization.
        </p>
      ) : null}

      <div className="mt-4 space-y-2">
        <label htmlFor="annotation" className="text-xs text-slate-400">
          Operator annotation
        </label>
        <textarea
          id="annotation"
          value={annotation}
          onChange={(e) => setAnnotation(e.target.value)}
          rows={2}
          className="focus-ring w-full rounded-md border border-cyan-400/20 bg-navy-950 px-3 py-2 text-sm text-off-white"
          placeholder="Optional note for the audit trail"
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onReview("approved")}
            className="focus-ring rounded-md bg-emerald-500/20 px-3 py-1.5 text-xs text-emerald-200 hover:bg-emerald-500/30"
          >
            Approve
          </button>
          <button
            type="button"
            onClick={() => onReview("rejected")}
            className="focus-ring rounded-md bg-rose-500/20 px-3 py-1.5 text-xs text-rose-200 hover:bg-rose-500/30"
          >
            Reject
          </button>
          <button
            type="button"
            onClick={() => onReview("annotated")}
            className="focus-ring rounded-md bg-cyan-500/20 px-3 py-1.5 text-xs text-cyan-200 hover:bg-cyan-500/30"
          >
            Annotate
          </button>
        </div>
      </div>
    </div>
  );
}
