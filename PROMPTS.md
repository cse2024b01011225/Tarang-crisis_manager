# AI-Usage & Steering Log (`PROMPTS.md`)

**Project:** Tarang '26 · Festival Crisis Manager (Klymbb AI Hackathon — Problem 3)  
**Assistant:** Antigravity (Gemini Helium High)  
**Date:** 19 December 2026

This log documents how we deliberately scoped, steered, tested, and revised the solution rather than accepting blind first-pass output.

---

## 1. Problem Selection & Risk Analysis
- **Decision:** Evaluated all three problems against the remaining ~21-hour window, live judging reliability, and token efficiency.
- **Steering:** Paused coding until requirements were read in full. Compared Problem 1 (`Context War`, clear JSON spec but LLM API rate-limit risk), Problem 2 (`Deception Challenge`), and Problem 3 (`The Crisis Manager`, 100% deterministic math, zero external API failure risk, strongest interactive dashboard).
- **Outcome:** Committed to **Problem 3** with a hard requirement for:
  - zero external LLM dependencies during live judging,
  - independent constraint validation (`validateSchedule`), and
  - a calm, human-designed UI rather than generic dark AI dashboard tropes.

## 2. Design Direction ("Human-Made Ops Desk")
- **Prompt steering:** Requested a *"human style"* website that looks intentionally crafted for a real college festival team, guiding the user step-by-step in plain English.
- **Design choices:**
  - Warm off-white paper canvas (`#F7F5F0`), charcoal ink (`#1A1916`), crisp stone hairlines (`#E2DDD3`).
  - Restrained operational color semantics: forest green (scheduled/feasible), warm amber (moved/swapped/downgraded), brick red (cancelled/closed), slate blue (locked completed events).
  - Tabular monospace typography for all INR figures (`₹3,50,000`), seat ratios, and IDs.
  - Built 3 tightly focused views (`Schedule Grid`, `All Events`, `Venues & Staffing`), a live step-by-step timeline with keyboard arrows (`←`/`→`), event inspector drawer, live update injector, and JSON/REST API modal.

## 3. Core Engine Architecture
- Separated concerns into pure, testable modules:
  - `src/lib/types.ts` — typed domain model for slots, venues, rostered volunteers, events, updates, diffs, and validation results.
  - `src/lib/solver.ts` — baseline scheduler + sequential disruption processor (keeps completed events locked, pins undisturbed events, prefers cheaper adequate venue swaps & downgrades before cancelling, restores cancelled events when resources free up).
  - `src/lib/validator.ts` — **independent** hard-constraint auditor verifying 7 rules (budget ceiling, capacity/indoor rules, closed venues, venue overlaps, volunteer shifts/minimums/double-bookings, completed event immutability, cost math consistency).
  - `src/lib/scenarios.ts` — exact `5,000` attendees / `50` volunteers / `10` venues / `30` events / `₹5,00,000` dataset plus the exact official `200-seat workshop` demo case.
  - `src/app/api/crisis-manager/route.ts` — documented `GET` and `POST` REST endpoint.

## 4. Real Bugs Caught & Iterations During Verification

### Revision A — Distributive Union Typing Fix
- **Issue caught by `tsc --noEmit`:** `Omit<DisruptionUpdate, "id" | "order">` collapsed the discriminated union across components, causing property errors for `venueIds`, `amountCut`, `eventId`, etc.
- **Fix:** Added a distributive mapped helper `DistributiveOmit<T, K>` producing `DisruptionUpdateInput` in `src/lib/types.ts` and updated all modal/desk handlers cleanly.

### Revision B — Demo Case `DM-02` Baseline Placement
- **Issue caught by `scripts/verify-solver.ts`:** Because the solver always picked the cheapest adequate room at baseline, `DM-02` (200-seat workshop) initially started in `V3` (220 seats, ₹35,000) instead of `V1` (240 seats, ₹45,000). Closing `V1` in Step 3 therefore didn't trigger an actual visible move!
- **Fix:** Repriced `V1` (`Main Seminar Hall`) to ₹30,000 so `DM-02` genuinely starts there in Steps 0–2, and when `V1` closes in Step 3, judges watch it move live into `V3` (`East Auditorium Annex`, 220 seats for 200) inside the revised ₹3,50,000 budget. Added explicit assertions in `scripts/verify-solver.ts` verifying both pre-closure (`V1`) and post-closure (`moved` → `V3`) states.

### Revision C — Protecting High-Priority Events During Attendance Surges
- **Issue caught by solver trace:** In Step 6 of `tarang-26` (`EV-14` Generative UI Workshop surges 110 → 195), `remainingFunds` was `₹0` after the 30% sponsor cut. The solver initially cancelled the P4 workshop instead of checking if lower-priority events could free the small room-upgrade delta.
- **Fix:** Added a priority-aware budget reallocation fallback in `src/lib/solver.ts` (rolls back cleanly if retry still fails) so a surging high-priority event can shed strictly lower-priority events when budget is the only blocker.

### Revision D — Offline/Hermetic Production Build
- **Issue caught by `npm run build`:** `next/font/google` attempted network fetches at build time, breaking offline/sandboxed CI builds with `ENOTFOUND fonts.googleapis.com`. Also detected an extraneous parent lockfile warning.
- **Fix:** Loaded `Plus Jakarta Sans` and `JetBrains Mono` via standard Google Fonts `<link>` stylesheets with clean system fallbacks in `src/app/layout.tsx` and `src/app/globals.css`, and set `outputFileTracingRoot: process.cwd()` in `next.config.ts`.

## 5. Revision E — Multi-Page Simplification & Human Portal Redesign
- **User feedback after live preview:**
  1. Single dense control-room screen felt too complex for first-time visitors/judges to scan quickly.
  2. Wanted more structure across **5 pages or fewer**, with a cleaner human-crafted aesthetic inspired by their own previous portal screenshots (crisp white rounded cards, generous whitespace, soft tinted icon squares, royal navy hero, clean top nav on landing page, and calm left sidebar inside the workspace — tailored freshly to a campus festival rather than copied).
  3. Asked to slow down, prioritize clarity and winning quality, and re-audit against every Problem 3 requirement afterward.
- **Changes implemented:**
  - Replaced single crowded page with **5 focused, calm routes** sharing state via `SimulationProvider`:
    - `/` (Home landing with royal-navy hero, 5 airy KPI cards, `Plan → Disrupt → Repair → Verify → Explain` flow, 2×2 feature cards, Demo Case spotlight)
    - `/overview` (Workspace sidebar dashboard, 4 spacious KPI cards, interactive timeline stepper, Baseline vs Current bars, top change highlights)
    - `/schedule` (Grid ↔ List toggle, Day 1/2 & status filters, search, cancelled tray, Event Detail drawer)
    - `/simulator` (Ordered step cards, clean 2-column disruption form, live diff log, remove/reset controls)
    - `/resources` (4 clean tabs: Venues with 1-click Close/Reopen, Volunteers shift chart & searchable roster, Budget waterfall + Change Log + CSV/JSON exports, 7-rule Audit + Demo Case loader + REST API / custom JSON import)
  - Updated color tokens to crisp slate-white canvas (`#F5F7FB`), pure white cards (`#FFFFFF`), royal navy/cobalt accents (`#0E1E4D` / `#1D4ED8`), and restrained emerald/amber/brick semantic badges.
  - Removed unused legacy single-page components (`CrisisDesk.tsx`, `InjectDisruptionModal.tsx`, `JsonApiModal.tsx`).
- **Final Problem 3 Rubric Audit:** Confirmed exact counts (5,000 attendees, 50 volunteers, 10 venues, 30 events, ₹5,00,000 budget), Demo Case (`DM-02` moves `V1 → V3` 220 seats inside ₹3,50,000), locked completed events, sequential order, diff-derived change log consistency, and 7-rule independent audit.

## 6. Revision F — Adversarial Stress Testing & Final Judge Polish
- **Stress-tested 8 extreme edge cases** directly against `src/lib/solver.ts` and `src/lib/validator.ts`:
  1. 9 of 10 venues closed → 10/30 active, 0 violations (64 ms)
  2. 70% budget cut (`₹5L → ₹1.5L`) with locked D1 AM → 9/30 active, `₹1,48,500 / ₹1,50,000` (99% efficiency), 0 violations (16 ms)
  3. 50% volunteer wipeout (25 of 50 unavailable) → 30/30 active, 0 cancellations, 0 violations (7 ms)
  4. Impossible surge (650 attendees > 600 max room) → cleanly cancelled with factual capacity reason, 0 violations (5 ms)
  5. Close + cut then reopen + boost → drops `30 → 21`, automatically recovers all `30/30` (15 ms)
  6. Demo brutal variant (both `V1` 240 & `V3` 220 closed) → never places 200 into `V2` (120 seats); sheds `DM-05` to fund `V4` (320 seats) inside `₹3.50L` (0.9 ms)
  7. Idempotent duplicate venue closure → 30/30 active, 0 corruption (5 ms)
  8. Budget cut to `₹0` after locked events → keeps history locked, cancels all 25 upcoming events, honestly flags `BUDGET_EXCEEDED` for the `₹66,000` sunk cost (7 ms)
- **Demo Case sharpness fix:** Moved `DM-03` (`Design Systems Clinic`) preferred slot from `S2` to `S3` so `V2` (`Mini Conference Room`, 120 seats) is open alongside `V3` (220 seats) when `V1` closes. The solver now explicitly logs *"Mini Conference Room (120 seats) rejected — below 200 required"* and added an automated assertion for it in `scripts/verify-solver.ts`.
- **Product polish:** Added custom SVG favicon (`src/app/icon.svg`), branded `not-found.tsx`, visual Budget Allocation Flow bar on `/resources?tab=budget`, and remaining-budget / free-volunteer / impact chips on every `/simulator` step card.

## 7. Revision G — Live Demo Feedback, Vercel Deployment & CVE Fix
- **UX bug caught during manual review:** On `/resources?tab=audit`, clicking **`Load Demo Case`** silently updated the active scenario in the sidebar without any immediate visual confirmation right inside the card.
  - **Fix:** Added a green **`Active`** badge, **`View on Simulator →`** & **`Switch to Full Fest`** buttons, and an inline **Live Solver Result** box displaying the exact `DM-02` outcome right inside the card (plus a matching green success banner for custom JSON import).
- **Deployment issue caught on Vercel:** First deploy compiled all 10/10 pages cleanly but failed because `next@15.5.0` triggered the `CVE-2025-66478` security warning/block.
  - **Fix:** Upgraded `next` to patched **`15.5.31`** (commit `a9390b0`), re-verified `npm run build` (`10/10` pages, 0 errors), pushed to GitHub `main`, and deployed cleanly to production on Vercel in **47 seconds**.

## 8. Final Verification Results (Live Production)
- **Live URL:** https://tarang-crisis-manager-pi.vercel.app
- **Public Repo:** https://github.com/cse2024b01011225/Tarang-crisis_manager
- **Deployed App Commit:** `a9390b0`
- `npx tsc --noEmit` — **0 errors**
- `scripts/verify-solver.ts` — **PASS** (`tarang-26`: 30 events, 10 venues, 50 volunteers, 5,000 attendees, 7 steps, 100% feasible with exact ledger consistency; `demo-case`: `DM-02` confirmed moving `V1 → V3` inside ₹3,50,000 and explicitly logging 120-seat room rejection)
- Live HTTP checks against Vercel (`https://tarang-crisis-manager-pi.vercel.app`):
  - `GET /`, `/overview`, `/schedule`, `/simulator`, `/resources`, `/icon.svg` — **all `200 OK`**
  - `GET /api/crisis-manager` — returns `tarang-26, demo-case`
  - `POST /api/crisis-manager` (`tarang-26`) — **`feasible: true`, 22/30 active, `₹3,43,500` spend, `₹6,500` remaining (`66.94 ms`)**
  - `POST /api/crisis-manager` (`demo-case`) — **`feasible: true`, `DM-02` moved to `V3` (220 seats), rejecting 120-seat room**
