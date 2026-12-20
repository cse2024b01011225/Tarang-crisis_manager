"use client";

import Link from "next/link";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import { useSimulation } from "@/components/SimulationProvider";
import { ChangeActionBadge } from "@/components/StatusBadge";
import {
  formatDeltaINR,
  formatINR,
  formatINRCompact,
} from "@/lib/format";
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  IndianRupee,
  RotateCcw,
  SlidersHorizontal,
  Users,
} from "lucide-react";

export default function OverviewPage() {
  const {
    scenario,
    simulation,
    activeStep,
    setActiveStep,
    snapshot,
    baselineSnapshot,
    prevSnapshot,
    hasCustomChanges,
    resetScenario,
  } = useSimulation();

  const m = snapshot.metrics;
  const base = baselineSnapshot.metrics;

  const statCards = [
    {
      label: "Events Running",
      value: `${m.activeCount} / ${m.totalEvents}`,
      sub: `${m.completedCount} locked · ${m.cancelledCount} cancelled`,
      icon: CalendarCheck2,
      iconBg: "bg-brand-tint text-brand",
    },
    {
      label: "Budget Remaining",
      value: formatINRCompact(m.remainingFunds),
      sub: `${formatINR(m.totalSpend)} spent of ${formatINR(snapshot.availableBudget)}`,
      icon: IndianRupee,
      iconBg: "bg-emerald-tint text-emerald",
    },
    {
      label: "Attendees Served",
      value: m.attendeesServed.toLocaleString("en-IN"),
      sub: `${m.attendanceServedPct}% of ${m.totalExpectedAttendees.toLocaleString("en-IN")} expected`,
      icon: Users,
      iconBg: "bg-forest-tint text-forest",
    },
    {
      label: "Venues Closed",
      value: `${snapshot.closedVenueIds.length} / ${scenario.venues.length}`,
      sub: `${m.peakUnassignedVolunteers} peak reserve volunteers free`,
      icon: AlertTriangle,
      iconBg:
        snapshot.closedVenueIds.length > 0
          ? "bg-brick-tint text-brick"
          : "bg-amber-tint text-amber",
    },
  ];

  const comparisonRows = [
    {
      label: "Events running",
      baseVal: `${base.activeCount}/${base.totalEvents}`,
      currVal: `${m.activeCount}/${m.totalEvents}`,
      basePct: (base.activeCount / base.totalEvents) * 100,
      currPct: (m.activeCount / m.totalEvents) * 100,
      color: "bg-brand",
    },
    {
      label: "Expected crowd served",
      baseVal: base.attendeesServed.toLocaleString("en-IN"),
      currVal: m.attendeesServed.toLocaleString("en-IN"),
      basePct: (base.attendeesServed / Math.max(1, base.totalExpectedAttendees)) * 100,
      currPct: (m.attendeesServed / Math.max(1, m.totalExpectedAttendees)) * 100,
      color: "bg-emerald",
    },
    {
      label: "Budget used vs available cap",
      baseVal: `${formatINRCompact(base.totalSpend)} / ${formatINRCompact(baselineSnapshot.availableBudget)}`,
      currVal: `${formatINRCompact(m.totalSpend)} / ${formatINRCompact(snapshot.availableBudget)}`,
      basePct: base.budgetUtilizationPct,
      currPct: m.budgetUtilizationPct,
      color: m.budgetUtilizationPct > 96 ? "bg-amber" : "bg-forest",
    },
    {
      label: "Available volunteers",
      baseVal: `${base.availableVolunteersCount}/${base.totalVolunteers}`,
      currVal: `${m.availableVolunteersCount}/${m.totalVolunteers}`,
      basePct: (base.availableVolunteersCount / Math.max(1, base.totalVolunteers)) * 100,
      currPct: (m.availableVolunteersCount / Math.max(1, m.totalVolunteers)) * 100,
      color: "bg-navy-mid",
    },
  ];

  const topChanges = snapshot.changeLog.slice(0, 4);

  return (
    <WorkspaceShell
      title="Overview"
      subtitle={`${scenario.name} · ${scenario.tagline}`}
      headerActions={
        <>
          {hasCustomChanges && (
            <button
              onClick={resetScenario}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
          <Link
            href="/simulator"
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-hover"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Simulate Update
          </Link>
        </>
      }
    >
      <div className="space-y-6">
        {/* 4 Spacious KPI Cards */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="card-soft flex items-start gap-4 rounded-2xl p-5"
              >
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.iconBg}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-2xl font-extrabold tracking-tight text-ink tabular-nums">
                    {card.value}
                  </div>
                  <div className="text-xs font-semibold text-ink-muted">
                    {card.label}
                  </div>
                  <div className="mt-1 text-[11px] text-ink-soft">
                    {card.sub}
                  </div>
                </div>
              </div>
            );
          })}
        </section>

        {/* Simple Step-by-Step Crisis Story Card */}
        <section className="card-soft rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-ink">
                Crisis Timeline — Step {activeStep} of{" "}
                {simulation.snapshots.length - 1}
              </h2>
              <p className="mt-0.5 text-xs text-ink-soft">
                Click any update below to see how the festival plan adapts at that moment.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setActiveStep(activeStep - 1)}
                disabled={activeStep === 0}
                className="rounded-lg border border-line bg-surface p-2 text-ink-muted hover:bg-subtle disabled:opacity-40"
                aria-label="Previous step"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => setActiveStep(activeStep + 1)}
                disabled={activeStep === simulation.snapshots.length - 1}
                className="rounded-lg border border-line bg-surface p-2 text-ink-muted hover:bg-subtle disabled:opacity-40"
                aria-label="Next step"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
            {simulation.snapshots.map((snap, idx) => {
              const selected = idx === activeStep;
              return (
                <button
                  key={`${idx}-${snap.label}`}
                  onClick={() => setActiveStep(idx)}
                  className={`flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                    selected
                      ? "border-brand bg-brand text-white shadow-sm"
                      : "border-line bg-canvas text-ink-muted hover:border-line-strong hover:text-ink"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                      selected
                        ? "bg-white/20 text-white"
                        : "bg-surface text-ink-soft"
                    }`}
                  >
                    {idx}
                  </span>
                  <span className="max-w-[150px] truncate">
                    {idx === 0 ? "Baseline Plan" : snap.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Plain-English briefing */}
          <div className="mt-4 flex flex-col justify-between gap-4 rounded-xl border border-brand/15 bg-brand-tint/60 p-4 sm:flex-row sm:items-center">
            <div>
              <div className="text-xs font-bold text-navy">
                {snapshot.label}
              </div>
              <p className="mt-1 text-sm text-navy-mid/90 leading-relaxed">
                {snapshot.update
                  ? snapshot.update.description
                  : scenario.description}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <span className="rounded-lg bg-surface px-3 py-1.5 text-xs font-semibold text-ink shadow-sm ring-1 ring-line">
                {snapshot.impactSummary.headline}
              </span>
              {prevSnapshot && snapshot.impactSummary.spendDelta !== 0 && (
                <span className="rounded-lg bg-surface px-2.5 py-1.5 font-mono text-xs font-semibold text-emerald ring-1 ring-emerald/20 tabular-nums">
                  {formatDeltaINR(snapshot.impactSummary.spendDelta)}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Clean 2-Column Comparison + Highlights */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Before vs After */}
          <section className="card-soft rounded-2xl p-6 lg:col-span-7">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-ink">
                  Baseline vs Current Plan
                </h2>
                <p className="mt-0.5 text-xs text-ink-soft">
                  Compare Step 0 (original plan) with Step {activeStep} ({snapshot.label}).
                </p>
              </div>
              <div className="hidden items-center gap-4 text-[11px] font-medium text-ink-soft sm:flex">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                  Baseline
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-brand" />
                  Current
                </span>
              </div>
            </div>

            <div className="mt-6 space-y-5">
              {comparisonRows.map((row) => (
                <div key={row.label} className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-ink">{row.label}</span>
                    <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                      <span className="text-ink-soft">{row.baseVal}</span>
                      <span className="mx-1.5">→</span>
                      <span className="font-semibold text-ink">{row.currVal}</span>
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
                      <div
                        className="h-full rounded-full bg-slate-300 transition-all duration-300"
                        style={{ width: `${Math.min(100, row.basePct)}%` }}
                      />
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-subtle">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${row.color}`}
                        style={{ width: `${Math.min(100, row.currPct)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Right: Key Changes & Quick Navigation */}
          <section className="card-soft flex flex-col justify-between rounded-2xl p-6 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-ink">
                  Changes in Step {activeStep}
                </h2>
                <span className="rounded-full bg-subtle px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink-muted">
                  {snapshot.changeLog.length} total
                </span>
              </div>
              <p className="mt-0.5 text-xs text-ink-soft">
                Most impactful updates recorded automatically from the schedule diff.
              </p>

              <div className="mt-4 space-y-2.5">
                {topChanges.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-line bg-canvas px-4 py-8 text-center text-xs text-ink-soft">
                    No events needed to change in this step.
                  </div>
                ) : (
                  topChanges.map((entry) => (
                    <div
                      key={`${entry.eventId}-${entry.action}`}
                      className="rounded-xl border border-line bg-canvas p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-ink-soft">
                            {entry.eventId}
                          </span>
                          <ChangeActionBadge action={entry.action} />
                        </div>
                        {entry.costDelta !== 0 && (
                          <span className="font-mono text-[11px] font-semibold text-ink-muted tabular-nums">
                            {formatDeltaINR(entry.costDelta)}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 text-xs font-bold text-ink">
                        {entry.eventTitle}
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-ink-muted">
                        {entry.reason}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              <Link
                href="/schedule"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-hover"
              >
                Open Schedule
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/resources?tab=budget"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-line-strong bg-surface px-4 py-2.5 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand"
              >
                Budget &amp; Log
              </Link>
            </div>
          </section>
        </div>
      </div>
    </WorkspaceShell>
  );
}
