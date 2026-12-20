"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import { useSimulation } from "@/components/SimulationProvider";
import { ChangeActionBadge } from "@/components/StatusBadge";
import { CrisisScenario, DisruptionUpdate } from "@/lib/types";
import {
  formatDeltaINR,
  formatINR,
  formatINRCompact,
} from "@/lib/format";
import {
  Building2,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FileSpreadsheet,
  Search,
  ShieldCheck,
  Upload,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";

type ResourceTab = "venues" | "volunteers" | "budget" | "audit";

function ResourcesContent() {
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get("tab") as ResourceTab | null;

  const {
    scenario,
    simulation,
    activeStep,
    snapshot,
    injectUpdate,
    switchScenarioById,
    importScenario,
  } = useSimulation();

  const [tab, setTab] = useState<ResourceTab>(
    initialTabParam &&
      ["venues", "volunteers", "budget", "audit"].includes(initialTabParam)
      ? initialTabParam
      : "venues"
  );
  const [volQuery, setVolQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [demoFeedback, setDemoFeedback] = useState(false);

  useEffect(() => {
    if (
      initialTabParam &&
      ["venues", "volunteers", "budget", "audit"].includes(initialTabParam)
    ) {
      setTab(initialTabParam);
    }
  }, [initialTabParam]);

  const closedSet = useMemo(
    () => new Set(snapshot.closedVenueIds),
    [snapshot.closedVenueIds]
  );
  const unavailableSet = useMemo(
    () => new Set(snapshot.unavailableVolunteerIds),
    [snapshot.unavailableVolunteerIds]
  );

  const venueBookings = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of Object.values(snapshot.assignments)) {
      if (a.status === "cancelled" || !a.venueId) continue;
      counts.set(a.venueId, (counts.get(a.venueId) ?? 0) + 1);
    }
    return counts;
  }, [snapshot.assignments]);

  // Volunteer assignment counts in current snapshot
  const volStats = useMemo(() => {
    const assignedSlots = new Map<string, string[]>();
    for (const a of Object.values(snapshot.assignments)) {
      if (a.status === "cancelled" || !a.slotId) continue;
      for (const id of a.volunteerIds) {
        const list = assignedSlots.get(id) ?? [];
        list.push(a.slotId);
        assignedSlots.set(id, list);
      }
    }
    return assignedSlots;
  }, [snapshot.assignments]);

  const filteredVols = useMemo(() => {
    const q = volQuery.trim().toLowerCase();
    return scenario.volunteers.filter((v) => {
      if (!q) return true;
      return (
        v.id.toLowerCase().includes(q) ||
        v.name.toLowerCase().includes(q) ||
        v.role.toLowerCase().includes(q)
      );
    });
  }, [scenario.volunteers, volQuery]);

  // Category spend breakdown
  const categorySpend = useMemo(() => {
    const totals = new Map<string, number>();
    for (const ev of scenario.events) {
      const a = snapshot.assignments[ev.id];
      if (!a || a.status === "cancelled") continue;
      totals.set(ev.category, (totals.get(ev.category) ?? 0) + a.totalCost);
    }
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
  }, [scenario.events, snapshot.assignments]);

  const handleDownloadJson = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            scenarioId: scenario.id,
            festivalName: scenario.festivalName,
            initialBudget: scenario.initialBudget,
            snapshots: simulation.snapshots,
          },
          null,
          2
        ),
      ],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${scenario.id}-crisis-plan.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCsv = () => {
    const header = [
      "Event ID",
      "Title",
      "Priority",
      "Status",
      "Slot",
      "Venue",
      "Attendance",
      "Staff",
      "Venue Cost (INR)",
      "Operating Cost (INR)",
      "Total Cost (INR)",
      "Reason",
    ];
    const rows = scenario.events.map((ev) => {
      const a = snapshot.assignments[ev.id];
      const att = snapshot.eventAttendance[ev.id] ?? ev.expectedAttendance;
      return [
        ev.id,
        `"${ev.title.replace(/"/g, '""')}"`,
        ev.priority,
        a.status,
        a.slotId ?? "",
        a.venueId ?? "",
        att,
        a.volunteerIds.length,
        a.venueCost,
        a.operatingCost,
        a.totalCost,
        `"${(a.changeReason ?? "").replace(/"/g, '""')}"`,
      ].join(",");
    });
    const csv = [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${scenario.id}-step-${activeStep}-schedule.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyCurl = async () => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "http://localhost:3001";
    const snippet = `curl -X POST ${origin}/api/crisis-manager -H "Content-Type: application/json" -d '{"scenarioId":"${scenario.id}"}'`;
    await navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleImport = () => {
    setImportError(null);
    try {
      const parsed = JSON.parse(importText);
      const cand = parsed.scenario ?? parsed;
      if (
        !cand ||
        typeof cand.id !== "string" ||
        typeof cand.initialBudget !== "number" ||
        !Array.isArray(cand.slots) ||
        !Array.isArray(cand.venues) ||
        !Array.isArray(cand.volunteers) ||
        !Array.isArray(cand.events)
      ) {
        setImportError(
          "Please paste a valid CrisisScenario JSON (id, festivalName, initialBudget, slots[], venues[], volunteers[], events[])."
        );
        return;
      }
      importScenario(
        cand as CrisisScenario,
        Array.isArray(parsed.updates) ? (parsed.updates as DisruptionUpdate[]) : undefined
      );
      setImportText("");
      setImportSuccess(`Loaded "${cand.festivalName ?? cand.id}" across all pages.`);
    } catch (err) {
      setImportSuccess(null);
      setImportError(err instanceof Error ? err.message : "Invalid JSON.");
    }
  };

  const m = snapshot.metrics;
  const budgetCut = scenario.initialBudget - snapshot.availableBudget;
  const venueById = new Map(scenario.venues.map((v) => [v.id, v]));
  const slotById = new Map(scenario.slots.map((s) => [s.id, s]));

  const tabs: { id: ResourceTab; label: string; icon: React.ReactNode }[] = [
    {
      id: "venues",
      label: `Venues (${scenario.venues.length})`,
      icon: <Building2 className="h-4 w-4" />,
    },
    {
      id: "volunteers",
      label: `Volunteers (${scenario.volunteers.length})`,
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: "budget",
      label: "Budget & Change Log",
      icon: <Wallet className="h-4 w-4" />,
    },
    {
      id: "audit",
      label: "Rules Audit & API",
      icon: <Code2 className="h-4 w-4" />,
    },
  ];

  return (
    <WorkspaceShell
      title="Venues, Team & Budget"
      subtitle={`Managing Step ${activeStep}: ${snapshot.label}`}
      headerActions={
        <div className="flex gap-2">
          <button
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:border-brand hover:text-brand"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover"
          >
            <Download className="h-3.5 w-3.5" />
            JSON
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Clean Pill Tabs */}
        <div className="card-soft flex flex-wrap gap-1.5 rounded-2xl p-2">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                  active
                    ? "bg-brand text-white shadow-sm"
                    : "text-ink-muted hover:bg-subtle hover:text-ink"
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: VENUES */}
        {tab === "venues" && (
          <div className="grid gap-4 sm:grid-cols-2">
            {scenario.venues.map((v) => {
              const isClosed = closedSet.has(v.id);
              const booked = venueBookings.get(v.id) ?? 0;
              const bookedPct = Math.round(
                (booked / Math.max(1, scenario.slots.length)) * 100
              );
              return (
                <div
                  key={v.id}
                  className={`card-soft rounded-2xl p-5 transition ${
                    isClosed ? "border-brick/30 bg-brick-tint/30" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-ink-soft">
                          {v.id}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            isClosed
                              ? "bg-brick text-white"
                              : "bg-emerald-tint text-emerald"
                          }`}
                        >
                          {isClosed ? "Closed" : "Open"}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-base font-bold text-ink">
                        {v.name}
                      </h3>
                      <p className="text-xs text-ink-soft">
                        {v.building} · {v.indoor ? "Indoor" : "Outdoor"} · {v.type}
                      </p>
                    </div>

                    <button
                      onClick={() =>
                        injectUpdate(
                          isClosed
                            ? {
                                type: "venue_reopen",
                                title: `Reopen ${v.name}`,
                                description: `${v.name} restored to service.`,
                                venueIds: [v.id],
                                reason: "cleared by operations desk",
                              }
                            : {
                                type: "venue_close",
                                title: `Close ${v.name}`,
                                description: `${v.name} taken offline.`,
                                venueIds: [v.id],
                                reason: "closed by operations desk",
                              }
                        )
                      }
                      className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        isClosed
                          ? "border-emerald/30 bg-surface text-emerald hover:bg-emerald-tint"
                          : "border-line-strong bg-surface text-brick hover:border-brick/40 hover:bg-brick-tint"
                      }`}
                    >
                      {isClosed ? "Reopen" : "Close Venue"}
                    </button>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-canvas p-3 text-center">
                    <div>
                      <div className="text-sm font-bold text-ink tabular-nums">
                        {v.capacity}
                      </div>
                      <div className="text-[10px] text-ink-soft">Seats</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-ink tabular-nums">
                        {formatINRCompact(v.rentalCost)}
                      </div>
                      <div className="text-[10px] text-ink-soft">Per slot</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-ink tabular-nums">
                        {booked}/{scenario.slots.length}
                      </div>
                      <div className="text-[10px] text-ink-soft">Booked</div>
                    </div>
                  </div>

                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                    <div
                      className={`h-full rounded-full ${
                        isClosed ? "bg-brick" : "bg-brand"
                      }`}
                      style={{ width: `${bookedPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 2: VOLUNTEERS */}
        {tab === "volunteers" && (
          <div className="space-y-6">
            <section className="card-soft rounded-2xl p-6">
              <h2 className="text-base font-bold text-ink">
                Shift Coverage Across Slots
              </h2>
              <p className="mt-0.5 text-xs text-ink-soft">
                Shows assigned staff vs free reserve volunteers ({m.availableVolunteersCount} of {m.totalVolunteers} active).
              </p>
              <div className="mt-5 space-y-4">
                {scenario.slots.map((slot) => {
                  const staffed = m.staffedVolunteersBySlot[slot.id] ?? 0;
                  const reserve = m.unassignedVolunteersBySlot[slot.id] ?? 0;
                  const total = Math.max(1, staffed + reserve);
                  return (
                    <div key={slot.id} className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-ink">
                          {slot.label}{" "}
                          <span className="font-mono text-[10px] font-normal text-ink-soft">
                            ({slot.timeRange})
                          </span>
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                          <span className="font-bold text-brand">{staffed}</span>{" "}
                          assigned ·{" "}
                          <span className="font-bold text-emerald">{reserve}</span>{" "}
                          unassigned reserve
                        </span>
                      </div>
                      <div className="flex h-3 w-full overflow-hidden rounded-full bg-subtle">
                        <div
                          className="h-full bg-brand transition-all duration-300"
                          style={{ width: `${(staffed / total) * 100}%` }}
                        />
                        <div
                          className="h-full bg-emerald/40 transition-all duration-300"
                          style={{ width: `${(reserve / total) * 100}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="card-soft overflow-hidden rounded-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
                <div>
                  <h2 className="text-base font-bold text-ink">
                    Volunteer Roster
                  </h2>
                  <p className="text-xs text-ink-soft">
                    No volunteer is ever double-booked in the same time slot.
                  </p>
                </div>
                <div className="relative min-w-[200px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-soft" />
                  <input
                    type="text"
                    value={volQuery}
                    onChange={(e) => setVolQuery(e.target.value)}
                    placeholder="Search name, ID, role..."
                    className="w-full rounded-lg border border-line-strong bg-surface py-1.5 pl-8 pr-3 text-xs text-ink focus:border-brand focus:outline-none"
                  />
                </div>
              </div>
              <div className="max-h-[420px] overflow-auto">
                <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-canvas">
                    <tr className="border-b border-line text-[11px] font-bold uppercase tracking-wide text-ink-muted">
                      <th className="px-5 py-3">Volunteer</th>
                      <th className="px-3 py-3">Role</th>
                      <th className="px-3 py-3">Available Shifts</th>
                      <th className="px-3 py-3">Assigned Slots</th>
                      <th className="px-5 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredVols.map((v) => {
                      const unavail = unavailableSet.has(v.id);
                      const slotsAssigned = volStats.get(v.id) ?? [];
                      return (
                        <tr
                          key={v.id}
                          className="border-b border-line last:border-b-0"
                        >
                          <td className="px-5 py-2.5">
                            <span className="font-mono text-[11px] text-ink-soft mr-2">
                              {v.id}
                            </span>
                            <span className="font-semibold text-ink">
                              {v.name}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="rounded bg-subtle px-2 py-0.5 text-[10px] font-semibold uppercase text-ink-muted">
                              {v.role}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] text-ink-muted">
                            {v.availableSlots.join(", ")}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] text-ink">
                            {slotsAssigned.length > 0
                              ? slotsAssigned.join(", ")
                              : "—"}
                          </td>
                          <td className="px-5 py-2.5 text-right">
                            {unavail ? (
                              <span className="rounded-full bg-brick-tint px-2.5 py-0.5 text-[10px] font-semibold text-brick">
                                Unavailable
                              </span>
                            ) : slotsAssigned.length > 0 ? (
                              <span className="rounded-full bg-brand-tint px-2.5 py-0.5 text-[10px] font-semibold text-brand">
                                Assigned
                              </span>
                            ) : (
                              <span className="rounded-full bg-emerald-tint px-2.5 py-0.5 text-[10px] font-semibold text-emerald">
                                Reserve Free
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: BUDGET & CHANGE LOG */}
        {tab === "budget" && (
          <div className="space-y-6">
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="card-soft rounded-2xl p-5">
                <div className="text-xs font-medium text-ink-soft">
                  Starting Budget
                </div>
                <div className="mt-1.5 text-2xl font-extrabold text-ink tabular-nums">
                  {formatINR(scenario.initialBudget)}
                </div>
              </div>
              <div className="card-soft rounded-2xl p-5">
                <div className="text-xs font-medium text-ink-soft">
                  {budgetCut >= 0 ? "Sponsor / Budget Cut" : "Funding Added"}
                </div>
                <div
                  className={`mt-1.5 text-2xl font-extrabold tabular-nums ${
                    budgetCut > 0 ? "text-brick" : "text-emerald"
                  }`}
                >
                  {budgetCut === 0
                    ? "₹0"
                    : budgetCut > 0
                      ? `−${formatINR(budgetCut)}`
                      : `+${formatINR(Math.abs(budgetCut))}`}
                </div>
              </div>
              <div className="card-soft rounded-2xl p-5">
                <div className="text-xs font-medium text-ink-soft">
                  Total Spend ({m.budgetUtilizationPct}%)
                </div>
                <div className="mt-1.5 text-2xl font-extrabold text-brand tabular-nums">
                  {formatINR(m.totalSpend)}
                </div>
                <div className="mt-0.5 text-[11px] text-ink-soft">
                  {formatINR(m.completedSpend)} locked · {formatINR(m.upcomingSpend)} upcoming
                </div>
              </div>
              <div className="card-soft rounded-2xl p-5">
                <div className="text-xs font-medium text-ink-soft">
                  Remaining Funds
                </div>
                <div className="mt-1.5 text-2xl font-extrabold text-emerald tabular-nums">
                  {formatINR(m.remainingFunds)}
                </div>
              </div>
            </section>

            {/* Visual Budget Allocation Waterfall */}
            <section className="card-soft rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-ink">
                    Budget Allocation Flow
                  </h2>
                  <p className="text-xs text-ink-soft">
                    Every rupee accounted for from starting pool ({formatINR(scenario.initialBudget)}) to live remaining funds.
                  </p>
                </div>
                <span className="font-mono text-xs font-bold text-ink tabular-nums">
                  {formatINR(m.totalSpend)} / {formatINR(snapshot.availableBudget)} cap
                </span>
              </div>
              {(() => {
                const scale = Math.max(
                  scenario.initialBudget,
                  snapshot.availableBudget,
                  m.totalSpend,
                  1
                );
                const lockedPct = (m.completedSpend / scale) * 100;
                const upcomingPct = (m.upcomingSpend / scale) * 100;
                const remainPct = (Math.max(0, m.remainingFunds) / scale) * 100;
                const cutPct = (Math.max(0, budgetCut) / scale) * 100;
                return (
                  <div className="mt-4 space-y-3">
                    <div className="flex h-6 w-full overflow-hidden rounded-xl bg-subtle ring-1 ring-line">
                      {lockedPct > 0 && (
                        <div
                          className="h-full bg-slate-lock transition-all duration-300"
                          style={{ width: `${lockedPct}%` }}
                          title={`Completed locked spend: ${formatINR(m.completedSpend)}`}
                        />
                      )}
                      {upcomingPct > 0 && (
                        <div
                          className="h-full bg-brand transition-all duration-300"
                          style={{ width: `${upcomingPct}%` }}
                          title={`Upcoming active spend: ${formatINR(m.upcomingSpend)}`}
                        />
                      )}
                      {remainPct > 0 && (
                        <div
                          className="h-full bg-emerald/75 transition-all duration-300"
                          style={{ width: `${remainPct}%` }}
                          title={`Remaining funds: ${formatINR(m.remainingFunds)}`}
                        />
                      )}
                      {cutPct > 0 && (
                        <div
                          className="h-full bg-brick/25 transition-all duration-300"
                          style={{ width: `${cutPct}%` }}
                          title={`Removed by budget cut: ${formatINR(budgetCut)}`}
                        />
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-slate-lock" />
                        Locked: <strong className="font-mono text-ink tabular-nums">{formatINR(m.completedSpend)}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-brand" />
                        Upcoming: <strong className="font-mono text-ink tabular-nums">{formatINR(m.upcomingSpend)}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-emerald/75" />
                        Remaining: <strong className="font-mono text-ink tabular-nums">{formatINR(m.remainingFunds)}</strong>
                      </span>
                      {budgetCut > 0 && (
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-sm bg-brick/35" />
                          Budget Cut: <strong className="font-mono text-brick tabular-nums">{formatINR(budgetCut)}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })()}
            </section>

            {/* Category spend breakdown */}
            <section className="card-soft rounded-2xl p-6">
              <h2 className="text-base font-bold text-ink">
                Spending by Event Category
              </h2>
              <div className="mt-4 space-y-3">
                {categorySpend.map(([cat, amount]) => {
                  const pct =
                    m.totalSpend > 0 ? (amount / m.totalSpend) * 100 : 0;
                  return (
                    <div key={cat} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-ink">{cat}</span>
                        <span className="font-mono text-ink-muted tabular-nums">
                          {formatINR(amount)} ({Math.round(pct)}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-subtle">
                        <div
                          className="h-full rounded-full bg-brand"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Complete Change Log Table */}
            <section className="card-soft overflow-hidden rounded-2xl">
              <div className="border-b border-line px-6 py-4">
                <h2 className="text-base font-bold text-ink">
                  Complete Change Log — Step {activeStep} ({snapshot.label})
                </h2>
                <p className="text-xs text-ink-soft">
                  Generated strictly by comparing Step {Math.max(0, activeStep - 1)} against Step {activeStep}.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-line bg-canvas text-[11px] font-bold uppercase tracking-wide text-ink-muted">
                      <th className="px-5 py-3">Event</th>
                      <th className="px-3 py-3">Action</th>
                      <th className="px-3 py-3">Transition</th>
                      <th className="px-3 py-3 text-right">Cost Delta</th>
                      <th className="px-5 py-3">Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {snapshot.changeLog.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-5 py-8 text-center text-ink-soft"
                        >
                          No changes recorded in this step.
                        </td>
                      </tr>
                    ) : (
                      snapshot.changeLog.map((c) => (
                        <tr
                          key={`${c.eventId}-${c.action}`}
                          className="border-b border-line last:border-b-0"
                        >
                          <td className="px-5 py-3">
                            <div className="font-mono text-[10px] font-bold text-ink-soft">
                              {c.eventId}
                            </div>
                            <div className="font-semibold text-ink">
                              {c.eventTitle}
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <ChangeActionBadge action={c.action} />
                          </td>
                          <td className="px-3 py-3 text-[11px] text-ink-muted">
                            {c.from ? (
                              <span>
                                {c.from.slotId
                                  ? `${slotById.get(c.from.slotId)?.shortLabel} · ${venueById.get(c.from.venueId ?? "")?.name ?? "—"}`
                                  : "—"}{" "}
                                →{" "}
                                <span className="font-semibold text-ink">
                                  {c.to.slotId
                                    ? `${slotById.get(c.to.slotId)?.shortLabel} · ${venueById.get(c.to.venueId ?? "")?.name ?? "—"}`
                                    : "Cancelled"}
                                </span>
                              </span>
                            ) : (
                              <span className="font-semibold text-ink">
                                {c.to.slotId
                                  ? `${slotById.get(c.to.slotId)?.shortLabel} · ${venueById.get(c.to.venueId ?? "")?.name ?? "—"}`
                                  : "Cancelled"}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums">
                            {c.costDelta === 0 ? (
                              <span className="text-ink-soft">₹0</span>
                            ) : (
                              <span
                                className={
                                  c.costDelta < 0
                                    ? "text-emerald"
                                    : "text-ink-muted"
                                }
                              >
                                {formatDeltaINR(c.costDelta)}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3 text-[11px] leading-relaxed text-ink-muted">
                            {c.reason}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* TAB 4: RULES AUDIT & API */}
        {tab === "audit" && (
          <div className="space-y-6">
            <section className="card-soft rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-ink">
                    Independent 7-Rule Feasibility Audit
                  </h2>
                  <p className="text-xs text-ink-soft">
                    Every schedule snapshot is re-verified from scratch to catch any illegal assignment.
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    snapshot.validation.feasible
                      ? "bg-emerald-tint text-emerald"
                      : "bg-brick-tint text-brick"
                  }`}
                >
                  <ShieldCheck className="h-4 w-4" />
                  {snapshot.validation.checks.filter((c) => c.passed).length} /{" "}
                  {snapshot.validation.checks.length} Passed
                </span>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {snapshot.validation.checks.map((c) => (
                  <div
                    key={c.label}
                    className={`flex items-start gap-3 rounded-xl border p-4 ${
                      c.passed
                        ? "border-emerald/20 bg-emerald-tint/40"
                        : "border-brick/25 bg-brick-tint/60"
                    }`}
                  >
                    {c.passed ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald" />
                    ) : (
                      <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-brick" />
                    )}
                    <div>
                      <div className="text-xs font-bold text-ink">{c.label}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-ink-muted">
                        {c.detail}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Demo case switcher + live result proof */}
            <section className="card-soft rounded-2xl p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-ink">
                      Official Hackathon Demo Case (200-Seat Workshop)
                    </h3>
                    {scenario.id === "demo-case" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-tint px-2.5 py-0.5 text-[11px] font-semibold text-emerald">
                        <Check className="h-3 w-3" />
                        Active
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    Budget drops 30% to ₹3.50L; Main Seminar Hall closes. Workshop moves to the 220-seat annex while rejecting the 120-seat room.
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {scenario.id === "demo-case" ? (
                    <>
                      <Link
                        href="/simulator"
                        className="rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
                      >
                        View on Simulator →
                      </Link>
                      <button
                        onClick={() => switchScenarioById("tarang-26")}
                        className="rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs font-semibold text-ink-muted hover:text-ink"
                      >
                        Switch to Full Fest
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => {
                        switchScenarioById("demo-case");
                        setDemoFeedback(true);
                        setTimeout(() => setDemoFeedback(false), 3000);
                      }}
                      className="rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
                    >
                      Load Demo Case
                    </button>
                  )}
                </div>
              </div>

              {scenario.id === "demo-case" && (() => {
                const last = simulation.snapshots[simulation.snapshots.length - 1];
                const dm02 = last.assignments["DM-02"];
                if (!dm02) return null;
                return (
                  <div className="mt-4 rounded-xl border border-emerald/25 bg-emerald-tint/45 p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-emerald">
                        {demoFeedback ? "✓ Demo Case loaded! " : ""}Live Solver Result (Step {last.stepIndex})
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-ink tabular-nums">
                        Spend {formatINR(last.metrics.totalSpend)} / {formatINR(last.availableBudget)}
                      </span>
                    </div>
                    <p className="mt-1.5 leading-relaxed text-ink">
                      {dm02.changeReason ?? `DM-02 is ${dm02.status} in ${dm02.venueId}.`}
                    </p>
                  </div>
                );
              })()}
            </section>

            {/* REST API & Custom Import */}
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="card-soft rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-ink">
                    REST Endpoint: POST /api/crisis-manager
                  </h3>
                  <button
                    onClick={handleCopyCurl}
                    className="inline-flex items-center gap-1 rounded-md border border-line px-2.5 py-1 text-[11px] font-semibold text-ink-muted hover:text-ink"
                  >
                    {copied ? (
                      <Check className="h-3 w-3 text-emerald" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copied ? "Copied" : "Copy cURL"}
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-ink-muted">
                  Accepts either a preset <code className="font-mono text-ink">scenarioId</code> (<code className="font-mono text-ink">tarang-26</code> or <code className="font-mono text-ink">demo-case</code>) or a custom <code className="font-mono text-ink">scenario</code> JSON with ordered <code className="font-mono text-ink">updates[]</code>.
                </p>
                <pre className="overflow-x-auto rounded-xl border border-line bg-canvas p-4 font-mono text-[11px] leading-relaxed text-ink">
{`POST /api/crisis-manager
Content-Type: application/json

{
  "scenarioId": "${scenario.id}"
}`}
                </pre>
                <div className="text-[11px] text-ink-soft">
                  Returns step-by-step schedules, spending, remaining funds, unassigned volunteers, change log, and feasibility checks.
                </div>
              </section>

              <section className="card-soft rounded-2xl p-6 space-y-3">
                <h3 className="text-sm font-bold text-ink">
                  Import Custom Scenario JSON
                </h3>
                <p className="text-xs text-ink-muted">
                  Paste any judge test packet JSON below to load and verify it across all pages immediately.
                </p>
                <textarea
                  rows={6}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder='{"id":"judge-case","festivalName":"Test Fest","initialBudget":350000,"slots":[...],"venues":[...],"volunteers":[...],"events":[...]}'
                  className="w-full rounded-xl border border-line-strong bg-canvas p-3 font-mono text-[11px] text-ink focus:border-brand focus:outline-none"
                />
                {importError && (
                  <div className="rounded-lg bg-brick-tint px-3 py-2 text-xs text-brick">
                    {importError}
                  </div>
                )}
                {importSuccess && (
                  <div className="rounded-lg bg-emerald-tint px-3 py-2 text-xs font-medium text-emerald">
                    ✓ {importSuccess}
                  </div>
                )}
                <button
                  onClick={handleImport}
                  className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-white hover:bg-ink/90"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Load &amp; Verify Case
                </button>
              </section>
            </div>
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}

export default function ResourcesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-canvas text-sm text-ink-muted">
          Loading resources...
        </div>
      }
    >
      <ResourcesContent />
    </Suspense>
  );
}
