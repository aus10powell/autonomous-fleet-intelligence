# Autonomous Fleet Intelligence

Portfolio case study: **AI for reliable autonomous systems in the real world**.

A polished Next.js demonstration of fleet reliability and observability for autonomous surface vehicles operating under intermittent connectivity, limited power, harsh environments, and constrained edge compute.

> Independent portfolio work. Does **not** imply employment by, endorsement from, or access to Saildrone or any commercial maritime autonomy company. All vehicles, missions, and telemetry are **synthetic**. The prototype never issues real navigation or control commands.

## Features

- Case-study landing page (challenge, architecture, offline behavior, HITL, limitations, about, contact)
- Interactive **synthetic ASV mission console**
  - Fleet map with live mission positions
  - Mission telemetry replay
  - Deterministic alerts vs model hypotheses
  - Multi-channel correlation and ranked root causes with confidence
  - Exact telemetry/log evidence citations
  - Operator approve / reject / annotate + audit trail
  - Simulated communications loss, edge buffering, and reconnect reconciliation
  - Fleet-wide recurring failure patterns
  - Synthetic precision / recall / false-positive notes
- Editable profile data in a single file
- Unit tests for analysis and evidence-linking behavior
- Vercel-ready deployment

## Tech stack

- Next.js (App Router) + TypeScript
- Tailwind CSS
- Vitest
- Deployable to Vercel

## Local setup

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Mission console: [http://localhost:3000/console](http://localhost:3000/console).

### Scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Local development server |
| `npm run build` | Production build |
| `npm run start` | Serve production build |
| `npm test` | Run unit tests |
| `npm run export:data` | Write `data/synthetic-fleet.json` |

## Edit your profile

Update biography, résumé, and contact details in:

```
src/data/profile.ts
```

Résumé page: `/resume`.

## Synthetic dataset

Deterministic generators live in `src/lib/telemetry/generator.ts`. Export a JSON snapshot:

```bash
npm run export:data
```

Scenarios include sensor drift, GPS disagreement, battery/solar issues, thermal throttling, intermittent satellite comms, weather-correlated sensor failures, firmware regression, route deviation, and delayed uploads.

## Architecture (summary)

Vehicle collect → deterministic health checks → resource-aware edge inference → local buffer → intermittent uplink → cloud aggregation → operator review → simulation/HIL feedback.

Recommendations are **hypotheses for operator review**, not vehicle control.

## Deploy to Vercel

1. Push this repository to GitHub.
2. Import the project in [Vercel](https://vercel.com/new).
3. Framework preset: **Next.js** (default).
4. Optional: set `NEXT_PUBLIC_SITE_URL` to your production URL for canonical metadata.
5. Deploy.

Or from the CLI:

```bash
npx vercel
```

## Tests

```bash
npm test
```

Coverage focuses on:

- Deterministic vs model finding separation
- Evidence linkage on every hypothesis
- Root-cause confidence ranking
- Offline buffer partition + reconnect reconciliation

## Responsible use

- Synthetic fleet only
- No real vehicle control
- Deterministic alerts clearly distinguished from model analysis
- Uncertainty, evidence, and failure modes are shown
- No unsupported maritime safety or certification claims

## License

Portfolio / demonstration code. Use and adapt with attribution appreciated.
