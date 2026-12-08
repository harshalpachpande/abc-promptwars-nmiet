# QuadLedger — Smart Campus Space Allocation, Energy Clustering & Facility Operations

QuadLedger is a functional full-stack campus operations platform built for the **Campus Environment** vertical. It solves classroom/lab scheduling fragmentation, idle HVAC energy waste, and slow facility maintenance triage through deterministic constraint-satisfaction optimization paired with server-side Gemini AI incident classification.

---

## 1. Chosen Vertical
**Campus Environment** — University Operations, Academic Space Utilization, Campus Sustainability, and Facility Maintenance Workflows.

---

## 2. Identified Problem
Higher-education campuses lose 30–45% of instructional space efficiency and significant utility budgets every semester due to three disconnected operational bottlenecks:
1. **Capacity-to-Room Mismatch**: Small 18–25 student seminars and club meetings frequently occupy 95–180 seat auditoriums because legacy semester timetabling lacks dynamic right-sizing.
2. **Thermal & HVAC Wing Fragmentation**: Isolated single-room evening or off-peak bookings force central building HVAC zones to stay conditioned across multi-hour idle gaps.
3. **Unprioritized Maintenance & Disrupted Classes**: Classroom AV, electrical, or laboratory fume-hood failures arrive as unstructured text reports without automated safety severity grading, trade routing, or conflict-free class relocation.

---

## 3. Proposed Solution
**QuadLedger** unifies campus space scheduling, energy optimization, and maintenance dispatch into a single interactive console:
- **Hourly Space & Thermal Matrix (`Overview & Matrix`)**: Visualizes room occupancy across 4 campus buildings (08:00–20:00), highlights oversized room waste, supports instant attendee check-in and no-show HVAC release, and switches between `Normal Academic Day`, `Midterm Exam Week`, and `Summer Reduced Wing` scenarios.
- **Multi-Criteria Room Allocation Solver (`Smart Allocator`)**: Evaluates every campus room against hard constraints (headcount, equipment, ADA access, conflict-free time slots, operational status) and ranks eligible rooms on a transparent 100-point optimization scale.
- **HVAC & Space Consolidation Engine (`Energy Consolidator`)**: Scans active schedules for oversized auditorium bookings and isolated building wing outliers, calculating exact kWh and utility cost savings for conflict-free relocations with single-click or batch execution.
- **AI-Assisted Maintenance & Relocation Triage (`Maintenance Triage`)**: Processes plain-English facility/lab fault reports via a server-side Gemini API endpoint (`/api/triage`) using structured JSON schema output to determine severity, trade team, SLA, evacuation requirement, technical root-cause hypothesis, and automatically pairs the incident with the top conflict-free replacement room for impacted classes.
- **Operational Registry & Audit Export (`Rooms & Ledger`)**: Full CRUD management for campus spaces and bookings, live search/filtering, and `.csv` schedule export.

---

## 4. Approach and Logic

### A. Constraint-Satisfaction & Scoring Algorithm (`src/lib/optimizer.ts`)
Each candidate room $r$ for a requested session $q$ undergoes:
1. **Hard Feasibility Filtering**:
   - $r.\text{operationalStatus} \neq \text{"Out of Service"}$
   - $r.\text{capacity} \ge q.\text{headcount}$
   - $q.\text{requiredEquipment} \subseteq r.\text{equipment}$
   - $q.\text{adaRequired} \implies r.\text{adaAccessible} = \text{true}$
   - Zero temporal overlap $[q.\text{start}, q.\text{end}) \cap [b.\text{start}, b.\text{end}) = \emptyset$ across active bookings in $r$.
2. **Weighted Multi-Criteria Scoring ($0\text{–}100$)**:
   - **Capacity Fit ($0\text{–}45\text{ pts}$)**: Rewards occupancy ratios $\rho = \frac{q.\text{headcount}}{r.\text{capacity}} \in [0.65, 0.95]$ and penalizes oversized auditorium assignments ($\rho < 0.38$).
   - **HVAC Wing Clustering ($0\text{–}30\text{ pts}$)**: Counts active bookings in the *same building* within $\pm 1\text{ hour}$ of the requested slot. Co-locating sessions in already-conditioned wings avoids cold-zone HVAC startup penalties.
   - **Building & Lab Preservation ($0\text{–}25\text{ pts}$)**: Honors building preference and discourages assigning general seminars into specialized Wet Labs or Electronics Labs unless lab hardware is required.

### B. Consolidation & Energy Waste Model
- **Oversized Waste**: Flags rooms with capacity $\ge 60$ seats operating below $38\%$ seat utilization.
- **Isolated Zone Overhead**: Detects rooms with $\ge 2$-hour idle gaps or isolated single-wing activations and solves for a conflict-free replacement room with strictly lower combined thermal draw ($\text{kWh}$).
- **Utility Rate**: Calculated at $\$0.16/\text{kWh}$ and $0.39\text{ kg CO}_2\text{e}/\text{kWh}$.

### C. AI Triage & Operations Briefing (`/api/triage`, `/api/briefing`)
- Powered server-side by `@google/genai` (`gemini-4-hydrogen`) with strict `responseSchema` enforcement (`Type.OBJECT`) so every AI response returns validated enums (`Critical | High | Moderate | Routine`, trade team routing, integer SLA hours, boolean evacuation lockout flag) without fragile regex parsing.
- API keys remain strictly server-side (`process.env.GEMINI_API_KEY`) and are never exposed to the browser bundle.

---

## 5. System Architecture & Technology Stack
```mermaid
flowchart LR
  UI["React 19 + TypeScript SPA<br/>(Vite Code-Split Views)"] -->|"Constraint Solver<br/>(src/lib/optimizer.ts)"| State["campusReducer +<br/>localStorage Persistence"]
  UI -->|"POST /api/triage & /api/briefing<br/>(22s Timeout Guard)"| API["Vercel Serverless / Express<br/>(Same-Origin + Rate Limit + JSON Guard)"]
  API -->|"Optional Distributed Limit"| Redis["Upstash Redis REST"]
  API -->|"Server-Side GEMINI_API_KEY"| Gemini["Gemini 4 Hydrogen<br/>(Structured JSON Schema)"]
```

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons
- **Backend & Serverless API**: Node.js, Express (local dev/production server via `server.ts`) + Vercel Serverless Functions (`/api/triage.ts`, `/api/briefing.ts`, `/api/health.ts`)
- **AI Integration**: `@google/genai` SDK (`gemini-4-hydrogen` with structured JSON schemas)
- **Persistence**: Browser `localStorage` (`quadledger_state_v1`) with instant reset to deterministic scenario presets
- **Quality & Accessibility Tooling**: TypeScript (`tsc --noEmit`), `oxlint` (with React + `jsx-a11y` rules), `prettier`, `vitest`, Testing Library, and `axe-core`

---

## 6. Working Methodology
1. **Select a Scenario or Add Data**: Start in `Overview & Matrix` to inspect the campus timetable under Normal, Midterm, or Summer load.
2. **Identify & Resolve Waste**: Inspect amber oversized blocks in the matrix, or open `Energy Consolidator` to review and apply kWh-saving relocations.
3. **Allocate New Sessions**: Use `Smart Allocator` to specify headcount, time window, and lab equipment; review exact scoring breakdowns and assign the optimal room.
4. **Triage Incidents & Relocate Classes**: Submit a facility or lab issue in `Maintenance Triage`; Gemini classifies urgency and safety actions while the local solver recommends a replacement room for affected sessions.
5. **Audit & Export**: Manage spaces and export schedules to `.csv` in `Rooms & Ledger`.

---

## 7. Assumptions
- Campus operating hours span `08:00` to `20:00` in 1-hour scheduling blocks.
- HVAC kW power draw and idle standby penalty figures represent zone-averaged classroom/lab thermal loads for comparative decision-making.
- Commercial campus electricity pricing is modeled at `$0.16/kWh` and grid emissions intensity at `0.39 kg CO2e/kWh`.
- Persistent workspace edits are stored locally in the browser (`localStorage`) so evaluators can test full CRUD workflows immediately without external database credentials.

---

## 8. Security, Accessibility & Verification

### Security Controls
- **Server-Side API Key Isolation**: `GEMINI_API_KEY` is accessed exclusively in server-side modules (`api/_lib/gemini.ts`) and never bundled into browser code.
- **Distributed & Fallback Rate Limiting**: `/api/triage` and `/api/briefing` enforce per-IP limits via Upstash Redis REST (`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`) when configured on Vercel, falling back gracefully to an in-memory sliding-window limiter (`api/_lib/rateLimit.ts`).
- **Same-Origin, Content-Type & Schema Validation**: `POST` endpoints enforce `application/json` media types (`415`), reject mismatched cross-origin browser requests (`403`), strip ASCII control characters, clamp numeric bounds, enforce 20-second upstream timeouts, and validate Gemini JSON outputs at runtime (`validateTriageResult` / `validateBriefingResult`).
- **HTTP Security Headers**: Both `server.ts` and `vercel.json` attach `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, production `Strict-Transport-Security`, and strict `Content-Security-Policy`.

### Accessibility (WCAG AA)
- Skip-to-main-content link, semantic landmarks (`<aside>`, `<header>`, `<main>`, `<nav>`), `aria-current="page"`, `aria-expanded` collapsible state indicators, and `aria-live="polite"` status announcements.
- Keyboard-accessible mobile navigation drawer with `role="dialog"`, `aria-modal="true"`, `Escape`-key dismissal, full `Tab`/`Shift+Tab` focus trap, and focus restoration.
- Explicit `<label htmlFor>` form associations, `<th scope="col">` data table headers, `44px` (`h-11`) matrix touch targets, `:focus-visible` outlines, `prefers-reduced-motion` support, and automated `axe-core` WCAG 2.1 AA test verification across every workspace view.

### Automated Testing, Linting & Build Verification
```bash
npm test               # Runs Vitest unit, reducer, API client, security, mocked Gemini, React UI, and multi-view axe-core tests
npm run lint           # Runs strict TypeScript check (tsc --noEmit) + oxlint (React & jsx-a11y rules)
npm run format:check   # Verifies consistent Prettier formatting across frontend and API code
npm run build          # Production Vite bundle verification
```

---

## 9. Local Setup & Vercel Deployment

### Local Development
```bash
npm install
# Configure GEMINI_API_KEY in .env (optional for deterministic tools; required for AI Triage & AI Briefing)
npm run dev
```
The Express + Vite server starts on `http://localhost:3000`.

### Deploy to Vercel
1. Push this repository to a **public** GitHub repository containing a **single branch** (`main`, `< 10 MB`).
2. Import the repository in [Vercel](https://vercel.com).
3. Add `GEMINI_API_KEY` under **Project Settings → Environment Variables**.
4. Deploy — `vercel.json` automatically serves the Vite SPA from `dist/` and mounts `/api/triage`, `/api/briefing`, and `/api/health` as Vercel Serverless Functions.

