export type MissionPhase =
  | "pre_deployment"
  | "transit"
  | "on_station"
  | "survey"
  | "hold"
  | "return"
  | "recovery";

export type AnomalyDomain =
  | "sensor"
  | "power"
  | "navigation"
  | "communications"
  | "compute";

export type AlertSource = "deterministic" | "model";

export type FindingStatus = "pending" | "approved" | "rejected" | "annotated";

export type ConnectivityState = "online" | "degraded" | "offline";

export interface GeoPoint {
  lat: number;
  lon: number;
}

export interface Vehicle {
  id: string;
  name: string;
  class: "ASV";
  firmwareVersion: string;
  edgeModelVersion: string;
  deviceVersion: string;
  homePort: string;
}

export interface Mission {
  id: string;
  vehicleId: string;
  name: string;
  region: string;
  startIso: string;
  endIso: string;
  waypoints: GeoPoint[];
  scenarioIds: string[];
  summary: string;
}

export interface TelemetrySample {
  t: number; // unix ms
  vehicleId: string;
  missionId: string;
  phase: MissionPhase;
  position: GeoPoint;
  courseDeg: number;
  speedKn: number;
  headingDeg: number;
  windSpeedKn: number;
  windDirDeg: number;
  waveHeightM: number;
  seaState: number;
  ambientTempC: number;
  batterySocPct: number;
  solarGenW: number;
  powerDrawW: number;
  computeTempC: number;
  computeUtilPct: number;
  sensorAvailability: number; // 0–1
  calibrationDrift: number; // normalized drift score
  gpsPrimaryLat: number;
  gpsPrimaryLon: number;
  gpsSecondaryLat: number;
  gpsSecondaryLon: number;
  gpsDisagreementM: number;
  navWaypointIndex: number;
  navCrossTrackErrorM: number;
  commLatencyMs: number;
  commBandwidthKbps: number;
  commOutage: boolean;
  edgeModelVersion: string;
  firmwareVersion: string;
  connectivity: ConnectivityState;
}

export interface SystemLog {
  id: string;
  t: number;
  vehicleId: string;
  missionId: string;
  level: "debug" | "info" | "warn" | "error";
  subsystem: string;
  message: string;
  tags: string[];
}

export interface OperatorEvent {
  id: string;
  t: number;
  vehicleId: string;
  missionId: string;
  actor: string;
  action: string;
  note?: string;
}

export interface EvidenceRef {
  kind: "telemetry" | "log" | "operator_event";
  id: string;
  t: number;
  channel?: string;
  snippet: string;
  value?: number | string | boolean;
}

export interface RootCauseHypothesis {
  id: string;
  label: string;
  domain: AnomalyDomain;
  confidence: number; // 0–1
  rationale: string;
  evidence: EvidenceRef[];
  recommendedActions: string[];
  source: AlertSource;
  failureModes: string[];
}

export interface AnomalyFinding {
  id: string;
  vehicleId: string;
  missionId: string;
  detectedAt: number;
  windowStart: number;
  windowEnd: number;
  title: string;
  summary: string;
  domains: AnomalyDomain[];
  severity: "low" | "medium" | "high" | "critical";
  source: AlertSource;
  hypotheses: RootCauseHypothesis[];
  correlatedChannels: string[];
  status: FindingStatus;
  annotation?: string;
  offlineGenerated: boolean;
}

export interface AuditEntry {
  id: string;
  t: number;
  actor: "system" | "operator" | "edge" | "cloud";
  action: string;
  findingId?: string;
  detail: string;
}

export interface BufferedPacket {
  id: string;
  vehicleId: string;
  capturedAt: number;
  uploadedAt?: number;
  samples: TelemetrySample[];
  logs: SystemLog[];
  reconciled: boolean;
}

export interface FleetPattern {
  id: string;
  title: string;
  description: string;
  affectedVehicleIds: string[];
  recurrenceCount: number;
  primaryDomain: AnomalyDomain;
  trend: "increasing" | "stable" | "decreasing";
}

export interface EvaluationMetrics {
  precision: number;
  recall: number;
  falsePositiveRate: number;
  notes: string[];
}
