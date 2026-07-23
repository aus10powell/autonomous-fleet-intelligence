import { describe, expect, it } from "vitest";
import {
  analyzeMission,
  assertEvidenceLinked,
  collectEvidenceIds,
  rankHypotheses,
  runDeterministicChecks,
  runModelAnalysis,
} from "@/lib/analysis/engine";
import {
  FLEET,
  MISSIONS,
  generateMissionData,
} from "@/lib/telemetry/generator";
import type { RootCauseHypothesis } from "@/lib/types";

describe("analysis engine", () => {
  const mission = MISSIONS.find((m) => m.id === "msn-bravo")!;
  const vehicle = FLEET.find((v) => v.id === mission.vehicleId)!;
  const data = generateMissionData(mission, vehicle, 5 * 60_000);

  it("detects deterministic GPS disagreement with evidence", () => {
    const findings = runDeterministicChecks({
      vehicleId: vehicle.id,
      missionId: mission.id,
      samples: data.samples,
      logs: data.logs,
    });
    const gps = findings.filter((f) => f.title.toLowerCase().includes("gnss"));
    expect(gps.length).toBeGreaterThan(0);
    expect(gps.every((f) => f.source === "deterministic")).toBe(true);
    expect(gps.every(assertEvidenceLinked)).toBe(true);
  });

  it("links evidence ids for every hypothesis", () => {
    const findings = analyzeMission({
      vehicleId: vehicle.id,
      missionId: mission.id,
      samples: data.samples,
      logs: data.logs,
    });
    expect(findings.length).toBeGreaterThan(0);
    for (const f of findings) {
      const ids = collectEvidenceIds(f);
      expect(ids.length).toBeGreaterThan(0);
      expect(assertEvidenceLinked(f)).toBe(true);
    }
  });

  it("ranks root-cause hypotheses by confidence descending", () => {
    const hyps: RootCauseHypothesis[] = [
      {
        id: "a",
        label: "low",
        domain: "sensor",
        confidence: 0.4,
        rationale: "r",
        evidence: [
          {
            kind: "telemetry",
            id: "e1",
            t: 1,
            snippet: "s",
          },
        ],
        recommendedActions: ["x"],
        source: "model",
        failureModes: ["f"],
      },
      {
        id: "b",
        label: "high",
        domain: "sensor",
        confidence: 0.9,
        rationale: "r",
        evidence: [
          {
            kind: "log",
            id: "e2",
            t: 2,
            snippet: "s",
          },
        ],
        recommendedActions: ["x"],
        source: "model",
        failureModes: ["f"],
      },
    ];
    const ranked = rankHypotheses(hyps);
    expect(ranked[0].id).toBe("b");
    expect(ranked[1].id).toBe("a");
  });

  it("separates model findings from deterministic checks", () => {
    const ctx = {
      vehicleId: vehicle.id,
      missionId: mission.id,
      samples: data.samples,
      logs: data.logs,
    };
    const det = runDeterministicChecks(ctx);
    const mod = runModelAnalysis(ctx);
    expect(det.every((f) => f.source === "deterministic")).toBe(true);
    expect(mod.every((f) => f.source === "model")).toBe(true);
  });
});

describe("weather corridor scenario", () => {
  it("produces correlated sensor findings after severe weather", () => {
    const mission = MISSIONS.find((m) => m.id === "msn-delta")!;
    const vehicle = FLEET.find((v) => v.id === mission.vehicleId)!;
    const data = generateMissionData(mission, vehicle, 5 * 60_000);
    const findings = analyzeMission({
      vehicleId: vehicle.id,
      missionId: mission.id,
      samples: data.samples,
      logs: data.logs,
    });
    const weather = findings.filter((f) =>
      f.title.toLowerCase().includes("weather"),
    );
    expect(weather.length).toBeGreaterThan(0);
    expect(weather.every(assertEvidenceLinked)).toBe(true);
  });
});
