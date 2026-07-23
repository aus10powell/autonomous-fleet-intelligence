/**
 * Editable profile data — update biography, résumé, and contact details here.
 * This is the single source of truth for About / Resume / Contact sections.
 */
export const profile = {
  name: "Austin Powell",
  title: "Staff AI Engineer",
  headline: "Reliability & observability for autonomous systems at the edge",
  location: "San Francisco Bay Area",
  email: "hello@example.com",
  linkedin: "https://www.linkedin.com/in/",
  github: "https://github.com/",
  resumeUrl: "/resume",
  resumeLabel: "View résumé",
  about: [
    "I design AI systems that stay useful when connectivity drops, power is scarce, and the environment is hostile — the conditions autonomous platforms actually operate in.",
    "This case study is a portfolio demonstration of fleet-level anomaly investigation: synthetic vehicles, evidence-linked root-cause ranking, offline buffering, and human-in-the-loop review. It does not represent employment by, endorsement from, or access to any commercial maritime autonomy company.",
  ],
  focusAreas: [
    "Edge inference under resource constraints",
    "Time-series anomaly detection & sensor fusion",
    "Store-and-forward observability pipelines",
    "Human-in-the-loop operational AI",
  ],
  experience: [
    {
      role: "Staff / Senior AI Engineer",
      org: "Your Company",
      years: "20XX — Present",
      bullets: [
        "Led reliability-focused ML systems for intermittent, edge-constrained environments.",
        "Built evaluation harnesses that separate deterministic alerts from model hypotheses.",
      ],
    },
    {
      role: "ML / Autonomy Engineer",
      org: "Prior Role",
      years: "20XX — 20XX",
      bullets: [
        "Shipped sensor-fusion and anomaly-detection pipelines with operator review workflows.",
        "Partnered with embedded teams on Python/C++ boundaries and resource-aware inference.",
      ],
    },
  ],
  contactCta: "Discuss autonomous fleet reliability",
  contactBlurb:
    "Interested in reliability, observability, or AI for intermittent-connectivity fleets? Let’s talk about architecture, evaluation, and operator workflows.",
} as const;

export type Profile = typeof profile;
