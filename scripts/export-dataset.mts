import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildFleetDataset } from "../src/lib/telemetry/generator";
import { analyzeMission } from "../src/lib/analysis/engine";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "data");
mkdirSync(outDir, { recursive: true });

const fleet = buildFleetDataset(5 * 60_000).map(({ mission, vehicle, samples, logs, operatorEvents }) => {
  const findings = analyzeMission({
    vehicleId: vehicle.id,
    missionId: mission.id,
    samples,
    logs,
  });
  return {
    mission,
    vehicle,
    sampleCount: samples.length,
    logCount: logs.length,
    operatorEvents,
    samples,
    logs,
    findings: findings.map((f) => ({
      id: f.id,
      title: f.title,
      source: f.source,
      severity: f.severity,
      domains: f.domains,
      hypothesisCount: f.hypotheses.length,
      evidenceCount: f.hypotheses.reduce((n, h) => n + h.evidence.length, 0),
    })),
  };
});

const payload = {
  generatedAt: new Date().toISOString(),
  notice:
    "Fully synthetic autonomous surface-vehicle fleet dataset for portfolio demonstration. Not real vehicles, missions, or proprietary data.",
  missions: fleet,
};

const outPath = join(outDir, "synthetic-fleet.json");
writeFileSync(outPath, JSON.stringify(payload, null, 2));
console.log(`Wrote ${outPath} (${fleet.length} missions)`);
