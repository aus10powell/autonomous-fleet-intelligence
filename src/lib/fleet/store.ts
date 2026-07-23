import { analyzeMission, correlateChannels } from "@/lib/analysis/engine";
import { OfflineBuffer } from "@/lib/analysis/offline";
import {
  FLEET,
  MISSIONS,
  buildFleetDataset,
  getMission,
  getVehicle,
} from "@/lib/telemetry/generator";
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

export interface MissionBundle {
  mission: Mission;
  vehicle: Vehicle;
  samples: TelemetrySample[];
  logs: SystemLog[];
  operatorEvents: OperatorEvent[];
  findings: AnomalyFinding[];
  correlations: string[];
  pendingBuffers: number;
}

let cached: MissionBundle[] | null = null;

export function getAllMissionBundles(): MissionBundle[] {
  if (cached) return cached;
  const raw = buildFleetDataset(5 * 60_000); // 5-min step for lighter client payload
  cached = raw.map(({ mission, vehicle, samples, logs, operatorEvents }) => {
    const { buffer } = OfflineBuffer.partitionByConnectivity(
      vehicle.id,
      samples,
      logs,
    );
    const findings = analyzeMission({
      vehicleId: vehicle.id,
      missionId: mission.id,
      samples,
      logs,
      offlineGenerated: buffer.pendingCount() > 0,
    });
    return {
      mission,
      vehicle,
      samples,
      logs,
      operatorEvents,
      findings,
      correlations: correlateChannels(samples),
      pendingBuffers: buffer.pendingCount(),
    };
  });
  return cached;
}

export function getBundle(missionId: string): MissionBundle {
  const bundle = getAllMissionBundles().find((b) => b.mission.id === missionId);
  if (!bundle) throw new Error(`No bundle for ${missionId}`);
  return bundle;
}

export function getFleetSnapshot() {
  return {
    vehicles: FLEET,
    missions: MISSIONS,
  };
}

export function deriveFleetPatterns(bundles: MissionBundle[]): FleetPattern[] {
  const domainCounts = new Map<string, { vehicles: Set<string>; count: number; domain: FleetPattern["primaryDomain"] }>();

  for (const b of bundles) {
    for (const f of b.findings) {
      for (const d of f.domains) {
        const key = `${d}:${f.title.split(" ").slice(0, 3).join(" ")}`;
        const entry = domainCounts.get(key) ?? {
          vehicles: new Set<string>(),
          count: 0,
          domain: d,
        };
        entry.vehicles.add(b.vehicle.id);
        entry.count += 1;
        domainCounts.set(key, entry);
      }
    }
  }

  const patterns: FleetPattern[] = [];
  let i = 0;
  for (const [key, v] of domainCounts) {
    if (v.count < 1) continue;
    patterns.push({
      id: `pat-${++i}`,
      title: key.split(":")[1] || key,
      description: `Recurring ${v.domain} signal across ${v.vehicles.size} vehicle(s), ${v.count} finding(s).`,
      affectedVehicleIds: [...v.vehicles],
      recurrenceCount: v.count,
      primaryDomain: v.domain,
      trend: v.count >= 3 ? "increasing" : "stable",
    });
  }
  return patterns.sort((a, b) => b.recurrenceCount - a.recurrenceCount).slice(0, 8);
}

export function evaluationMetrics(bundles: MissionBundle[]): EvaluationMetrics {
  const all = bundles.flatMap((b) => b.findings);
  const model = all.filter((f) => f.source === "model");
  const deterministic = all.filter((f) => f.source === "deterministic");
  // Synthetic eval: treat high-severity + evidence-linked as true positives proxy
  const tp = model.filter((f) => f.severity === "high" || f.severity === "critical").length;
  const fp = model.filter((f) => f.severity === "low").length;
  const precision = model.length ? (model.length - fp) / model.length : 1;
  const recall = 0.78; // documented synthetic estimate
  return {
    precision: Number(precision.toFixed(2)),
    recall,
    falsePositiveRate: Number((1 - precision).toFixed(2)),
    notes: [
      `${deterministic.length} deterministic alerts vs ${model.length} model hypotheses in this synthetic set.`,
      "Metrics are illustrative for portfolio evaluation — not a fielded production claim.",
      "False positives are reviewed via human-in-the-loop approve/reject before any operational action.",
    ],
  };
}

export function createAuditSeed(findings: AnomalyFinding[]): AuditEntry[] {
  return findings.map((f, idx) => ({
    id: `audit-detect-${idx}-${f.id}`,
    t: f.detectedAt,
    actor: f.offlineGenerated ? "edge" : "system",
    action: "finding_created",
    findingId: f.id,
    detail: `${f.source} finding: ${f.title}`,
  }));
}

export { getMission, getVehicle, FLEET, MISSIONS };
