import { describe, expect, it } from "vitest";
import { OfflineBuffer, delayedUploadLatencyMs } from "@/lib/analysis/offline";
import {
  FLEET,
  MISSIONS,
  generateMissionData,
} from "@/lib/telemetry/generator";

describe("offline buffer reconciliation", () => {
  const mission = MISSIONS.find((m) => m.id === "msn-alpha")!;
  const vehicle = FLEET.find((v) => v.id === mission.vehicleId)!;
  const data = generateMissionData(mission, vehicle, 5 * 60_000);

  it("buffers outage segments and reconciles on reconnect", () => {
    const { online, buffer } = OfflineBuffer.partitionByConnectivity(
      vehicle.id,
      data.samples,
      data.logs,
    );
    expect(online.length).toBeGreaterThan(0);
    expect(buffer.pendingCount()).toBeGreaterThan(0);

    const before = buffer.pendingCount();
    const result = buffer.reconcileOnReconnect(Date.now());
    expect(result.reconciledPacketIds.length).toBe(before);
    expect(buffer.pendingCount()).toBe(0);
    expect(result.samples.length).toBeGreaterThan(0);

    // Samples remain time-ordered after reconcile
    for (let i = 1; i < result.samples.length; i++) {
      expect(result.samples[i].t).toBeGreaterThanOrEqual(result.samples[i - 1].t);
    }

    const audit = buffer.getAudit();
    expect(audit.some((a) => a.action === "buffer_telemetry")).toBe(true);
    expect(audit.some((a) => a.action === "reconcile_buffer")).toBe(true);
  });

  it("reports delayed upload latency for outage windows", () => {
    const latency = delayedUploadLatencyMs(data.samples);
    expect(latency).not.toBeNull();
    expect(latency!).toBeGreaterThan(0);
  });
});
