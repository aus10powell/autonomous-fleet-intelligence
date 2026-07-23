import { describe, expect, it } from "vitest";
import { collectEvidenceIds, assertEvidenceLinked } from "@/lib/analysis/engine";
import type { AnomalyFinding } from "@/lib/types";

describe("evidence linking helpers", () => {
  const finding: AnomalyFinding = {
    id: "f1",
    vehicleId: "asv-01",
    missionId: "msn-alpha",
    detectedAt: 1000,
    windowStart: 0,
    windowEnd: 1000,
    title: "Test",
    summary: "s",
    domains: ["sensor"],
    severity: "low",
    source: "model",
    correlatedChannels: ["calibrationDrift"],
    status: "pending",
    offlineGenerated: false,
    hypotheses: [
      {
        id: "h1",
        label: "drift",
        domain: "sensor",
        confidence: 0.7,
        rationale: "r",
        source: "model",
        recommendedActions: ["review"],
        failureModes: ["noise"],
        evidence: [
          {
            kind: "telemetry",
            id: "tel-1",
            t: 500,
            channel: "calibrationDrift",
            snippet: "drift 0.2",
            value: 0.2,
          },
          {
            kind: "log",
            id: "log-1",
            t: 600,
            snippet: "[warn] drift rising",
          },
        ],
      },
    ],
  };

  it("collects evidence ids from hypotheses", () => {
    expect(collectEvidenceIds(finding)).toEqual(["tel-1", "log-1"]);
  });

  it("validates evidence linkage and confidence bounds", () => {
    expect(assertEvidenceLinked(finding)).toBe(true);
  });

  it("rejects hypotheses without evidence", () => {
    const bad: AnomalyFinding = {
      ...finding,
      hypotheses: [
        {
          ...finding.hypotheses[0],
          evidence: [],
        },
      ],
    };
    expect(assertEvidenceLinked(bad)).toBe(false);
  });
});
