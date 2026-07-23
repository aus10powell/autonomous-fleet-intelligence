export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function formatTime(t: number): string {
  return new Date(t).toISOString().replace("T", " ").replace(".000Z", "Z");
}

export function formatDuration(ms: number): string {
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return `${h}h ${rem}m`;
}

export function confidenceLabel(c: number): string {
  if (c >= 0.75) return "High";
  if (c >= 0.55) return "Moderate";
  return "Low";
}

export function severityColor(severity: string): string {
  switch (severity) {
    case "critical":
      return "text-rose-300 bg-rose-500/15 border-rose-400/30";
    case "high":
      return "text-amber-200 bg-amber-500/15 border-amber-400/30";
    case "medium":
      return "text-cyan-200 bg-cyan-500/15 border-cyan-400/30";
    default:
      return "text-slate-300 bg-slate-500/15 border-slate-400/30";
  }
}
