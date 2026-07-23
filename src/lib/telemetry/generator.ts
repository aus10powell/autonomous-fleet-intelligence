import type {
  Mission,
  MissionPhase,
  OperatorEvent,
  SystemLog,
  TelemetrySample,
  Vehicle,
} from "@/lib/types";

/** Deterministic PRNG for reproducible synthetic telemetry. */
export function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export const FLEET: Vehicle[] = [
  {
    id: "asv-01",
    name: "Horizon-01",
    class: "ASV",
    firmwareVersion: "3.4.2",
    edgeModelVersion: "health-v2.1.0",
    deviceVersion: "edge-board-r7",
    homePort: "Synthetic Bay North",
  },
  {
    id: "asv-02",
    name: "Horizon-02",
    class: "ASV",
    firmwareVersion: "3.4.2",
    edgeModelVersion: "health-v2.1.0",
    deviceVersion: "edge-board-r7",
    homePort: "Synthetic Bay North",
  },
  {
    id: "asv-03",
    name: "Horizon-03",
    class: "ASV",
    firmwareVersion: "3.5.0-rc1",
    edgeModelVersion: "health-v2.1.0",
    deviceVersion: "edge-board-r7",
    homePort: "Synthetic Bay South",
  },
  {
    id: "asv-04",
    name: "Horizon-04",
    class: "ASV",
    firmwareVersion: "3.4.1",
    edgeModelVersion: "health-v2.0.3",
    deviceVersion: "edge-board-r6",
    homePort: "Synthetic Bay South",
  },
];

const T0 = Date.parse("2026-06-12T08:00:00.000Z");

export const MISSIONS: Mission[] = [
  {
    id: "msn-alpha",
    vehicleId: "asv-01",
    name: "Pacific Survey Alpha",
    region: "Synthetic NE Pacific",
    startIso: new Date(T0).toISOString(),
    endIso: new Date(T0 + 6 * 3600_000).toISOString(),
    waypoints: [
      { lat: 37.8, lon: -123.2 },
      { lat: 37.95, lon: -123.45 },
      { lat: 38.1, lon: -123.6 },
      { lat: 38.05, lon: -123.35 },
    ],
    scenarioIds: ["sensor_drift", "comms_intermittent"],
    summary:
      "Long-range survey with gradual IMU/compass drift and intermittent satellite uplink.",
  },
  {
    id: "msn-bravo",
    vehicleId: "asv-02",
    name: "Coastal Transect Bravo",
    region: "Synthetic Coastal Shelf",
    startIso: new Date(T0 + 1800_000).toISOString(),
    endIso: new Date(T0 + 5.5 * 3600_000).toISOString(),
    waypoints: [
      { lat: 37.6, lon: -122.9 },
      { lat: 37.7, lon: -123.1 },
      { lat: 37.85, lon: -123.0 },
    ],
    scenarioIds: ["gps_disagreement", "route_deviation"],
    summary:
      "Coastal transect exhibiting dual-GNSS disagreement and unexpected cross-track error.",
  },
  {
    id: "msn-charlie",
    vehicleId: "asv-03",
    name: "Energy Endurance Charlie",
    region: "Synthetic Open Ocean",
    startIso: new Date(T0 + 900_000).toISOString(),
    endIso: new Date(T0 + 7 * 3600_000).toISOString(),
    waypoints: [
      { lat: 36.9, lon: -123.8 },
      { lat: 37.1, lon: -124.1 },
      { lat: 37.3, lon: -124.0 },
    ],
    scenarioIds: ["battery_underperformance", "solar_degradation", "thermal_throttle"],
    summary:
      "Endurance run with solar soiling, battery underperformance, and compute thermal throttling.",
  },
  {
    id: "msn-delta",
    vehicleId: "asv-04",
    name: "Weather Corridor Delta",
    region: "Synthetic Storm Corridor",
    startIso: new Date(T0 + 3600_000).toISOString(),
    endIso: new Date(T0 + 6.5 * 3600_000).toISOString(),
    waypoints: [
      { lat: 38.2, lon: -123.9 },
      { lat: 38.35, lon: -124.2 },
      { lat: 38.4, lon: -123.95 },
    ],
    scenarioIds: [
      "severe_weather_sensor_correlation",
      "firmware_regression",
      "delayed_upload",
    ],
    summary:
      "Post-weather correlated sensor dropouts, firmware regression artifacts, and delayed buffered uploads.",
  },
];

function phaseAt(progress: number): MissionPhase {
  if (progress < 0.05) return "pre_deployment";
  if (progress < 0.2) return "transit";
  if (progress < 0.35) return "on_station";
  if (progress < 0.7) return "survey";
  if (progress < 0.8) return "hold";
  if (progress < 0.95) return "return";
  return "recovery";
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function interpolateWaypoints(
  waypoints: { lat: number; lon: number }[],
  progress: number,
): { lat: number; lon: number; course: number; wpIndex: number } {
  const clamped = Math.min(0.999, Math.max(0, progress));
  const segs = waypoints.length - 1;
  const f = clamped * segs;
  const i = Math.min(segs - 1, Math.floor(f));
  const local = f - i;
  const a = waypoints[i];
  const b = waypoints[i + 1];
  const lat = lerp(a.lat, b.lat, local);
  const lon = lerp(a.lon, b.lon, local);
  const course =
    (Math.atan2(b.lon - a.lon, b.lat - a.lat) * 180) / Math.PI;
  return { lat, lon, course: (course + 360) % 360, wpIndex: i };
}

export interface GeneratedMissionData {
  samples: TelemetrySample[];
  logs: SystemLog[];
  operatorEvents: OperatorEvent[];
}

function haversineM(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/**
 * Generate time-synchronized synthetic telemetry, logs, and operator events
 * for a mission. Scenarios inject realistic anomaly signatures.
 */
export function generateMissionData(
  mission: Mission,
  vehicle: Vehicle,
  stepMs = 60_000,
): GeneratedMissionData {
  const rand = mulberry32(
    mission.id.split("").reduce((a, c) => a + c.charCodeAt(0), 0) * 9973,
  );
  const start = Date.parse(mission.startIso);
  const end = Date.parse(mission.endIso);
  const duration = end - start;
  const scenarios = new Set(mission.scenarioIds);

  const samples: TelemetrySample[] = [];
  const logs: SystemLog[] = [];
  const operatorEvents: OperatorEvent[] = [];

  let logSeq = 0;
  const pushLog = (
    t: number,
    level: SystemLog["level"],
    subsystem: string,
    message: string,
    tags: string[] = [],
  ) => {
    logs.push({
      id: `${mission.id}-log-${++logSeq}`,
      t,
      vehicleId: vehicle.id,
      missionId: mission.id,
      level,
      subsystem,
      message,
      tags,
    });
  };

  operatorEvents.push({
    id: `${mission.id}-op-1`,
    t: start,
    vehicleId: vehicle.id,
    missionId: mission.id,
    actor: "ops.lead",
    action: "mission_armed",
    note: "Synthetic mission start — advisory only.",
  });

  let firmware = vehicle.firmwareVersion;
  let edgeModel = vehicle.edgeModelVersion;
  let batterySoc = 92 + rand() * 5;
  let calibrationDrift = 0.02;
  let solarEfficiency = 1;
  let sensorAvail = 1;
  let thermalBias = 0;

  for (let t = start, i = 0; t <= end; t += stepMs, i++) {
    const progress = (t - start) / duration;
    const phase = phaseAt(progress);
    const base = interpolateWaypoints(mission.waypoints, progress);
    const waveHeight = 0.8 + rand() * 0.6 + (scenarios.has("severe_weather_sensor_correlation") && progress > 0.35 && progress < 0.55 ? 2.8 + rand() : 0);
    const seaState = Math.min(7, Math.round(waveHeight + 0.5));
    const windSpeed = 8 + rand() * 6 + waveHeight * 2;
    const windDir = (base.course + 40 + rand() * 20) % 360;

    // Scenario: gradual sensor drift
    if (scenarios.has("sensor_drift") && progress > 0.25) {
      calibrationDrift += 0.004 + rand() * 0.002;
    }

    // Scenario: severe weather correlated sensor failures
    if (
      scenarios.has("severe_weather_sensor_correlation") &&
      progress > 0.38 &&
      progress < 0.58
    ) {
      sensorAvail = Math.max(
        0.28,
        0.88 - (progress - 0.38) * 2.8 + rand() * 0.04,
      );
      if (i % 8 === 0) {
        pushLog(t, "warn", "sensor_bus", "Multi-sensor dropout after high sea state", [
          "weather",
          "correlated",
        ]);
      }
    } else if (sensorAvail < 0.98) {
      sensorAvail = Math.min(1, sensorAvail + 0.02);
    }

    // Scenario: solar degradation
    const hourFactor = Math.sin(progress * Math.PI);
    if (scenarios.has("solar_degradation") && progress > 0.3) {
      solarEfficiency = Math.max(0.45, 1 - (progress - 0.3) * 0.9);
      if (i % 15 === 0) {
        pushLog(t, "info", "power", `Solar efficiency estimate ${(solarEfficiency * 100).toFixed(0)}%`, [
          "solar",
        ]);
      }
    }
    const solarGenW = Math.max(0, 180 * hourFactor * solarEfficiency * (0.9 + rand() * 0.1));

    // Scenario: battery underperformance
    const nominalDraw = 95 + rand() * 15 + (phase === "survey" ? 25 : 0);
    const powerDrawW = nominalDraw + thermalBias * 8;
    const expectedDrain = (powerDrawW / 4800) * (stepMs / 3600_000) * 100;
    const underperform =
      scenarios.has("battery_underperformance") && progress > 0.4 ? 1.55 : 1;
    batterySoc = Math.max(12, batterySoc - expectedDrain * underperform);

    // Scenario: compute thermal throttling
    let computeTemp = 48 + rand() * 4 + waveHeight * 0.5;
    let computeUtil = 35 + rand() * 20 + (phase === "survey" ? 25 : 0);
    if (scenarios.has("thermal_throttle") && progress > 0.45) {
      computeTemp += (progress - 0.45) * 40;
      if (computeTemp > 78) {
        thermalBias = 1;
        computeUtil = Math.min(95, computeUtil + 20);
        if (i % 10 === 0) {
          pushLog(t, "warn", "compute", "Thermal throttle engaged — inference cadence reduced", [
            "thermal",
          ]);
        }
      }
    }

    // Scenario: GPS disagreement
    let gpsDisagreementM = 0.4 + rand() * 0.8;
    let posLat = base.lat + (rand() - 0.5) * 0.002;
    let posLon = base.lon + (rand() - 0.5) * 0.002;
    let cte = (rand() - 0.5) * 12;
    if (scenarios.has("gps_disagreement") && progress > 0.4 && progress < 0.75) {
      gpsDisagreementM = 8 + (progress - 0.4) * 40 + rand() * 3;
      posLat += 0.004;
      if (i % 12 === 0) {
        pushLog(t, "error", "gnss", `Primary/secondary GNSS disagreement ${gpsDisagreementM.toFixed(1)} m`, [
          "gps",
        ]);
      }
    }

    // Scenario: route deviation
    if (scenarios.has("route_deviation") && progress > 0.55 && progress < 0.7) {
      cte = 45 + rand() * 25;
      posLon += 0.012;
      if (i % 9 === 0) {
        pushLog(t, "warn", "nav", `Cross-track error elevated to ${cte.toFixed(0)} m`, [
          "navigation",
        ]);
      }
    }

    // Scenario: firmware regression
    if (scenarios.has("firmware_regression") && progress > 0.5 && firmware === vehicle.firmwareVersion) {
      firmware = "3.4.1-hotfixA";
      pushLog(t, "error", "ota", "Unexpected firmware marker after weather event — possible regression", [
        "firmware",
      ]);
      operatorEvents.push({
        id: `${mission.id}-op-fw`,
        t,
        vehicleId: vehicle.id,
        missionId: mission.id,
        actor: "ops.lead",
        action: "flag_for_review",
        note: "Firmware string mismatch vs mission plan.",
      });
    }

    // Communications
    let latency = 400 + rand() * 300;
    let bandwidth = 40 + rand() * 30;
    let outage = false;
    let connectivity: TelemetrySample["connectivity"] = "online";

    if (scenarios.has("comms_intermittent") && progress > 0.3) {
      const cycle = Math.sin(progress * 40);
      if (cycle > 0.7) {
        outage = true;
        connectivity = "offline";
        latency = 12000 + rand() * 4000;
        bandwidth = 0;
        if (i % 5 === 0) {
          pushLog(t, "warn", "comms", "Satellite link unavailable — buffering locally", [
            "store_forward",
          ]);
        }
      } else if (cycle > 0.3) {
        connectivity = "degraded";
        latency = 2500 + rand() * 1500;
        bandwidth = 5 + rand() * 8;
      }
    }

    if (scenarios.has("delayed_upload") && progress > 0.6 && progress < 0.78) {
      connectivity = "offline";
      outage = true;
      latency = 15000;
      bandwidth = 0;
    }

    const speedKn = 2.2 + rand() * 1.2 + (phase === "hold" ? -1.5 : 0);
    const heading = (base.course + (rand() - 0.5) * 8 + cte * 0.15 + 360) % 360;

    const gpsPrimaryLat = posLat;
    const gpsPrimaryLon = posLon;
    const offsetM = gpsDisagreementM;
    const gpsSecondaryLat = posLat + offsetM / 111_000;
    const gpsSecondaryLon = posLon + offsetM / (111_000 * Math.cos((posLat * Math.PI) / 180));

    samples.push({
      t,
      vehicleId: vehicle.id,
      missionId: mission.id,
      phase,
      position: { lat: posLat, lon: posLon },
      courseDeg: base.course,
      speedKn: Math.max(0.2, speedKn),
      headingDeg: heading,
      windSpeedKn: windSpeed,
      windDirDeg: windDir,
      waveHeightM: waveHeight,
      seaState,
      ambientTempC: 14 + rand() * 3,
      batterySocPct: Number(batterySoc.toFixed(2)),
      solarGenW: Number(solarGenW.toFixed(1)),
      powerDrawW: Number(powerDrawW.toFixed(1)),
      computeTempC: Number(computeTemp.toFixed(1)),
      computeUtilPct: Number(Math.min(100, computeUtil).toFixed(1)),
      sensorAvailability: Number(sensorAvail.toFixed(3)),
      calibrationDrift: Number(calibrationDrift.toFixed(3)),
      gpsPrimaryLat,
      gpsPrimaryLon,
      gpsSecondaryLat,
      gpsSecondaryLon,
      gpsDisagreementM: Number(
        haversineM(gpsPrimaryLat, gpsPrimaryLon, gpsSecondaryLat, gpsSecondaryLon).toFixed(2),
      ),
      navWaypointIndex: base.wpIndex,
      navCrossTrackErrorM: Number(cte.toFixed(1)),
      commLatencyMs: Math.round(latency),
      commBandwidthKbps: Number(bandwidth.toFixed(1)),
      commOutage: outage,
      edgeModelVersion: edgeModel,
      firmwareVersion: firmware,
      connectivity,
    });
  }

  pushLog(end, "info", "mission", "Mission window complete — synthetic dataset sealed", [
    "synthetic",
  ]);

  return { samples, logs, operatorEvents };
}

export function getVehicle(id: string): Vehicle {
  const v = FLEET.find((x) => x.id === id);
  if (!v) throw new Error(`Unknown vehicle ${id}`);
  return v;
}

export function getMission(id: string): Mission {
  const m = MISSIONS.find((x) => x.id === id);
  if (!m) throw new Error(`Unknown mission ${id}`);
  return m;
}

/** Precompute all mission datasets (deterministic). */
export function buildFleetDataset(stepMs = 60_000) {
  return MISSIONS.map((mission) => {
    const vehicle = getVehicle(mission.vehicleId);
    const data = generateMissionData(mission, vehicle, stepMs);
    return { mission, vehicle, ...data };
  });
}
