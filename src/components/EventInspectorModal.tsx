"use client";

import {
  Assignment,
  CrisisScenario,
  DisruptionUpdateInput,
  FestEvent,
  ScheduleSnapshot,
} from "@/lib/types";
import { formatINR } from "@/lib/format";
import { EventStatusBadge } from "./StatusBadge";
import {
  Building2,
  CalendarClock,
  Lock,
  TrendingUp,
  UserX,
  Users,
  X,
} from "lucide-react";

interface Props {
  event: FestEvent;
  assignment: Assignment;
  scenario: CrisisScenario;
  snapshot: ScheduleSnapshot;
  onClose: () => void;
  onQuickDisruption: (update: DisruptionUpdateInput) => void;
}

export function EventInspectorModal({
  event,
  assignment,
  scenario,
  snapshot,
  onClose,
  onQuickDisruption,
}: Props) {
  const venue = assignment.venueId
    ? scenario.venues.find((v) => v.id === assignment.venueId)
    : null;
  const slot = assignment.slotId
    ? scenario.slots.find((s) => s.id === assignment.slotId)
    : null;
  const prevVenue = assignment.movedFrom?.venueId
    ? scenario.venues.find((v) => v.id === assignment.movedFrom?.venueId)
    : null;
  const prevSlot = assignment.movedFrom?.slotId
    ? scenario.slots.find((s) => s.id === assignment.movedFrom?.slotId)
    : null;

  const attendance =
    snapshot.eventAttendance[event.id] ?? event.expectedAttendance;
  const assignedVols = assignment.volunteerIds
    .map((id) => scenario.volunteers.find((v) => v.id === id))
    .filter(Boolean);

  const occupancyPct =
    venue && venue.capacity > 0
      ? Math.round((attendance / venue.capacity) * 100)
      : 0;
  const isLocked = assignment.status === "completed";
  const isCancelled = assignment.status === "cancelled";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-ink/25 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-line bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-line px-6 py-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-ink-soft">
                {event.id}
              </span>
              <span className="rounded-md bg-subtle px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
                Priority {event.priority} · {event.category}
              </span>
              <EventStatusBadge status={assignment.status} />
            </div>
            <h2 className="mt-2.5 text-lg font-bold leading-snug text-ink">
              {event.title}
            </h2>
            {event.speakerName && (
              <p className="mt-0.5 text-xs text-ink-muted">
                Speaker: {event.speakerName}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-muted hover:bg-subtle hover:text-ink"
            aria-label="Close inspector"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {assignment.changeReason && (
            <div
              className={`rounded-xl border p-4 text-xs leading-relaxed ${
                isCancelled
                  ? "border-brick/20 bg-brick-tint text-brick"
                  : isLocked
                    ? "border-slate-lock/20 bg-slate-tint text-slate-lock"
                    : "border-brand/20 bg-brand-tint text-navy-mid"
              }`}
            >
              <div className="mb-1 text-[10px] font-bold uppercase tracking-wider opacity-80">
                {isCancelled
                  ? "Why It Was Cancelled"
                  : isLocked
                    ? "Completed & Locked"
                    : "Planner Explanation"}
              </div>
              {assignment.changeReason}
            </div>
          )}

          {assignment.movedFrom && (prevSlot || prevVenue) && (
            <div className="rounded-xl border border-line bg-canvas p-4 text-xs">
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-soft">
                Moved From → To
              </div>
              <div className="flex flex-wrap items-center gap-2 text-ink-muted">
                <span className="line-through">
                  {prevSlot?.shortLabel ?? "—"} · {prevVenue?.name ?? "—"}
                </span>
                <span className="text-ink-soft">→</span>
                <span className="font-semibold text-ink">
                  {slot?.shortLabel ?? "—"} · {venue?.name ?? "—"}
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-line p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-soft">
                <CalendarClock className="h-3.5 w-3.5 text-brand" />
                Time Slot
              </div>
              <div className="mt-1.5 text-sm font-bold text-ink">
                {slot ? slot.shortLabel : "Unassigned"}
              </div>
              <div className="font-mono text-[11px] text-ink-muted">
                {slot ? slot.timeRange : "—"}
              </div>
            </div>
            <div className="rounded-xl border border-line p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-soft">
                <Building2 className="h-3.5 w-3.5 text-brand" />
                Venue
              </div>
              <div className="mt-1.5 text-sm font-bold text-ink">
                {venue ? venue.name : "Unassigned"}
              </div>
              <div className="text-[11px] text-ink-muted">
                {venue
                  ? `${venue.building} · ${venue.indoor ? "Indoor" : "Outdoor"}`
                  : "—"}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-line p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-ink-muted">
                Crowd vs Room Capacity
              </span>
              <span className="font-mono font-semibold text-ink tabular-nums">
                {attendance}
                {venue ? ` / ${venue.capacity} seats (${occupancyPct}%)` : " expected"}
              </span>
            </div>
            {venue && (
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-subtle">
                <div
                  className={`h-full rounded-full transition-all ${
                    occupancyPct > 100
                      ? "bg-brick"
                      : occupancyPct >= 85
                        ? "bg-amber"
                        : "bg-emerald"
                  }`}
                  style={{ width: `${Math.min(100, occupancyPct)}%` }}
                />
              </div>
            )}
            {attendance !== event.expectedAttendance && (
              <p className="mt-2 text-[11px] font-medium text-amber">
                Registrations surged from {event.expectedAttendance} to {attendance}.
              </p>
            )}
            {event.requiresIndoor && (
              <p className="mt-1.5 text-[11px] text-ink-soft">
                Requires an indoor venue.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-line p-4">
            <div className="mb-3 text-xs font-bold text-ink">Cost Breakdown</div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-ink-muted">
                <span>Venue rental {venue ? `(${venue.id})` : ""}</span>
                <span className="font-mono tabular-nums text-ink">
                  {formatINR(assignment.venueCost)}
                </span>
              </div>
              <div className="flex justify-between text-ink-muted">
                <span>Operating / production</span>
                <span className="font-mono tabular-nums text-ink">
                  {formatINR(assignment.operatingCost)}
                </span>
              </div>
              <div className="flex justify-between border-t border-line pt-2.5 font-bold text-ink">
                <span>Total Cost</span>
                <span className="font-mono tabular-nums">
                  {formatINR(assignment.totalCost)}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-line p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
                <Users className="h-3.5 w-3.5 text-brand" />
                Assigned Volunteers
              </div>
              <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                {assignedVols.length} / {event.minStaff} min
              </span>
            </div>
            {assignedVols.length === 0 ? (
              <p className="text-xs text-ink-soft">
                No volunteers held by this event.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {assignedVols.map((vol) => (
                  <span
                    key={vol!.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas px-2.5 py-1 text-[11px] text-ink"
                  >
                    <span className="font-mono text-[10px] text-ink-soft">
                      {vol!.id}
                    </span>
                    <span className="max-w-[115px] truncate font-medium">
                      {vol!.name}
                    </span>
                    <span className="rounded bg-surface px-1 text-[9px] font-semibold uppercase text-ink-muted">
                      {vol!.role}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-line bg-canvas px-6 py-4">
          {isLocked ? (
            <div className="flex items-center gap-2 text-xs font-medium text-slate-lock">
              <Lock className="h-3.5 w-3.5" />
              Completed session — locked permanently from all future edits.
            </div>
          ) : isCancelled ? (
            <p className="text-xs text-ink-muted">
              Cancelled in this step. Reopening a venue or adding budget in the
              Simulator can bring it back if constraints allow.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => {
                  onQuickDisruption({
                    type: "attendance_surge",
                    title: `Surge on ${event.id} (+50)`,
                    description: `${event.title} registrations surge from ${attendance} to ${attendance + 50}.`,
                    eventId: event.id,
                    newAttendance: attendance + 50,
                    reason: "walk-in registration spike",
                  });
                  onClose();
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand"
              >
                <TrendingUp className="h-3.5 w-3.5" />
                Surge +50
              </button>
              <button
                onClick={() => {
                  onQuickDisruption({
                    type: "speaker_cancel",
                    title: `Cancel ${event.id} lead`,
                    description: `Speaker cancelled for ${event.title}.`,
                    eventId: event.id,
                    speakerName: event.speakerName ?? "lead host",
                  });
                  onClose();
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs font-semibold text-brick transition hover:border-brick/40 hover:bg-brick-tint"
              >
                <UserX className="h-3.5 w-3.5" />
                Cancel Speaker
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
