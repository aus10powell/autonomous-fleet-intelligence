import Link from "next/link";
import { profile } from "@/data/profile";

export function SiteFooter() {
  return (
    <footer className="border-t border-cyan-400/10 bg-navy-950/90">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          © {new Date().getFullYear()} {profile.name}. Synthetic demonstration —
          not affiliated with any commercial maritime autonomy operator.
        </p>
        <div className="flex flex-wrap gap-4">
          <Link href="/console" className="focus-ring hover:text-cyan-300">
            Mission Console
          </Link>
          <a href={profile.resumeUrl} className="focus-ring hover:text-cyan-300">
            Résumé
          </a>
          <a href={`mailto:${profile.email}`} className="focus-ring hover:text-cyan-300">
            Contact
          </a>
        </div>
      </div>
    </footer>
  );
}
