const stages = [
  { title: "Vehicle collect", detail: "Sensors, power, logs" },
  { title: "Health checks", detail: "Deterministic rules" },
  { title: "Edge inference", detail: "Resource-aware ML" },
  { title: "Local buffer", detail: "Store-and-forward" },
  { title: "Uplink", detail: "Intermittent sat/RF" },
  { title: "Cloud aggregate", detail: "Fleet patterns" },
  { title: "Operator review", detail: "Approve / reject" },
  { title: "Test feedback", detail: "Sim & HIL loops" },
];

export function ArchitectureDiagram() {
  return (
    <div className="mt-8" role="img" aria-label="Edge to cloud fleet intelligence architecture">
      <div className="hidden gap-2 overflow-x-auto pb-2 md:flex">
        {stages.map((s, i) => (
          <div key={s.title} className="flex items-center gap-2">
            <div className="glass min-w-[6.5rem] rounded-xl px-3 py-4 text-center">
              <div
                className="mx-auto mb-3 h-2.5 w-2.5 rounded-full bg-cyan-400 animate-pulse-soft"
                style={{ animationDelay: `${i * 0.15}s` }}
              />
              <p className="text-xs font-medium text-off-white">{s.title}</p>
              <p className="mt-1 text-[10px] text-slate-400">{s.detail}</p>
            </div>
            {i < stages.length - 1 ? (
              <span className="text-cyan-500/50" aria-hidden>
                →
              </span>
            ) : null}
          </div>
        ))}
      </div>
      <ol className="grid gap-3 md:hidden">
        {stages.map((s, i) => (
          <li key={s.title} className="glass rounded-lg px-4 py-3">
            <span className="font-mono text-xs text-cyan-400">
              {String(i + 1).padStart(2, "0")}
            </span>
            <p className="text-sm text-off-white">{s.title}</p>
            <p className="text-xs text-slate-400">{s.detail}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
