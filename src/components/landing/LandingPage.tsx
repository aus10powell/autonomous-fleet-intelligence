import Link from "next/link";
import { ArchitectureDiagram } from "@/components/landing/ArchitectureDiagram";
import { profile } from "@/data/profile";

function Section({
  id,
  eyebrow,
  title,
  children,
}: {
  id: string;
  eyebrow?: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="section-anchor mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
      {eyebrow ? (
        <p className="mb-2 font-mono text-xs uppercase tracking-[0.2em] text-cyan-400/90">
          {eyebrow}
        </p>
      ) : null}
      <h2 className="font-[family-name:var(--font-display)] text-3xl text-off-white sm:text-4xl">
        {title}
      </h2>
      <div className="mt-6 space-y-4 text-base leading-relaxed text-slate-300 sm:text-lg">
        {children}
      </div>
    </section>
  );
}

const themes = [
  "Python ↔ C++ interoperability",
  "Embedded Linux",
  "Resource-aware edge inference",
  "Time-series anomaly detection",
  "Sensor fusion",
  "Store-and-forward pipelines",
  "Fleet observability",
  "Simulation & HIL testing",
  "Model drift monitoring",
  "Safe fallback behavior",
  "Human approval for recommendations",
];

export function LandingPage() {
  return (
    <>
      <section className="relative min-h-[88vh] overflow-hidden">
        <div className="wave-grid pointer-events-none absolute inset-0 opacity-70" aria-hidden />
        <div className="relative mx-auto flex min-h-[88vh] max-w-6xl flex-col justify-center px-4 py-20 sm:px-6">
          <p className="animate-pulse-soft mb-4 font-mono text-xs uppercase tracking-[0.22em] text-cyan-300">
            Case study · Synthetic fleet
          </p>
          <h1 className="animate-drift max-w-4xl font-[family-name:var(--font-display)] text-4xl leading-[1.1] text-off-white sm:text-6xl lg:text-7xl">
            Autonomous Fleet Intelligence
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-slate-300 sm:text-xl">
            AI for reliable autonomous systems in the real world
          </p>
          <p className="mt-4 max-w-xl text-sm text-slate-400 sm:text-base">
            A Staff AI Engineer portfolio demonstration of reliability and
            observability for autonomous ocean vehicles under intermittent
            connectivity, limited power, and constrained edge compute.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link
              href="/console"
              className="focus-ring rounded-md bg-cyan-400 px-5 py-2.5 text-sm font-medium text-navy-950 transition hover:bg-cyan-300"
            >
              Open mission console
            </Link>
            <Link
              href="/#challenge"
              className="focus-ring rounded-md border border-cyan-400/35 px-5 py-2.5 text-sm text-cyan-100 transition hover:border-cyan-300/60"
            >
              Read the challenge
            </Link>
          </div>
          <p className="mt-8 max-w-2xl text-xs leading-relaxed text-slate-500">
            Independent portfolio work. Does not imply employment by, endorsement
            from, or access to Saildrone or any other commercial operator. All
            vehicles, missions, and telemetry are synthetic.
          </p>
        </div>
      </section>

      <Section id="challenge" eyebrow="Mission" title="Engineering challenge">
        <p>
          Autonomous surface vehicles operate far from reliable networks: RF and
          satellite links drop, batteries and solar budgets tighten, sea state
          stresses sensors, and edge compute must stay within thermal and power
          envelopes.
        </p>
        <p>
          The question for platform and mission-operations engineers is not only
          “can the model detect anomalies?” but “can findings remain trustworthy
          when data arrives late, partially, or out of order — and can operators
          see the evidence?”
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {[
            "Intermittent connectivity & delayed uploads",
            "Limited power and solar variability",
            "Harsh environmental sensor stress",
            "Constrained, thermally limited edge compute",
          ].map((item) => (
            <li
              key={item}
              className="glass rounded-lg px-4 py-3 text-sm text-slate-200"
            >
              {item}
            </li>
          ))}
        </ul>
      </Section>

      <Section id="console-preview" eyebrow="Interactive demo" title="Synthetic mission console">
        <p>
          The console streams synthetic telemetry, detects multi-domain
          anomalies, ranks root causes with confidence, cites exact records, and
          continues analysis during simulated communication loss.
        </p>
        <Link
          href="/console"
          className="focus-ring inline-flex rounded-md border border-cyan-400/40 bg-cyan-400/10 px-4 py-2 text-sm text-cyan-200 hover:bg-cyan-400/20"
        >
          Launch fleet map & investigation workspace →
        </Link>
      </Section>

      <Section id="architecture" eyebrow="System design" title="Edge-versus-cloud architecture">
        <p>
          Data is collected aboard the vehicle, checked by deterministic health
          rules, optionally scored by resource-aware edge inference, buffered
          locally, and forwarded when links allow. Cloud aggregation enables
          fleet-level pattern analysis; operators approve or reject
          recommendations. Feedback returns into simulation and HIL tests.
        </p>
        <ArchitectureDiagram />
      </Section>

      <Section id="offline" eyebrow="Connectivity" title="Offline & intermittent behavior">
        <p>
          During outages the edge keeps collecting and can emit local findings.
          When connectivity returns, buffered packets are reconciled by
          timestamp — delayed uploads are first-class, not edge cases.
        </p>
        <p className="font-mono text-sm text-cyan-200/90">
          Prototype rule: never issue real navigation or control commands.
          Recommendations are hypotheses for operator review only.
        </p>
      </Section>

      <Section id="evaluation" eyebrow="Model quality" title="Evaluation & false-positive analysis">
        <p>
          Deterministic alerts and model hypotheses are labeled separately.
          Confidence, supporting telemetry/log evidence, and known failure modes
          are shown so operators can calibrate trust. Synthetic precision/recall
          figures in the console are illustrative — not a safety certification
          claim.
        </p>
      </Section>

      <Section id="hitl" eyebrow="Operations" title="Human-in-the-loop">
        <p>
          Operators can approve, reject, or annotate findings. Every action is
          written to an audit trail. Fleet dashboards surface recurring failure
          patterns without implying automatic remediation.
        </p>
      </Section>

      <Section id="implementation" eyebrow="Build" title="Technical implementation">
        <p>
          Next.js (App Router) + TypeScript + Tailwind. Analysis and
          evidence-linking logic is unit-tested. Synthetic fleet data is
          generated deterministically for reproducible demos and deploys cleanly
          to Vercel.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {themes.map((t) => (
            <span
              key={t}
              className="rounded-full border border-cyan-400/20 bg-navy-800/60 px-3 py-1 text-xs text-slate-300"
            >
              {t}
            </span>
          ))}
        </div>
      </Section>

      <Section id="limitations" eyebrow="Responsible use" title="Limitations">
        <ul className="list-disc space-y-2 pl-5">
          <li>All vehicles, missions, and telemetry are synthetic.</li>
          <li>The prototype does not command real vehicles.</li>
          <li>Findings are hypotheses — not certified maritime safety outputs.</li>
          <li>
            No Saildrone logos, proprietary vehicle designs, or proprietary data
            are used.
          </li>
          <li>
            Uncertainty, evidence gaps, and failure modes are intentionally
            visible.
          </li>
        </ul>
      </Section>

      <Section id="about" eyebrow="Engineer" title={`About ${profile.name}`}>
        <p className="text-cyan-200">{profile.title}</p>
        <p>{profile.headline}</p>
        {profile.about.map((p) => (
          <p key={p}>{p}</p>
        ))}
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {profile.focusAreas.map((f) => (
            <li key={f} className="text-sm text-slate-300">
              · {f}
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href={profile.resumeUrl}
            className="focus-ring rounded-md border border-cyan-400/40 px-4 py-2 text-sm text-cyan-100 hover:bg-cyan-400/10"
          >
            {profile.resumeLabel}
          </a>
          <a
            href={profile.linkedin}
            className="focus-ring rounded-md px-4 py-2 text-sm text-slate-300 hover:text-cyan-300"
          >
            LinkedIn
          </a>
          <a
            href={profile.github}
            className="focus-ring rounded-md px-4 py-2 text-sm text-slate-300 hover:text-cyan-300"
          >
            GitHub
          </a>
        </div>
      </Section>

      <section
        id="contact"
        className="section-anchor border-t border-cyan-400/10 bg-navy-900/50"
      >
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <h2 className="font-[family-name:var(--font-display)] text-3xl text-off-white sm:text-4xl">
            {profile.contactCta}
          </h2>
          <p className="mt-4 max-w-2xl text-slate-300">{profile.contactBlurb}</p>
          <a
            href={`mailto:${profile.email}?subject=Autonomous%20fleet%20reliability`}
            className="focus-ring mt-8 inline-flex rounded-md bg-cyan-400 px-5 py-2.5 text-sm font-medium text-navy-950 hover:bg-cyan-300"
          >
            Email {profile.email}
          </a>
        </div>
      </section>
    </>
  );
}
