import type { Metadata } from "next";
import { MissionConsole } from "@/components/console/MissionConsole";
import {
  createAuditSeed,
  deriveFleetPatterns,
  evaluationMetrics,
  getAllMissionBundles,
} from "@/lib/fleet/store";

export const metadata: Metadata = {
  title: "Mission Console",
  description:
    "Synthetic autonomous surface-vehicle mission console with fleet map, telemetry replay, anomaly investigation, and evidence-backed root-cause analysis.",
};

export default function ConsolePage() {
  const bundles = getAllMissionBundles();
  const patterns = deriveFleetPatterns(bundles);
  const metrics = evaluationMetrics(bundles);
  const initialAudit = createAuditSeed(bundles.flatMap((b) => b.findings));

  const missions = bundles.map((b) => ({
    mission: b.mission,
    vehicle: b.vehicle,
    samples: b.samples,
    logs: b.logs,
    operatorEvents: b.operatorEvents,
    findings: b.findings,
    correlations: b.correlations,
    pendingBuffers: b.pendingBuffers,
  }));

  return (
    <MissionConsole
      missions={missions}
      patterns={patterns}
      metrics={metrics}
      initialAudit={initialAudit}
    />
  );
}
