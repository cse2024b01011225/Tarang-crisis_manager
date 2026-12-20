"use client";

import { useState } from "react";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import { useSimulation } from "@/components/SimulationProvider";
import { ChangeActionBadge } from "@/components/StatusBadge";
import { formatDeltaINR, formatINR } from "@/lib/format";
import {
  ArrowRight,
  Building2,
  Info,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
  TrendingUp,
  UserMinus,
  UserX,
  Wallet,
} from "lucide-react";

type UpdateKind =
  | "venue_close"
  | "sponsor_withdraw"
  | "speaker_cancel"
  | "volunteer_drop"
  | "attendance_surge"
  | "event_complete"
  | "venue_reopen"
  | "budget_boost";

export default function SimulatorPage() {
  const {
    scenario,
    simulation,
    activeStep,
    setActiveStep,
    snapshot,
    hasCustomChanges,
    injectUpdate,
    removeUpdateAt,
    resetScenario,
  } = useSimulation();

  const openVenues = scenario.venues.filter(
    (v) => !snapshot.closedVenueIds.includes(v.id)
  );
  const closedVenues = scenario.venues.filter((v) =>
    snapshot.closedVenueIds.includes(v.id)
  );
  const activeEvents = scenario.events.filter((e) => {
    const a = snapshot.assignments[e.id];
    return a && a.status !== "cancelled" && a.status !== "completed";
  });
  const unlockedSlots = scenario.slots.filter(
    (s) => !snapshot.completedSlotIds.includes(s.id)
  );

  const [kind, setKind] = useState<UpdateKind>("venue_close");
  const [venueId, setVenueId] = useState(openVenues[0]?.id ?? "");
  const [reopenVenueId, setReopenVenueId] = useState(closedVenues[0]?.id ?? "");
  const [eventId, setEventId] = useState(activeEvents[0]?.id ?? "");
  const [slotId, setSlotId] = useState(unlockedSlots[0]?.id ?? "");
  const [amount, setAmount] = useState(75000);
  const [volCount, setVolCount] = useState(5);
  const [surgeAtt, setSurgeAtt] = useState(220);
  const [reason, setReason] = useState("");

  const effectiveVenueId = openVenues.some((v) => v.id === venueId)
    ? venueId
    : openVenues[0]?.id ?? "";
  const effectiveReopenId = closedVenues.some((v) => v.id === reopenVenueId)
    ? reopenVenueId
    : closedVenues[0]?.id ?? "";
  const effectiveEventId = activeEvents.some((e) => e.id === eventId)
    ? eventId
    : activeEvents[0]?.id ?? "";
  const effectiveSlotId = unlockedSlots.some((s) => s.id === slotId)
    ? slotId
    : unlockedSlots[0]?.id ?? "";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const note = reason.trim() || "live simulator update";
    switch (kind) {
      case "venue_close": {
        const v = scenario.venues.find((x) => x.id === effectiveVenueId);
        if (!v) return;
        injectUpdate({
          type: "venue_close",
          title: `Close ${v.name}`,
          description: `${v.name} (${v.capacity} seats) closed: ${note}.`,
          venueIds: [v.id],
          reason: note,
        });
        break;
      }
      case "venue_reopen": {
        const v = scenario.venues.find((x) => x.id === effectiveReopenId);
        if (!v) return;
        injectUpdate({
          type: "venue_reopen",
          title: `Reopen ${v.name}`,
          description: `${v.name} (${v.capacity} seats) reopened: ${note}.`,
          venueIds: [v.id],
          reason: note,
        });
        break;
      }
      case "sponsor_withdraw":
        injectUpdate({
          type: "sponsor_withdraw",
          title: `Budget cut ${formatINR(amount)}`,
          description: `Sponsor reduced budget by ${formatINR(amount)} (${note}).`,
          amountCut: Math.max(0, amount),
          sponsorName: note,
        });
        break;
      case "budget_boost":
        injectUpdate({
          type: "budget_boost",
          title: `Add ${formatINR(amount)} funds`,
          description: `Added ${formatINR(amount)} contingency funding (${note}).`,
          amountAdd: Math.max(0, amount),
          sourceName: note,
        });
        break;
      case "speaker_cancel": {
        const ev = scenario.events.find((x) => x.id === effectiveEventId);
        if (!ev) return;
        injectUpdate({
          type: "speaker_cancel",
          title: `Cancel ${ev.id} speaker`,
          description: `${ev.title} cancelled (${note}).`,
          eventId: ev.id,
          speakerName: ev.speakerName ?? "guest speaker",
        });
        break;
      }
      case "volunteer_drop":
        injectUpdate({
          type: "volunteer_drop",
          title: `${volCount} volunteers drop`,
          description: `${volCount} volunteers became unavailable (${note}).`,
          count: Math.max(1, volCount),
          reason: note,
        });
        break;
      case "attendance_surge": {
        const ev = scenario.events.find((x) => x.id === effectiveEventId);
        if (!ev) return;
        injectUpdate({
          type: "attendance_surge",
          title: `${ev.id} surges to ${surgeAtt}`,
          description: `${ev.title} expected crowd raised to ${surgeAtt} (${note}).`,
          eventId: ev.id,
          newAttendance: Math.max(10, surgeAtt),
          reason: note,
        });
        break;
      }
      case "event_complete": {
        const s = scenario.slots.find((x) => x.id === effectiveSlotId);
        if (!s) return;
        injectUpdate({
          type: "event_complete",
          title: `${s.shortLabel} wraps`,
          description: `Completed all events in ${s.label}; locked permanently.`,
          slotId: s.id,
        });
        break;
      }
    }
    setReason("");
  };

  const getUpdateIcon = (type?: string) => {
    switch (type) {
      case "event_complete":
        return <Lock className="h-4 w-4 text-slate-lock" />;
      case "speaker_cancel":
        return <UserX className="h-4 w-4 text-brick" />;
      case "venue_close":
        return <Building2 className="h-4 w-4 text-brick" />;
      case "venue_reopen":
        return <Building2 className="h-4 w-4 text-emerald" />;
      case "sponsor_withdraw":
        return <Wallet className="h-4 w-4 text-amber" />;
      case "budget_boost":
        return <Wallet className="h-4 w-4 text-emerald" />;
      case "volunteer_drop":
        return <UserMinus className="h-4 w-4 text-amber" />;
      case "attendance_surge":
        return <TrendingUp className="h-4 w-4 text-brand" />;
      default:
        return <Info className="h-4 w-4 text-brand" />;
    }
  };

  const venueById = new Map(scenario.venues.map((v) => [v.id, v]));
  const slotById = new Map(scenario.slots.map((s) => [s.id, s]));

  return (
    <WorkspaceShell
      title="Crisis Simulator"
      subtitle="Step through disruptions in order or inject your own update to test how the plan adapts."
      headerActions={
        hasCustomChanges ? (
          <button
            onClick={resetScenario}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:border-brand hover:text-brand"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset to Default Sequence
          </button>
        ) : undefined
      }
    >
      <div className="space-y-6">
        {/* Ordered Timeline Cards */}
        <section className="card-soft rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-ink">
                Ordered Disruption Sequence
              </h2>
              <p className="text-xs text-ink-soft">
                Select any step to inspect what happened and what changed. Completed sessions never move.
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-ink-soft">
              {simulation.snapshots.length} steps
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {simulation.snapshots.map((snap, idx) => {
              const selected = idx === activeStep;
              return (
                <div
                  key={`${idx}-${snap.label}`}
                  onClick={() => setActiveStep(idx)}
                  className={`cursor-pointer rounded-xl border p-4 transition ${
                    selected
                      ? "border-brand bg-brand-tint/60 shadow-sm ring-1 ring-brand/20"
                      : "border-line bg-canvas/60 hover:border-line-strong hover:bg-surface"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface shadow-sm ring-1 ring-line">
                        {getUpdateIcon(snap.update?.type)}
                      </div>
                      <div>
                        <div className="font-mono text-[10px] font-bold uppercase tracking-wide text-ink-soft">
                          Step {idx} {idx === 0 ? "· Start" : ""}
                        </div>
                        <div className="text-xs font-bold text-ink">
                          {snap.label}
                        </div>
                      </div>
                    </div>
                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeUpdateAt(idx - 1);
                        }}
                        className="rounded-md p-1 text-ink-soft hover:bg-brick-tint hover:text-brick"
                        title="Remove this update"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="mt-2.5 line-clamp-2 text-[11px] leading-relaxed text-ink-muted">
                    {snap.update ? snap.update.description : scenario.description}
                  </p>
                  <div className="mt-2.5 rounded-lg bg-surface/80 px-2.5 py-1.5 text-[10px] font-semibold text-navy-mid ring-1 ring-line/80">
                    {snap.impactSummary.headline}
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-line/70 pt-2.5 text-[11px] font-medium">
                    <span className="text-ink tabular-nums">
                      {snap.metrics.activeCount}/{snap.metrics.totalEvents} active
                    </span>
                    <span className="font-mono text-[10px] text-emerald tabular-nums">
                      {snap.metrics.peakUnassignedVolunteers} free vols
                    </span>
                    <span className="font-mono text-[10px] text-ink-muted tabular-nums">
                      {formatINR(snap.metrics.totalSpend)} ({formatINR(snap.metrics.remainingFunds)} left)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Form + Live Diff */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Clean Airy Form (inspired by user's clean structured form screenshot) */}
          <section className="card-soft rounded-2xl p-6 lg:col-span-6">
            <h2 className="text-base font-bold text-ink">
              Add a New Disruption
            </h2>
            <p className="mt-0.5 text-xs text-ink-soft">
              Branches from Step {activeStep} ({snapshot.label}) and immediately re-solves upcoming events.
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold text-ink-muted">
                    Disruption Type
                  </label>
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value as UpdateKind)}
                    className="w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  >
                    <option value="venue_close" disabled={openVenues.length === 0}>
                      Close a venue
                    </option>
                    <option value="sponsor_withdraw">
                      Budget cut / sponsor withdrawal
                    </option>
                    <option value="speaker_cancel" disabled={activeEvents.length === 0}>
                      Cancel a speaker / event
                    </option>
                    <option value="volunteer_drop">Volunteer shortage</option>
                    <option value="attendance_surge" disabled={activeEvents.length === 0}>
                      Attendance surge
                    </option>
                    <option value="event_complete" disabled={unlockedSlots.length === 0}>
                      Lock completed time slot
                    </option>
                    <option value="venue_reopen" disabled={closedVenues.length === 0}>
                      Reopen a closed venue
                    </option>
                    <option value="budget_boost">Add emergency funding</option>
                  </select>
                </div>

                {kind === "venue_close" && (
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-semibold text-ink-muted">
                      Venue to Close
                    </label>
                    <select
                      value={effectiveVenueId}
                      onChange={(e) => setVenueId(e.target.value)}
                      className="w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                    >
                      {openVenues.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.id} · {v.name} ({v.capacity} seats, {formatINR(v.rentalCost)})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {kind === "venue_reopen" && (
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-semibold text-ink-muted">
                      Venue to Reopen
                    </label>
                    <select
                      value={effectiveReopenId}
                      onChange={(e) => setReopenVenueId(e.target.value)}
                      className="w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                    >
                      {closedVenues.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.id} · {v.name} ({v.capacity} seats)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {(kind === "sponsor_withdraw" || kind === "budget_boost") && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-ink-muted">
                      Amount (INR)
                    </label>
                    <input
                      type="number"
                      min={5000}
                      step={5000}
                      value={amount}
                      onChange={(e) => setAmount(Number(e.target.value))}
                      className="w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 font-mono text-sm text-ink focus:border-brand focus:outline-none"
                    />
                  </div>
                )}

                {(kind === "speaker_cancel" || kind === "attendance_surge") && (
                  <div className={kind === "attendance_surge" ? "" : "sm:col-span-2"}>
                    <label className="mb-1.5 block text-xs font-semibold text-ink-muted">
                      Target Upcoming Event
                    </label>
                    <select
                      value={effectiveEventId}
                      onChange={(e) => {
                        setEventId(e.target.value);
                        const ev = scenario.events.find(
                          (x) => x.id === e.target.value
                        );
                        if (ev) {
                          setSurgeAtt(
                            (snapshot.eventAttendance[ev.id] ??
                              ev.expectedAttendance) + 60
                          );
                        }
                      }}
                      className="w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                    >
                      {activeEvents.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          {ev.id} · {ev.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {kind === "attendance_surge" && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-ink-muted">
                      New Crowd Size
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={700}
                      step={5}
                      value={surgeAtt}
                      onChange={(e) => setSurgeAtt(Number(e.target.value))}
                      className="w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 font-mono text-sm text-ink focus:border-brand focus:outline-none"
                    />
                  </div>
                )}

                {kind === "volunteer_drop" && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-ink-muted">
                      Volunteers Leaving
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={25}
                      value={volCount}
                      onChange={(e) => setVolCount(Number(e.target.value))}
                      className="w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 font-mono text-sm text-ink focus:border-brand focus:outline-none"
                    />
                  </div>
                )}

                {kind === "event_complete" && (
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-semibold text-ink-muted">
                      Slot to Mark Completed
                    </label>
                    <select
                      value={effectiveSlotId}
                      onChange={(e) => setSlotId(e.target.value)}
                      className="w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                    >
                      {unlockedSlots.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label} ({s.timeRange})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold text-ink-muted">
                    Reason / Notes
                  </label>
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. heavy rain warning on north quad"
                    className="w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-brand/15 bg-brand-tint/60 p-3.5 text-xs leading-relaxed text-navy-mid">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                <span>
                  This planner uses deterministic rules across venue capacities,
                  minimum staffing, time conflicts, and budget limits — zero AI
                  hallucinations, 100% reproducible results.
                </span>
              </div>

              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-hover"
              >
                <Plus className="h-4 w-4" />
                Apply Disruption &amp; Re-solve
              </button>
            </form>
          </section>

          {/* Right: Step Change Log */}
          <section className="card-soft flex flex-col rounded-2xl p-6 lg:col-span-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-ink">
                  What Changed in Step {activeStep}
                </h2>
                <p className="text-xs text-ink-soft">
                  {snapshot.impactSummary.headline}
                </p>
              </div>
              <span className="rounded-full bg-subtle px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink-muted">
                {snapshot.changeLog.length}
              </span>
            </div>

            <div className="mt-4 max-h-[430px] flex-1 space-y-2.5 overflow-y-auto pr-1">
              {snapshot.changeLog.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line bg-canvas px-4 py-12 text-center text-xs text-ink-soft">
                  No schedule edits were required in this step.
                </div>
              ) : (
                snapshot.changeLog.map((entry) => {
                  const fv = entry.from?.venueId
                    ? venueById.get(entry.from.venueId)?.name ?? entry.from.venueId
                    : null;
                  const tv = entry.to.venueId
                    ? venueById.get(entry.to.venueId)?.name ?? entry.to.venueId
                    : null;
                  const fs = entry.from?.slotId
                    ? slotById.get(entry.from.slotId)?.shortLabel ?? entry.from.slotId
                    : null;
                  const ts = entry.to.slotId
                    ? slotById.get(entry.to.slotId)?.shortLabel ?? entry.to.slotId
                    : null;
                  return (
                    <div
                      key={`${entry.eventId}-${entry.action}`}
                      className="rounded-xl border border-line bg-canvas p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-ink-soft">
                            {entry.eventId}
                          </span>
                          <ChangeActionBadge action={entry.action} />
                        </div>
                        {entry.costDelta !== 0 && (
                          <span
                            className={`font-mono text-[11px] font-semibold tabular-nums ${
                              entry.costDelta < 0
                                ? "text-emerald"
                                : "text-ink-muted"
                            }`}
                          >
                            {formatDeltaINR(entry.costDelta)}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 text-xs font-bold text-ink">
                        {entry.eventTitle}
                      </div>
                      {entry.from && (
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-muted">
                          <span>
                            {fs && fv ? `${fs} · ${fv}` : "Unassigned"}
                          </span>
                          <ArrowRight className="h-3 w-3 text-ink-soft" />
                          <span className="font-semibold text-ink">
                            {ts && tv ? `${ts} · ${tv}` : "Cancelled"}
                          </span>
                        </div>
                      )}
                      <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
                        {entry.reason}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </div>
    </WorkspaceShell>
  );
}
