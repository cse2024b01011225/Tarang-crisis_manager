"use client";

import { useMemo, useState } from "react";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import { useSimulation } from "@/components/SimulationProvider";
import { EventStatusBadge } from "@/components/StatusBadge";
import { EventInspectorModal } from "@/components/EventInspectorModal";
import { EventStatus, FestEvent } from "@/lib/types";
import { formatINR, formatINRCompact } from "@/lib/format";
import {
  ChevronLeft,
  ChevronRight,
  Grid2x2,
  List,
  Lock,
  Search,
} from "lucide-react";

type ViewMode = "grid" | "list";
type DayFilter = "all" | 1 | 2;
type StatusFilter = "all" | EventStatus;

export default function SchedulePage() {
  const {
    scenario,
    simulation,
    activeStep,
    setActiveStep,
    snapshot,
    injectUpdate,
  } = useSimulation();

  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [dayFilter, setDayFilter] = useState<DayFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  const venueById = useMemo(
    () => new Map(scenario.venues.map((v) => [v.id, v])),
    [scenario.venues]
  );
  const slotById = useMemo(
    () => new Map(scenario.slots.map((s) => [s.id, s])),
    [scenario.slots]
  );
  const closedSet = useMemo(
    () => new Set(snapshot.closedVenueIds),
    [snapshot.closedVenueIds]
  );

  const visibleSlots = useMemo(
    () =>
      dayFilter === "all"
        ? scenario.slots
        : scenario.slots.filter((s) => s.day === dayFilter),
    [scenario.slots, dayFilter]
  );

  const gridLookup = useMemo(() => {
    const map = new Map<string, FestEvent>();
    for (const ev of scenario.events) {
      const a = snapshot.assignments[ev.id];
      if (!a || a.status === "cancelled" || !a.slotId || !a.venueId) continue;
      if (statusFilter !== "all" && a.status !== statusFilter) continue;
      map.set(`${a.slotId}::${a.venueId}`, ev);
    }
    return map;
  }, [scenario.events, snapshot.assignments, statusFilter]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scenario.events.filter((ev) => {
      const a = snapshot.assignments[ev.id];
      if (!a) return false;
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      if (dayFilter !== "all" && a.slotId) {
        const s = slotById.get(a.slotId);
        if (s && s.day !== dayFilter) return false;
      }
      if (!q) return true;
      const vName = a.venueId ? venueById.get(a.venueId)?.name.toLowerCase() ?? "" : "";
      const sName = a.slotId ? slotById.get(a.slotId)?.label.toLowerCase() ?? "" : "";
      return (
        ev.id.toLowerCase().includes(q) ||
        ev.title.toLowerCase().includes(q) ||
        ev.category.toLowerCase().includes(q) ||
        vName.includes(q) ||
        sName.includes(q)
      );
    });
  }, [
    scenario.events,
    snapshot.assignments,
    statusFilter,
    dayFilter,
    searchQuery,
    venueById,
    slotById,
  ]);

  const cancelledList = useMemo(
    () =>
      scenario.events.filter(
        (e) => snapshot.assignments[e.id]?.status === "cancelled"
      ),
    [scenario.events, snapshot.assignments]
  );

  const selectedEvent = selectedEventId
    ? scenario.events.find((e) => e.id === selectedEventId) ?? null
    : null;

  return (
    <WorkspaceShell
      title="Schedule & Events"
      subtitle={`Viewing Step ${activeStep}: ${snapshot.label} (${snapshot.metrics.activeCount} active, ${snapshot.metrics.cancelledCount} cancelled)`}
      headerActions={
        <div className="flex items-center gap-1 rounded-lg border border-line bg-surface p-0.5">
          <button
            onClick={() => setActiveStep(activeStep - 1)}
            disabled={activeStep === 0}
            className="rounded-md p-1.5 text-ink-muted hover:bg-subtle disabled:opacity-40"
            aria-label="Previous step"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="px-2 font-mono text-[11px] font-semibold text-ink tabular-nums">
            Step {activeStep}/{simulation.snapshots.length - 1}
          </span>
          <button
            onClick={() => setActiveStep(activeStep + 1)}
            disabled={activeStep === simulation.snapshots.length - 1}
            className="rounded-md p-1.5 text-ink-muted hover:bg-subtle disabled:opacity-40"
            aria-label="Next step"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Clean Filter Bar */}
        <div className="card-soft flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative min-w-[200px] max-w-xs flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search event, ID, or venue..."
                className="w-full rounded-lg border border-line-strong bg-surface py-2 pl-9 pr-3 text-xs text-ink focus:border-brand focus:outline-none"
              />
            </div>

            <select
              value={dayFilter}
              onChange={(e) =>
                setDayFilter(
                  e.target.value === "all"
                    ? "all"
                    : (Number(e.target.value) as 1 | 2)
                )
              }
              className="rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs font-medium text-ink focus:border-brand focus:outline-none"
            >
              <option value="all">All Days</option>
              <option value={1}>Day 1</option>
              <option value={2}>Day 2</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs font-medium text-ink focus:border-brand focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="completed">Locked (Completed)</option>
              <option value="scheduled">Scheduled</option>
              <option value="moved">Moved</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div className="flex items-center rounded-lg border border-line bg-canvas p-0.5">
            <button
              onClick={() => setViewMode("grid")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "grid"
                  ? "bg-surface text-brand shadow-sm ring-1 ring-line"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <Grid2x2 className="h-3.5 w-3.5" />
              Grid
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "list"
                  ? "bg-surface text-brand shadow-sm ring-1 ring-line"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>
        </div>

        {/* Grid View */}
        {viewMode === "grid" && (
          <div className="card-soft overflow-hidden rounded-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas/70 px-5 py-3 text-[11px] text-ink-muted">
              <span className="font-medium">
                Click any event card to inspect crowd fit, volunteer names, cost breakdown, and explanation.
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-slate-tint ring-1 ring-slate-lock/30" />
                  Locked
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-tint ring-1 ring-emerald/30" />
                  Scheduled
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-tint ring-1 ring-amber/40" />
                  Moved
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-brick-tint ring-1 ring-brick/30" />
                  Closed
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-canvas">
                    <th className="sticky left-0 z-10 w-[180px] border-r border-line bg-canvas px-4 py-3 text-[11px] font-bold uppercase tracking-wide text-ink-muted">
                      Venue
                    </th>
                    {visibleSlots.map((slot) => {
                      const locked = snapshot.completedSlotIds.includes(slot.id);
                      return (
                        <th
                          key={slot.id}
                          className={`min-w-[148px] border-r border-line px-3 py-3 last:border-r-0 ${
                            locked ? "bg-slate-tint" : ""
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-ink">
                              {slot.shortLabel}
                            </span>
                            {locked && (
                              <Lock className="h-3 w-3 text-slate-lock" />
                            )}
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] font-normal text-ink-soft">
                            {slot.timeRange}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {scenario.venues.map((venue) => {
                    const isClosed = closedSet.has(venue.id);
                    return (
                      <tr
                        key={venue.id}
                        className="border-b border-line last:border-b-0"
                      >
                        <td
                          className={`sticky left-0 z-10 border-r border-line px-4 py-3 align-top ${
                            isClosed ? "bg-brick-tint/60" : "bg-surface"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-semibold text-ink leading-tight">
                              {venue.name}
                            </span>
                            {isClosed && (
                              <span className="rounded bg-brick px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-white">
                                Closed
                              </span>
                            )}
                          </div>
                          <div className="mt-1 font-mono text-[10px] text-ink-soft tabular-nums">
                            {venue.id} · {venue.capacity} seats ·{" "}
                            {formatINRCompact(venue.rentalCost)}
                          </div>
                        </td>
                        {visibleSlots.map((slot) => {
                          const ev = gridLookup.get(`${slot.id}::${venue.id}`);
                          const slotLocked = snapshot.completedSlotIds.includes(
                            slot.id
                          );
                          if (!ev) {
                            return (
                              <td
                                key={slot.id}
                                className={`border-r border-line p-2 align-top last:border-r-0 ${
                                  isClosed && !slotLocked
                                    ? "bg-brick-tint/30"
                                    : "bg-canvas/40"
                                }`}
                              >
                                <div className="flex h-[64px] items-center justify-center rounded-lg border border-dashed border-line text-[11px] text-ink-soft">
                                  {isClosed && !slotLocked ? "Offline" : "Available"}
                                </div>
                              </td>
                            );
                          }
                          const a = snapshot.assignments[ev.id];
                          const att =
                            snapshot.eventAttendance[ev.id] ??
                            ev.expectedAttendance;
                          const cls =
                            a.status === "completed"
                              ? "border-slate-lock/25 bg-slate-tint border-l-[3px] border-l-slate-lock"
                              : a.status === "moved"
                                ? "border-amber/30 bg-amber-tint border-l-[3px] border-l-amber"
                                : "border-emerald/25 bg-emerald-tint border-l-[3px] border-l-emerald";
                          return (
                            <td
                              key={slot.id}
                              className="border-r border-line p-2 align-top last:border-r-0"
                            >
                              <button
                                onClick={() => setSelectedEventId(ev.id)}
                                className={`w-full rounded-lg border px-2.5 py-2 text-left transition hover:shadow-md ${cls}`}
                              >
                                <div className="flex items-center justify-between font-mono text-[10px] text-ink-muted tabular-nums">
                                  <span>{ev.id}</span>
                                  <span>
                                    {att}/{venue.capacity}
                                  </span>
                                </div>
                                <div className="mt-1 line-clamp-1 text-[11px] font-bold text-ink">
                                  {ev.title}
                                </div>
                                <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-ink-soft tabular-nums">
                                  <span>{a.volunteerIds.length} staff</span>
                                  <span>{formatINRCompact(a.totalCost)}</span>
                                </div>
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {cancelledList.length > 0 && (
              <div className="border-t border-line bg-brick-tint/35 px-5 py-4">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-brick">
                    Cancelled Events ({cancelledList.length})
                  </span>
                  <span className="text-[11px] text-ink-muted">
                    Click any item to see the exact constraint that prevented scheduling
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {cancelledList.map((ev) => (
                    <button
                      key={ev.id}
                      onClick={() => setSelectedEventId(ev.id)}
                      className="inline-flex items-center gap-2 rounded-lg border border-brick/20 bg-surface px-3 py-1.5 text-xs text-ink shadow-sm transition hover:border-brick"
                    >
                      <span className="font-mono text-[11px] font-bold text-brick">
                        {ev.id}
                      </span>
                      <span className="font-medium">{ev.title}</span>
                      <span className="rounded bg-subtle px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted">
                        P{ev.priority}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* List View */}
        {viewMode === "list" && (
          <div className="card-soft overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-canvas text-[11px] font-bold uppercase tracking-wide text-ink-muted">
                    <th className="px-5 py-3.5">Event</th>
                    <th className="px-3 py-3.5">Slot</th>
                    <th className="px-3 py-3.5">Venue (Crowd / Seats)</th>
                    <th className="px-3 py-3.5 text-right">Staff</th>
                    <th className="px-3 py-3.5 text-right">Total Cost</th>
                    <th className="px-5 py-3.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEvents.map((ev) => {
                    const a = snapshot.assignments[ev.id];
                    const v = a.venueId ? venueById.get(a.venueId) : null;
                    const s = a.slotId ? slotById.get(a.slotId) : null;
                    const att =
                      snapshot.eventAttendance[ev.id] ?? ev.expectedAttendance;
                    return (
                      <tr
                        key={ev.id}
                        onClick={() => setSelectedEventId(ev.id)}
                        className="cursor-pointer border-b border-line transition last:border-b-0 hover:bg-canvas/80"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] font-semibold text-ink-soft">
                              {ev.id}
                            </span>
                            <span className="font-semibold text-ink">
                              {ev.title}
                            </span>
                            <span className="rounded bg-subtle px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-muted">
                              P{ev.priority}
                            </span>
                          </div>
                          <div className="mt-0.5 pl-12 text-[11px] text-ink-soft">
                            {ev.category}
                          </div>
                        </td>
                        <td className="px-3 py-3.5 font-mono text-[11px] text-ink-muted">
                          {s ? s.shortLabel : "—"}
                        </td>
                        <td className="px-3 py-3.5">
                          {v ? (
                            <div>
                              <span className="font-medium text-ink">
                                {v.name}
                              </span>
                              <span className="ml-1.5 font-mono text-[10px] text-ink-soft tabular-nums">
                                ({att}/{v.capacity})
                              </span>
                            </div>
                          ) : (
                            <span className="text-ink-soft">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono tabular-nums text-ink-muted">
                          {a.status === "cancelled"
                            ? `0/${ev.minStaff}`
                            : `${a.volunteerIds.length}/${ev.minStaff}`}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono font-semibold tabular-nums text-ink">
                          {formatINR(a.totalCost)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <EventStatusBadge status={a.status} />
                        </td>
                      </tr>
                    );
                  })}
                  {filteredEvents.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-5 py-10 text-center text-xs text-ink-soft"
                      >
                        No events match your filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {selectedEvent && snapshot.assignments[selectedEvent.id] && (
        <EventInspectorModal
          event={selectedEvent}
          assignment={snapshot.assignments[selectedEvent.id]}
          scenario={scenario}
          snapshot={snapshot}
          onClose={() => setSelectedEventId(null)}
          onQuickDisruption={(u) => injectUpdate(u, activeStep)}
        />
      )}
    </WorkspaceShell>
  );
}
