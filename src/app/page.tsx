"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { TopNavbar } from "@/components/TopNavbar";
import { useSimulation } from "@/components/SimulationProvider";
import { formatINRCompact } from "@/lib/format";
import { runFullSimulation } from "@/lib/solver";
import { TARANG_FULL_SCENARIO } from "@/lib/scenarios";
import {
  ArrowRight,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  IndianRupee,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  Wallet,
} from "lucide-react";

export default function HomePage() {
  const router = useRouter();
  const { switchScenarioById } = useSimulation();

  // Always show the real full-festival outcome metrics on the public landing page
  const summaryResult = runFullSimulation(TARANG_FULL_SCENARIO);
  const finalSnap = summaryResult.snapshots[summaryResult.snapshots.length - 1];
  const m = finalSnap.metrics;

  const openDemoCase = () => {
    switchScenarioById("demo-case");
    router.push("/simulator");
  };

  const openFullDashboard = () => {
    switchScenarioById("tarang-26");
    router.push("/overview");
  };

  const statCards = [
    {
      label: "Events Saved (After 6 Updates)",
      value: `${m.activeCount} / ${m.totalEvents}`,
      icon: CalendarCheck2,
      iconBg: "bg-brand-tint text-brand",
    },
    {
      label: "Expected Crowd Served",
      value: m.attendeesServed.toLocaleString("en-IN"),
      icon: Users,
      iconBg: "bg-forest-tint text-forest",
    },
    {
      label: "Budget Used (₹3.50L Cap)",
      value: formatINRCompact(m.totalSpend),
      icon: IndianRupee,
      iconBg: "bg-emerald-tint text-emerald",
    },
    {
      label: "Campus Venues Modeled",
      value: `${TARANG_FULL_SCENARIO.venues.length}`,
      icon: Building2,
      iconBg: "bg-amber-tint text-amber",
    },
    {
      label: "Rule Violations Found",
      value: `${finalSnap.validation.violations.length}`,
      icon: ShieldCheck,
      iconBg: "bg-emerald-tint text-emerald",
    },
  ];

  const features = [
    {
      title: "Feasible Starting Plan",
      desc: "Builds a conflict-free baseline for 30 events across 10 venues, 50 shifted volunteers, and 5,000 attendees inside ₹5.00L.",
      icon: CalendarCheck2,
    },
    {
      title: "Ordered Crisis Handling",
      desc: "Applies updates one by one — locking completed events forever while moving, swapping, or downgrading only upcoming ones.",
      icon: SlidersHorizontal,
    },
    {
      title: "Smart Budget Protection",
      desc: "When funding drops, cheaper adequate rooms are picked first so fewer events get cancelled and every rupee stays traceable.",
      icon: Wallet,
    },
    {
      title: "Independent 7-Rule Audit",
      desc: "Every step is re-checked for capacity, indoor rules, closed rooms, double-bookings, volunteer minimums, and exact ledger math.",
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <TopNavbar />

      {/* Crisp Deep-Navy Hero */}
      <section className="hero-surface text-white">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white/95 backdrop-blur-sm">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
              Tarang &apos;26 · Deterministic Festival Operations Planner
            </div>
            <h1 className="mt-6 text-4xl font-extrabold tracking-tight leading-[1.12] sm:text-5xl">
              Two venues close. How much of the festival can you save?
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/80 sm:text-lg">
              A clear, rule-based control desk for college festival organizers.
              Track schedules, rebalance rooms and volunteers, cut costs safely,
              and verify every single decision in milliseconds.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                onClick={openFullDashboard}
                className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-navy shadow-sm transition hover:bg-slate-100"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={openDemoCase}
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                Try 200-Seat Demo Case
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5 Clean Airy Stat Cards */}
      <section className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="-mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="card-soft flex flex-col items-center rounded-2xl px-4 py-6 text-center transition hover:shadow-md"
              >
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.iconBg}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="mt-4 text-2xl font-extrabold tracking-tight text-ink tabular-nums">
                  {card.value}
                </div>
                <div className="mt-1 text-xs font-medium text-ink-soft leading-snug">
                  {card.label}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Workflow Explanation + 2x2 Feature Cards */}
      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="text-3xl font-extrabold tracking-tight leading-tight text-ink">
              Plan → Disrupt → Repair → Verify → Explain
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-ink-muted sm:text-[15px]">
              When a speaker cancels, two venues go offline, or a sponsor pulls
              30% of the budget, organizers don&apos;t need guesswork. Tarang &apos;26
              re-plans upcoming sessions using exact constraints while keeping
              already completed events locked.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-[15px]">
              Every move, venue swap, cost saving, and cancellation is explained
              in plain English — computed directly from schedule diffs so the
              numbers, rooms, and change log always match.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/overview"
                className="inline-flex items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-brand hover:text-brand"
              >
                Explore Overview
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/resources?tab=audit"
                className="px-3 py-2 text-sm font-medium text-ink-muted transition hover:text-ink"
              >
                View Rules &amp; API
              </Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="card-soft rounded-2xl p-6 transition hover:shadow-md"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-tint text-brand">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-[15px] font-bold text-ink">
                    {f.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    {f.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Official Demo Case Spotlight */}
      <section className="mx-auto max-w-7xl px-5 pb-16 sm:px-8">
        <div className="card-soft flex flex-col items-start justify-between gap-6 rounded-2xl p-7 sm:flex-row sm:items-center sm:p-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-tint px-3 py-1 text-xs font-semibold text-emerald">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Built-in Hackathon Demo Case
            </div>
            <h3 className="mt-3 text-xl font-bold tracking-tight text-ink">
              Budget drops 30% to ₹3.50L &amp; a 200-seat workshop loses its room
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              Between a 120-seat room (too small) and a 220-seat annex
              (affordable, open, and staffed), the solver automatically moves
              the workshop to the 220-seat venue and explains why.
            </p>
          </div>
          <button
            onClick={openDemoCase}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-hover"
          >
            Run Demo Case
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-ink-soft sm:px-8">
          <span>
            Tarang &apos;26 Festival Crisis Manager · Klymbb AI Hackathon (Problem 3)
          </span>
          <span className="font-mono">
            Solved deterministically in {summaryResult.solveDurationMs} ms · Zero external APIs
          </span>
        </div>
      </footer>
    </div>
  );
}
