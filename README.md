# Tarang '26 · Festival Crisis Manager

**Klymbb AI Hackathon — Problem 3 (The Crisis Manager)**

A clear, human-friendly operations planner for keeping a **5,000-attendee, 50-volunteer, 10-venue, 30-event** college festival running within a **₹5,00,000** budget as disruptions hit sequentially. Zero external LLM APIs — deterministic constraint solver solves all steps in **~40 ms** and independently audits every rule.

- **Live URL:** https://tarang-crisis-manager-pi.vercel.app
- **Deployed App Commit:** `a9390b0` (Next.js `15.5.31`, patched `CVE-2025-66478`)
- **Public GitHub Repo:** https://github.com/cse2024b01011225/Tarang-crisis_manager
- **AI Usage Log:** [`PROMPTS.md`](./PROMPTS.md)

---

## Application Pages (5 Focused Views)

| Route | Purpose |
|---|---|
| `/` | **Home** — Clean overview explaining the problem, headline festival stats, workflow (`Plan → Disrupt → Repair → Verify → Explain`), and 1-click Demo Case launch. |
| `/overview` | **Dashboard Overview** — Left-sidebar workspace with 4 KPI cards, interactive step-by-step timeline (`Step 0 → Step 6`), Baseline vs Current comparison bars, and top change highlights. |
| `/schedule` | **Schedule & Events** — Venue-by-slot timetable Grid & searchable Event List toggle, Day 1/2 & status filters, cancelled tray, and clickable Event Detail drawer (crowd fit, volunteer roster, cost math, explanation, quick actions). |
| `/simulator` | **Crisis Simulator** — Ordered disruption cards showing each step's impact, plus a clean form to add new disruptions (`venue_close`, `venue_reopen`, `sponsor_withdraw`, `budget_boost`, `speaker_cancel`, `volunteer_drop`, `attendance_surge`, `event_complete`) and live diff log. |
| `/resources` | **Venues, Team, Budget & Audit** — 4 clean tabs covering all 10 venues (1-click Close/Reopen), 50 volunteers (shift bars + searchable roster), Budget waterfall & full Change Log (CSV + JSON export), and 7-rule Audit + REST API / custom JSON import. |

---

## Core Engine & Guarantees

1. **Deterministic & Reliable:** Pure TypeScript engine runs identically in the browser and via `POST /api/crisis-manager`.
2. **Completed Events Stay Locked:** Completed sessions, rooms, volunteers, and sunk costs are permanently frozen against all later updates.
3. **Priority-Weighted Repair Pipeline:**
   - Undisturbed events stay pinned to minimize churn.
   - Displaced events try: (1) same-slot affordable venue swap → (2) alternate feasible slot & venue → (3) bump-and-relocate lower-priority event → (4) priority-aware budget reallocation → (5) cancel only as a last resort with a concrete factual reason.
   - Budget cuts downgrade expensive rooms *before* cancelling any event, then restore cancelled events if space/budget frees up.
4. **100% Consistency by Construction:** Total spend, remaining funds, unassigned reserve volunteers, and the **Change Log** are all computed directly from the state diff between consecutive steps, then independently checked by `validateSchedule()`.

---

## Built-In Scenarios

1. **Tarang '26 — Full Festival (`tarang-26`):** Exact **5,000 attendees**, **50 volunteers**, **10 venues**, **30 events**, **₹5,00,000** starting budget across 6 sequential updates (Day 1 morning wraps & locks → keynote cancels → 2 venues close → sponsor withdraws ₹1.50L / -30% → 8 volunteers unavailable → workshop surges from 110 to 195 attendees).
2. **Official Demo Case (`demo-case`):** Budget drops 30% (`₹5,00,000 → ₹3,50,000`) and a 200-seat workshop (`DM-02`) loses Main Seminar Hall (`V1`, 240 seats). It moves cleanly to East Auditorium Annex (`V3`, 220 seats, ₹90,000 total) inside the revised budget.

---

## REST API (`GET` & `POST /api/crisis-manager`)

### Request
```json
{
  "scenarioId": "tarang-26"
}
```
Also supports passing a custom `scenario` object and ordered `updates[]` array.

### Supported `DisruptionUpdate` Types
`event_complete`, `speaker_cancel`, `venue_close`, `venue_reopen`, `sponsor_withdraw`, `budget_boost`, `volunteer_drop`, `attendance_surge`.

### Response
Returns `snapshots[]` (Step `0` Baseline + Steps `1..N`), each containing `assignments`, `metrics`, `changeLog`, `impactSummary`, and `validation` (7 checks), plus a rolled-up `summary`.

---

## Local Development & Verification

```bash
npm install
npm run test:solver   # Runs automated solver & constraint verification on both scenarios
npm run build         # Production Next.js build
npm run dev           # Local dev server
```

## Pre-Built Disclosures

All solver, validator, scenario data, API route, and UI code were created fresh for the Klymbb AI Hackathon (Dec 2026). Standard open-source packages used:
- `next`, `react`, `react-dom`
- `tailwindcss`, `@tailwindcss/postcss`
- `lucide-react` (icons)
- Google Fonts: `Plus Jakarta Sans` and `JetBrains Mono`
