import type { Metadata } from "next";
import Link from "next/link";
import { profile } from "@/data/profile";

export const metadata: Metadata = {
  title: "Résumé",
  description: `${profile.name} — ${profile.title}. Editable from src/data/profile.ts.`,
};

export default function ResumePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-cyan-400">
        Résumé
      </p>
      <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl text-off-white">
        {profile.name}
      </h1>
      <p className="mt-2 text-cyan-200">{profile.title}</p>
      <p className="mt-1 text-sm text-slate-400">
        {profile.location} ·{" "}
        <a className="focus-ring text-cyan-300 hover:underline" href={`mailto:${profile.email}`}>
          {profile.email}
        </a>
      </p>
      <p className="mt-6 text-slate-300">{profile.headline}</p>

      <section className="mt-10">
        <h2 className="font-mono text-xs uppercase tracking-[0.18em] text-slate-500">
          Focus
        </h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-slate-300">
          {profile.focusAreas.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="font-mono text-xs uppercase tracking-[0.18em] text-slate-500">
          Experience
        </h2>
        <div className="mt-4 space-y-6">
          {profile.experience.map((job) => (
            <article key={job.role + job.org}>
              <h3 className="text-lg text-off-white">{job.role}</h3>
              <p className="text-sm text-slate-400">
                {job.org} · {job.years}
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
                {job.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <p className="mt-10 text-xs text-slate-500">
        Edit content in{" "}
        <code className="text-cyan-300">src/data/profile.ts</code>. This page is
        a portfolio placeholder — replace with your details.
      </p>
      <Link
        href="/#contact"
        className="focus-ring mt-6 inline-flex rounded-md border border-cyan-400/40 px-4 py-2 text-sm text-cyan-100 hover:bg-cyan-400/10"
      >
        {profile.contactCta}
      </Link>
    </div>
  );
}
