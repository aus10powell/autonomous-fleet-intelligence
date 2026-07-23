import Link from "next/link";
import { profile } from "@/data/profile";

const links = [
  { href: "/#challenge", label: "Challenge" },
  { href: "/#architecture", label: "Architecture" },
  { href: "/console", label: "Mission Console" },
  { href: "/#about", label: "About" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-cyan-400/10 bg-navy-950/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="focus-ring group rounded-sm">
          <span className="font-[family-name:var(--font-display)] text-lg tracking-tight text-off-white sm:text-xl">
            Autonomous Fleet Intelligence
          </span>
          <span className="mt-0.5 block text-[11px] uppercase tracking-[0.18em] text-cyan-300/80">
            Portfolio case study
          </span>
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="focus-ring rounded-sm text-sm text-slate-300 transition hover:text-cyan-300"
            >
              {l.label}
            </Link>
          ))}
          <Link
            href="/#contact"
            className="focus-ring rounded-md border border-cyan-400/40 bg-cyan-400/10 px-3 py-1.5 text-sm text-cyan-200 transition hover:bg-cyan-400/20"
          >
            {profile.contactCta}
          </Link>
        </nav>
        <Link
          href="/console"
          className="focus-ring rounded-md border border-cyan-400/40 px-3 py-1.5 text-sm text-cyan-200 md:hidden"
        >
          Console
        </Link>
      </div>
    </header>
  );
}
