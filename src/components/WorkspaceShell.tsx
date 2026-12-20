"use client";

import { useState, ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CalendarDays,
  Home,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useSimulation } from "./SimulationProvider";

interface WorkspaceShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  headerActions?: ReactNode;
}

const NAV_ITEMS = [
  { href: "/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/schedule", label: "Schedule & Events", icon: CalendarClock },
  { href: "/simulator", label: "Crisis Simulator", icon: SlidersHorizontal },
  { href: "/resources", label: "Venues, Team & Budget", icon: Building2 },
];

export function WorkspaceShell({
  title,
  subtitle,
  children,
  headerActions,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { scenario, scenarios, switchScenarioById, snapshot, activeStep, simulation } =
    useSimulation();

  const sidebarContent = (
    <div className="flex h-full flex-col bg-surface">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between border-b border-line px-5">
        <Link href="/" className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-white shadow-sm">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="text-[14px] font-bold tracking-tight text-ink">
              Tarang &apos;26
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.07em] text-brand">
              Crisis Manager
            </div>
          </div>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="rounded-md p-1 text-ink-muted hover:bg-subtle lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Nav links */}
      <nav className="flex-1 space-y-1 px-3 py-5">
        <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-soft">
          Workspace
        </div>
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                active
                  ? "bg-brand-tint text-brand font-semibold"
                  : "text-ink-muted hover:bg-subtle hover:text-ink"
              }`}
            >
              <Icon
                className={`h-[18px] w-[18px] ${
                  active ? "text-brand" : "text-ink-soft"
                }`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <div className="my-5 border-t border-line" />

        <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-soft">
          Active Scenario
        </div>
        <div className="space-y-1.5 px-1">
          {scenarios.map((s) => {
            const active = scenario.id === s.id;
            return (
              <button
                key={s.id}
                onClick={() => {
                  switchScenarioById(s.id);
                  setMobileOpen(false);
                }}
                className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                  active
                    ? "border-brand/30 bg-brand-tint/70 text-ink"
                    : "border-transparent bg-canvas text-ink-muted hover:border-line hover:text-ink"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">
                    {s.id === "tarang-26" ? "Full Festival (30)" : "Demo Case (200-seat)"}
                  </span>
                  {active && (
                    <span className="h-2 w-2 rounded-full bg-brand shrink-0" />
                  )}
                </div>
                <div className="mt-0.5 text-[11px] text-ink-soft leading-snug">
                  {s.id === "tarang-26"
                    ? "5,000 attendees · ₹5.00L"
                    : "Budget −30% · 120 vs 220"}
                </div>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Bottom footer card */}
      <div className="border-t border-line p-4 space-y-3">
        <div className="flex items-center gap-3 rounded-xl bg-canvas px-3 py-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
            OP
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-ink">
              Operations Desk
            </div>
            <div className="truncate text-[11px] text-ink-soft">
              Step {activeStep} of {simulation.snapshots.length - 1} ·{" "}
              {simulation.solveDurationMs} ms
            </div>
          </div>
        </div>
        <Link
          href="/"
          className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-ink-muted transition hover:bg-subtle hover:text-ink"
        >
          <Home className="h-3.5 w-3.5" />
          Back to Home
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas">
      {/* Desktop fixed left sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-line bg-surface lg:fixed lg:inset-y-0 lg:left-0 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink/30 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="h-full w-64 border-r border-line bg-surface shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-line bg-surface/95 px-5 py-3 backdrop-blur-sm sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-line p-2 text-ink-muted hover:bg-subtle lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight text-ink">
                {title}
              </h1>
              <p className="truncate text-xs text-ink-soft">{subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {headerActions}
            <Link
              href="/resources?tab=audit"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                snapshot.validation.feasible
                  ? "border-emerald/25 bg-emerald-tint text-emerald hover:bg-emerald/10"
                  : "border-brick/25 bg-brick-tint text-brick"
              }`}
            >
              {snapshot.validation.feasible ? (
                <ShieldCheck className="h-3.5 w-3.5" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5" />
              )}
              <span>
                {snapshot.validation.feasible
                  ? "All 7 Rules Passed"
                  : `${snapshot.validation.violations.length} Issue(s)`}
              </span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] flex-1 px-5 py-6 sm:px-8 sm:py-7">
          {children}
        </main>
      </div>
    </div>
  );
}
