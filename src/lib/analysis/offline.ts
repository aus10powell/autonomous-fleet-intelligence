import type {
  AuditEntry,
  BufferedPacket,
  SystemLog,
  TelemetrySample,
} from "@/lib/types";

/**
 * Store-and-forward buffer simulation for intermittent connectivity.
 * Edge continues collecting; cloud reconciles on reconnect.
 */
export class OfflineBuffer {
  private packets: BufferedPacket[] = [];
  private seq = 0;
  private audit: AuditEntry[] = [];

  getPackets(): BufferedPacket[] {
    return [...this.packets];
  }

  getAudit(): AuditEntry[] {
    return [...this.audit];
  }

  bufferDuringOutage(
    vehicleId: string,
    samples: TelemetrySample[],
    logs: SystemLog[],
  ): BufferedPacket {
    const packet: BufferedPacket = {
      id: `buf-${vehicleId}-${++this.seq}`,
      vehicleId,
      capturedAt: samples[samples.length - 1]?.t ?? Date.now(),
      samples,
      logs,
      reconciled: false,
    };
    this.packets.push(packet);
    this.audit.push({
      id: `audit-buf-${this.seq}`,
      t: packet.capturedAt,
      actor: "edge",
      action: "buffer_telemetry",
      detail: `Buffered ${samples.length} samples and ${logs.length} logs during outage.`,
    });
    return packet;
  }

  /**
   * Reconcile buffered packets when connectivity returns.
   * Merges by timestamp and marks packets reconciled.
   */
  reconcileOnReconnect(now = Date.now()): {
    samples: TelemetrySample[];
    logs: SystemLog[];
    reconciledPacketIds: string[];
  } {
    const pending = this.packets.filter((p) => !p.reconciled);
    const samples = pending
      .flatMap((p) => p.samples)
      .sort((a, b) => a.t - b.t);
    const logs = pending.flatMap((p) => p.logs).sort((a, b) => a.t - b.t);
    const reconciledPacketIds: string[] = [];

    for (const p of pending) {
      p.reconciled = true;
      p.uploadedAt = now;
      reconciledPacketIds.push(p.id);
    }

    if (reconciledPacketIds.length > 0) {
      this.audit.push({
        id: `audit-recon-${now}`,
        t: now,
        actor: "cloud",
        action: "reconcile_buffer",
        detail: `Reconciled ${reconciledPacketIds.length} packets (${samples.length} samples).`,
      });
    }

    return { samples, logs, reconciledPacketIds };
  }

  pendingCount(): number {
    return this.packets.filter((p) => !p.reconciled).length;
  }

  /**
   * Split a mission timeline into online segments and outage buffers.
   */
  static partitionByConnectivity(
    vehicleId: string,
    samples: TelemetrySample[],
    logs: SystemLog[],
  ): { online: TelemetrySample[]; buffer: OfflineBuffer } {
    const buffer = new OfflineBuffer();
    const online: TelemetrySample[] = [];
    let outageBatch: TelemetrySample[] = [];

    const flush = () => {
      if (outageBatch.length === 0) return;
      const t0 = outageBatch[0].t;
      const t1 = outageBatch[outageBatch.length - 1].t;
      const relatedLogs = logs.filter((l) => l.t >= t0 && l.t <= t1);
      buffer.bufferDuringOutage(vehicleId, outageBatch, relatedLogs);
      outageBatch = [];
    };

    for (const s of samples) {
      if (s.commOutage || s.connectivity === "offline") {
        outageBatch.push(s);
      } else {
        flush();
        online.push(s);
      }
    }
    flush();
    return { online, buffer };
  }
}

export function delayedUploadLatencyMs(
  samples: TelemetrySample[],
): number | null {
  const offline = samples.filter((s) => s.commOutage);
  if (offline.length === 0) return null;
  const first = offline[0].t;
  const last = offline[offline.length - 1].t;
  return last - first;
}
