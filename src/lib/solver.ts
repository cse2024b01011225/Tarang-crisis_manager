import {
  Assignment,
  ChangeAction,
  ChangeLogEntry,
  CrisisScenario,
  DisruptionUpdate,
  FestEvent,
  ImpactSummary,
  ScheduleSnapshot,
  SimulationResult,
  SnapshotMetrics,
  Venue,
  Volunteer,
} from "./types";
import { validateSchedule } from "./validator";
import { formatINR } from "./format";

interface PlacementOption {
  slotId: string;
  venue: Venue;
  volunteerIds: string[];
  score: number;
}

interface WorkingState {
  availableBudget: number;
  closedVenueIds: Set<string>;
  completedSlotIds: Set<string>;
  unavailableVolunteerIds: Set<string>;
  eventAttendance: Record<string, number>;
  assignments: Record<string, Assignment>;
}

function getSlotMap(scenario: CrisisScenario) {
  return new Map(scenario.slots.map((s) => [s.id, s]));
}

function getVenueMap(scenario: CrisisScenario) {
  return new Map(scenario.venues.map((v) => [v.id, v]));
}

function getEventMap(scenario: CrisisScenario) {
  return new Map(scenario.events.map((e) => [e.id, e]));
}

function cloneAssignments(
  assignments: Record<string, Assignment>
): Record<string, Assignment> {
  const out: Record<string, Assignment> = {};
  for (const [id, a] of Object.entries(assignments)) {
    out[id] = {
      ...a,
      volunteerIds: [...a.volunteerIds],
      movedFrom: a.movedFrom ? { ...a.movedFrom } : undefined,
    };
  }
  return out;
}

function getUsedVenuesInSlot(
  assignments: Record<string, Assignment>,
  slotId: string,
  excludeEventId?: string
): Set<string> {
  const used = new Set<string>();
  for (const a of Object.values(assignments)) {
    if (a.eventId === excludeEventId) continue;
    if (a.status === "cancelled" || a.slotId !== slotId || !a.venueId) continue;
    used.add(a.venueId);
  }
  return used;
}

function getUsedVolunteersInSlot(
  assignments: Record<string, Assignment>,
  slotId: string,
  excludeEventId?: string
): Set<string> {
  const used = new Set<string>();
  for (const a of Object.values(assignments)) {
    if (a.eventId === excludeEventId) continue;
    if (a.status === "cancelled" || a.slotId !== slotId) continue;
    for (const vId of a.volunteerIds) used.add(vId);
  }
  return used;
}

function getTotalSpend(
  assignments: Record<string, Assignment>,
  excludeEventId?: string
): number {
  let total = 0;
  for (const a of Object.values(assignments)) {
    if (a.eventId === excludeEventId || a.status === "cancelled") continue;
    total += a.totalCost;
  }
  return total;
}

function pickVolunteersForSlot(
  scenario: CrisisScenario,
  event: FestEvent,
  slotId: string,
  unavailableVolunteerIds: Set<string>,
  usedInSlot: Set<string>
): string[] | null {
  const eligible = scenario.volunteers.filter(
    (v) =>
      !unavailableVolunteerIds.has(v.id) &&
      !usedInSlot.has(v.id) &&
      v.availableSlots.includes(slotId)
  );

  if (eligible.length < event.minStaff) return null;

  const preferredRole = event.preferredRole;
  // Prefer specialists first so generalists stay flexible as reserve pool
  const ranked = [...eligible].sort((a, b) => {
    const aScore =
      preferredRole && a.role === preferredRole
        ? 0
        : a.role === "general"
          ? 2
          : 1;
    const bScore =
      preferredRole && b.role === preferredRole
        ? 0
        : b.role === "general"
          ? 2
          : 1;
    if (aScore !== bScore) return aScore - bScore;
    // Fewer total shifts first so full-fest volunteers stay available for crunches
    if (a.availableSlots.length !== b.availableSlots.length) {
      return a.availableSlots.length - b.availableSlots.length;
    }
    return a.id.localeCompare(b.id);
  });

  return ranked.slice(0, event.minStaff).map((v) => v.id);
}

function makeCancelledAssignment(
  event: FestEvent,
  reason: string,
  cancelledBySpeaker = false
): Assignment {
  return {
    eventId: event.id,
    slotId: null,
    venueId: null,
    volunteerIds: [],
    status: "cancelled",
    venueCost: 0,
    operatingCost: 0,
    totalCost: 0,
    changeReason: reason,
    cancelledBySpeaker,
  };
}

function scorePlacement(
  event: FestEvent,
  attendance: number,
  slotId: string,
  venue: Venue,
  preferSameSlot?: string | null
): number {
  // Lower score is better
  const totalCost = venue.rentalCost + event.operatingCost;
  const wasteSeats = Math.max(0, venue.capacity - attendance);
  const matchesType = event.preferredVenueTypes.includes(venue.type);
  const slotMismatchPenalty =
    preferSameSlot && slotId !== preferSameSlot
      ? 14000
      : !preferSameSlot && slotId !== event.preferredSlotId
        ? 6000
        : 0;
  const typeMismatchPenalty = matchesType ? 0 : 2500;
  const wastePenalty = wasteSeats * 8;
  return totalCost + slotMismatchPenalty + typeMismatchPenalty + wastePenalty;
}

function findBestPlacement(
  scenario: CrisisScenario,
  state: WorkingState,
  event: FestEvent,
  options: {
    budgetOverride?: number;
    excludeEventId?: string;
    preferSlotId?: string | null;
    allowCompletedSlots?: boolean;
    strictMaxBudget?: boolean;
    reuseVolunteersIfSameSlot?: string[];
  } = {}
): PlacementOption | null {
  const attendance = state.eventAttendance[event.id] ?? event.expectedAttendance;
  const budgetCap = options.budgetOverride ?? state.availableBudget;
  const currentSpend = getTotalSpend(
    state.assignments,
    options.excludeEventId ?? event.id
  );
  const remaining = budgetCap - currentSpend;
  const strictBudget = options.strictMaxBudget !== false;

  const candidates: PlacementOption[] = [];

  for (const slot of scenario.slots) {
    if (!options.allowCompletedSlots && state.completedSlotIds.has(slot.id)) {
      continue;
    }

    const usedVenues = getUsedVenuesInSlot(
      state.assignments,
      slot.id,
      options.excludeEventId ?? event.id
    );
    const usedVolunteers = getUsedVolunteersInSlot(
      state.assignments,
      slot.id,
      options.excludeEventId ?? event.id
    );

    // Check volunteer feasibility once per slot
    let chosenVols: string[] | null = null;
    if (
      options.reuseVolunteersIfSameSlot &&
      options.preferSlotId === slot.id &&
      options.reuseVolunteersIfSameSlot.length >= event.minStaff
    ) {
      const validReusable = options.reuseVolunteersIfSameSlot.filter(
        (vId) =>
          !state.unavailableVolunteerIds.has(vId) && !usedVolunteers.has(vId)
      );
      if (validReusable.length >= event.minStaff) {
        chosenVols = validReusable.slice(0, event.minStaff);
      }
    }

    if (!chosenVols) {
      chosenVols = pickVolunteersForSlot(
        scenario,
        event,
        slot.id,
        state.unavailableVolunteerIds,
        usedVolunteers
      );
    }

    if (!chosenVols) continue;

    for (const venue of scenario.venues) {
      if (state.closedVenueIds.has(venue.id)) continue;
      if (usedVenues.has(venue.id)) continue;
      if (event.requiresIndoor && !venue.indoor) continue;
      if (venue.capacity < attendance) continue;

      const cost = venue.rentalCost + event.operatingCost;
      if (strictBudget && cost > remaining) continue;

      candidates.push({
        slotId: slot.id,
        venue,
        volunteerIds: chosenVols,
        score: scorePlacement(
          event,
          attendance,
          slot.id,
          venue,
          options.preferSlotId
        ),
      });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.score - b.score);
  return candidates[0];
}

function diagnosePlacementFailure(
  scenario: CrisisScenario,
  state: WorkingState,
  event: FestEvent,
  closedVenueIdsForNote?: string[]
): string {
  const attendance = state.eventAttendance[event.id] ?? event.expectedAttendance;
  const remaining =
    state.availableBudget - getTotalSpend(state.assignments, event.id);

  const openVenues = scenario.venues.filter((v) => !state.closedVenueIds.has(v.id));
  const capacityVenues = openVenues.filter(
    (v) => v.capacity >= attendance && (!event.requiresIndoor || v.indoor)
  );

  if (capacityVenues.length === 0) {
    const largestOpen = openVenues.reduce(
      (max, v) => (v.capacity > max ? v.capacity : max),
      0
    );
    return `No open ${event.requiresIndoor ? "indoor " : ""}venue seats ${attendance} (largest available open room seats ${largestOpen}).`;
  }

  const affordableVenues = capacityVenues.filter(
    (v) => v.rentalCost + event.operatingCost <= remaining
  );
  if (affordableVenues.length === 0) {
    const minNeeded = Math.min(
      ...capacityVenues.map((v) => v.rentalCost + event.operatingCost)
    );
    return `Remaining budget ${formatINR(Math.max(0, remaining))} cannot cover minimum feasible cost ${formatINR(minNeeded)} for ${attendance} seats.`;
  }

  // Check if any open slot has both room and staff
  let sawFreeVenue = false;
  let sawEnoughStaff = false;
  for (const slot of scenario.slots) {
    if (state.completedSlotIds.has(slot.id)) continue;
    const usedVenues = getUsedVenuesInSlot(state.assignments, slot.id, event.id);
    const usedVols = getUsedVolunteersInSlot(state.assignments, slot.id, event.id);
    const freeVols = scenario.volunteers.filter(
      (v) =>
        !state.unavailableVolunteerIds.has(v.id) &&
        !usedVols.has(v.id) &&
        v.availableSlots.includes(slot.id)
    );
    const freeCapVenues = affordableVenues.filter((v) => !usedVenues.has(v.id));
    if (freeCapVenues.length > 0) sawFreeVenue = true;
    if (freeVols.length >= event.minStaff) sawEnoughStaff = true;
  }

  if (!sawFreeVenue) {
    const closedSuffix =
      closedVenueIdsForNote && closedVenueIdsForNote.length > 0
        ? ` after venue closure (${closedVenueIdsForNote.join(", ")})`
        : "";
    return `All affordable venues fitting ${attendance} attendees are already booked${closedSuffix}.`;
  }
  if (!sawEnoughStaff) {
    return `Insufficient available volunteers (needs ${event.minStaff}) in every slot with a free compatible venue.`;
  }
  return `No single slot combines an open venue for ${attendance} seats, ${event.minStaff} volunteers, and ${formatINR(Math.max(0, remaining))} remaining budget.`;
}

function tryBumpAndPlace(
  scenario: CrisisScenario,
  state: WorkingState,
  event: FestEvent
): { placed: PlacementOption; bumpedEventId: string; bumpedTo: PlacementOption } | null {
  const attendance = state.eventAttendance[event.id] ?? event.expectedAttendance;
  const upcomingCandidates = scenario.events
    .filter((other) => {
      if (other.id === event.id) return false;
      const a = state.assignments[other.id];
      if (!a || a.status === "cancelled" || a.status === "completed") return false;
      return other.priority < event.priority;
    })
    .sort((a, b) => a.priority - b.priority || a.expectedAttendance - b.expectedAttendance);

  for (const blocker of upcomingCandidates) {
    const blockerAssign = state.assignments[blocker.id];
    if (!blockerAssign.slotId || !blockerAssign.venueId) continue;
    if (state.completedSlotIds.has(blockerAssign.slotId)) continue;

    const venue = getVenueMap(scenario).get(blockerAssign.venueId);
    if (!venue || state.closedVenueIds.has(venue.id)) continue;
    if (event.requiresIndoor && !venue.indoor) continue;
    if (venue.capacity < attendance) continue;

    // Temporarily vacate blocker and see if BOTH blocker can move AND event can take its room
    const backup = { ...blockerAssign, volunteerIds: [...blockerAssign.volunteerIds] };
    state.assignments[blocker.id] = makeCancelledAssignment(blocker, "temp");

    const usedVols = getUsedVolunteersInSlot(
      state.assignments,
      backup.slotId!,
      event.id
    );
    const volsForEvent = pickVolunteersForSlot(
      scenario,
      event,
      backup.slotId!,
      state.unavailableVolunteerIds,
      usedVols
    );
    const costEvent = venue.rentalCost + event.operatingCost;
    const spendWithoutBoth = getTotalSpend(state.assignments, event.id);

    if (volsForEvent && spendWithoutBoth + costEvent <= state.availableBudget) {
      // Place high-priority event temporarily
      const placedOption: PlacementOption = {
        slotId: backup.slotId!,
        venue,
        volunteerIds: volsForEvent,
        score: 0,
      };
      state.assignments[event.id] = {
        eventId: event.id,
        slotId: placedOption.slotId,
        venueId: placedOption.venue.id,
        volunteerIds: placedOption.volunteerIds,
        status: "moved",
        venueCost: placedOption.venue.rentalCost,
        operatingCost: event.operatingCost,
        totalCost: costEvent,
      };

      const relocated = findBestPlacement(scenario, state, blocker, {
        preferSlotId: backup.slotId,
      });

      if (relocated) {
        // Restore blocker temp so caller commits cleanly
        state.assignments[blocker.id] = backup;
        return {
          placed: placedOption,
          bumpedEventId: blocker.id,
          bumpedTo: relocated,
        };
      }
    }

    // Roll back
    state.assignments[blocker.id] = backup;
    state.assignments[event.id] = makeCancelledAssignment(event, "temp");
  }

  return null;
}

function computeMetrics(
  scenario: CrisisScenario,
  state: WorkingState
): SnapshotMetrics {
  const venueById = getVenueMap(scenario);
  let completedCount = 0;
  let scheduledCount = 0;
  let movedCount = 0;
  let cancelledCount = 0;
  let totalSpend = 0;
  let completedSpend = 0;
  let upcomingSpend = 0;
  let attendeesServed = 0;
  let totalExpectedAttendees = 0;
  let totalStaffAssignments = 0;
  let utilizationSum = 0;
  let utilizationCount = 0;

  for (const event of scenario.events) {
    const att = state.eventAttendance[event.id] ?? event.expectedAttendance;
    totalExpectedAttendees += att;
    const a = state.assignments[event.id];
    if (!a || a.status === "cancelled") {
      cancelledCount++;
      continue;
    }
    totalSpend += a.totalCost;
    attendeesServed += att;
    totalStaffAssignments += a.volunteerIds.length;

    if (a.status === "completed") {
      completedCount++;
      completedSpend += a.totalCost;
    } else if (a.status === "moved") {
      movedCount++;
      upcomingSpend += a.totalCost;
    } else {
      scheduledCount++;
      upcomingSpend += a.totalCost;
    }

    const venue = a.venueId ? venueById.get(a.venueId) : undefined;
    if (venue && venue.capacity > 0) {
      utilizationSum += Math.min(1, att / venue.capacity);
      utilizationCount++;
    }
  }

  const unassignedVolunteersBySlot: Record<string, number> = {};
  const staffedVolunteersBySlot: Record<string, number> = {};
  let maxStaffedInAnySlot = 0;
  let peakUnassignedVolunteers = 0;

  for (const slot of scenario.slots) {
    const availableInSlot = scenario.volunteers.filter(
      (v) =>
        !state.unavailableVolunteerIds.has(v.id) &&
        v.availableSlots.includes(slot.id)
    );
    const assignedInSlot = getUsedVolunteersInSlot(state.assignments, slot.id);
    const staffed = assignedInSlot.size;
    const unassigned = Math.max(0, availableInSlot.length - staffed);

    staffedVolunteersBySlot[slot.id] = staffed;
    unassignedVolunteersBySlot[slot.id] = unassigned;
    if (staffed > maxStaffedInAnySlot) maxStaffedInAnySlot = staffed;
    if (unassigned > peakUnassignedVolunteers) {
      peakUnassignedVolunteers = unassigned;
    }
  }

  const activeCount = completedCount + scheduledCount + movedCount;
  const remainingFunds = state.availableBudget - totalSpend;
  const budgetUtilizationPct =
    state.availableBudget > 0
      ? Math.round((totalSpend / state.availableBudget) * 1000) / 10
      : 0;
  const attendanceServedPct =
    totalExpectedAttendees > 0
      ? Math.round((attendeesServed / totalExpectedAttendees) * 1000) / 10
      : 0;

  return {
    totalEvents: scenario.events.length,
    completedCount,
    scheduledCount,
    movedCount,
    activeCount,
    cancelledCount,
    totalSpend,
    completedSpend,
    upcomingSpend,
    remainingFunds,
    budgetUtilizationPct,
    attendeesServed,
    totalExpectedAttendees,
    attendanceServedPct,
    totalVolunteers: scenario.volunteers.length,
    availableVolunteersCount:
      scenario.volunteers.length - state.unavailableVolunteerIds.size,
    maxStaffedInAnySlot,
    peakUnassignedVolunteers,
    totalStaffAssignments,
    unassignedVolunteersBySlot,
    staffedVolunteersBySlot,
    avgVenueUtilizationPct:
      utilizationCount > 0
        ? Math.round((utilizationSum / utilizationCount) * 1000) / 10
        : 0,
  };
}

function buildChangeLog(
  scenario: CrisisScenario,
  prevAssignments: Record<string, Assignment> | null,
  nextAssignments: Record<string, Assignment>,
  reasonsByEvent: Record<string, string>
): ChangeLogEntry[] {
  const venueById = getVenueMap(scenario);
  const slotById = getSlotMap(scenario);
  const entries: ChangeLogEntry[] = [];

  for (const event of scenario.events) {
    const prev = prevAssignments?.[event.id] ?? null;
    const next = nextAssignments[event.id];

    if (!prev) {
      entries.push({
        eventId: event.id,
        eventTitle: event.title,
        action: next.status === "cancelled" ? "cancelled" : "scheduled",
        from: null,
        to: {
          slotId: next.slotId,
          venueId: next.venueId,
          staffCount: next.volunteerIds.length,
          cost: next.totalCost,
        },
        costDelta: next.totalCost,
        reason:
          reasonsByEvent[event.id] ??
          next.changeReason ??
          (next.status === "cancelled"
            ? "Could not satisfy all requirements within initial constraints."
            : `Assigned to ${venueById.get(next.venueId ?? "")?.name ?? next.venueId} (${slotById.get(next.slotId ?? "")?.shortLabel ?? next.slotId}).`),
      });
      continue;
    }

    const slotChanged = prev.slotId !== next.slotId;
    const venueChanged = prev.venueId !== next.venueId;
    const staffChanged =
      prev.volunteerIds.join(",") !== next.volunteerIds.join(",");
    const statusChanged = prev.status !== next.status;

    if (!slotChanged && !venueChanged && !staffChanged && !statusChanged) {
      continue;
    }

    let action: ChangeAction = "kept";
    if (prev.status !== "completed" && next.status === "completed") {
      action = "locked_completed";
    } else if (prev.status !== "cancelled" && next.status === "cancelled") {
      action = "cancelled";
    } else if (prev.status === "cancelled" && next.status !== "cancelled") {
      action = "restored";
    } else if (slotChanged) {
      action = "moved";
    } else if (venueChanged) {
      action = next.totalCost < prev.totalCost ? "downgraded" : "venue_swapped";
    } else if (staffChanged) {
      action = "restaffed";
    }

    const costDelta = next.totalCost - prev.totalCost;
    const prevVenueName = prev.venueId
      ? venueById.get(prev.venueId)?.name ?? prev.venueId
      : "—";
    const nextVenueName = next.venueId
      ? venueById.get(next.venueId)?.name ?? next.venueId
      : "—";
    const prevSlotLabel = prev.slotId
      ? slotById.get(prev.slotId)?.shortLabel ?? prev.slotId
      : "—";
    const nextSlotLabel = next.slotId
      ? slotById.get(next.slotId)?.shortLabel ?? next.slotId
      : "—";

    const fallbackReason =
      action === "locked_completed"
        ? `Session concluded in ${prevSlotLabel}; locked permanently.`
        : action === "downgraded"
          ? `Downgraded venue from ${prevVenueName} to ${nextVenueName} to save ${formatINR(Math.abs(costDelta))}.`
          : action === "venue_swapped"
            ? `Swapped room from ${prevVenueName} to ${nextVenueName} in ${nextSlotLabel}.`
            : action === "moved"
              ? `Rescheduled from ${prevSlotLabel} (${prevVenueName}) to ${nextSlotLabel} (${nextVenueName}).`
              : action === "restaffed"
                ? `Updated volunteer roster (${next.volunteerIds.length} assigned) to resolve shift change.`
                : action === "restored"
                  ? `Restored into ${nextVenueName} (${nextSlotLabel}) using freed capacity/budget.`
                  : `Cancelled (${next.changeReason ?? "constraints unsatisfied"}).`;

    entries.push({
      eventId: event.id,
      eventTitle: event.title,
      action,
      from: {
        slotId: prev.slotId,
        venueId: prev.venueId,
        staffCount: prev.volunteerIds.length,
        cost: prev.totalCost,
      },
      to: {
        slotId: next.slotId,
        venueId: next.venueId,
        staffCount: next.volunteerIds.length,
        cost: next.totalCost,
      },
      costDelta,
      reason: reasonsByEvent[event.id] ?? next.changeReason ?? fallbackReason,
    });
  }

  // Sort impactful actions first
  const priorityOrder: Record<ChangeAction, number> = {
    cancelled: 0,
    moved: 1,
    venue_swapped: 2,
    downgraded: 3,
    restaffed: 4,
    restored: 5,
    locked_completed: 6,
    scheduled: 7,
    kept: 8,
  };
  entries.sort(
    (a, b) =>
      priorityOrder[a.action] - priorityOrder[b.action] ||
      a.eventId.localeCompare(b.eventId)
  );

  return entries;
}

function buildImpactSummary(
  changeLog: ChangeLogEntry[],
  prevMetrics: SnapshotMetrics | null,
  nextMetrics: SnapshotMetrics,
  prevBudget: number,
  nextBudget: number
): ImpactSummary {
  const eventsLocked = changeLog.filter((c) => c.action === "locked_completed").length;
  const eventsMoved = changeLog.filter((c) => c.action === "moved").length;
  const eventsSwapped = changeLog.filter((c) => c.action === "venue_swapped").length;
  const eventsDowngraded = changeLog.filter((c) => c.action === "downgraded").length;
  const eventsCancelled = changeLog.filter((c) => c.action === "cancelled").length;
  const eventsRestored = changeLog.filter((c) => c.action === "restored").length;

  const spendDelta = prevMetrics ? nextMetrics.totalSpend - prevMetrics.totalSpend : nextMetrics.totalSpend;
  const budgetDelta = nextBudget - prevBudget;
  const attendeesDelta = prevMetrics
    ? nextMetrics.attendeesServed - prevMetrics.attendeesServed
    : nextMetrics.attendeesServed;

  const parts: string[] = [];
  if (eventsLocked > 0) parts.push(`${eventsLocked} locked`);
  if (eventsSwapped > 0) parts.push(`${eventsSwapped} room swap${eventsSwapped > 1 ? "s" : ""}`);
  if (eventsDowngraded > 0) parts.push(`${eventsDowngraded} downgrade${eventsDowngraded > 1 ? "s" : ""}`);
  if (eventsMoved > 0) parts.push(`${eventsMoved} rescheduled`);
  if (eventsRestored > 0) parts.push(`${eventsRestored} restored`);
  if (eventsCancelled > 0) parts.push(`${eventsCancelled} cancelled`);

  const headline =
    !prevMetrics
      ? `Initial plan feasible: ${nextMetrics.activeCount}/${nextMetrics.totalEvents} events scheduled within ${formatINR(nextBudget)}.`
      : parts.length > 0
        ? parts.join(" · ")
        : "No schedule changes required — all constraints remained satisfied.";

  return {
    headline,
    eventsLocked,
    eventsMoved,
    eventsSwapped,
    eventsDowngraded,
    eventsCancelled,
    eventsRestored,
    spendDelta,
    budgetDelta,
    attendeesDelta,
  };
}

function tryRestoreCancelledEvents(
  scenario: CrisisScenario,
  state: WorkingState,
  reasonsByEvent: Record<string, string>,
  triggerLabel: string
) {
  const cancelledCandidates = scenario.events
    .filter((e) => {
      const a = state.assignments[e.id];
      return a && a.status === "cancelled" && !a.cancelledBySpeaker;
    })
    .sort((a, b) => b.priority - a.priority || b.expectedAttendance - a.expectedAttendance);

  const venueById = getVenueMap(scenario);
  const slotById = getSlotMap(scenario);

  for (const event of cancelledCandidates) {
    const placement = findBestPlacement(scenario, state, event);
    if (placement) {
      const totalCost = placement.venue.rentalCost + event.operatingCost;
      const reason = `Restored into ${placement.venue.name} (${placement.venue.capacity} seats, ${slotById.get(placement.slotId)?.shortLabel}) — ${triggerLabel}.`;
      state.assignments[event.id] = {
        eventId: event.id,
        slotId: placement.slotId,
        venueId: placement.venue.id,
        volunteerIds: placement.volunteerIds,
        status: "moved",
        venueCost: placement.venue.rentalCost,
        operatingCost: event.operatingCost,
        totalCost,
        changeReason: reason,
      };
      reasonsByEvent[event.id] = reason;
      void venueById;
    }
  }
}

export function solveInitialSnapshot(scenario: CrisisScenario): ScheduleSnapshot {
  const attendanceMap: Record<string, number> = {};
  for (const e of scenario.events) {
    attendanceMap[e.id] = e.expectedAttendance;
  }

  const state: WorkingState = {
    availableBudget: scenario.initialBudget,
    closedVenueIds: new Set<string>(),
    completedSlotIds: new Set<string>(),
    unavailableVolunteerIds: new Set<string>(),
    eventAttendance: attendanceMap,
    assignments: {},
  };

  // Prioritize flagship/high-priority, then larger crowds so big events secure adequate halls
  const orderedEvents = [...scenario.events].sort(
    (a, b) =>
      b.priority - a.priority ||
      b.expectedAttendance - a.expectedAttendance ||
      a.operatingCost - b.operatingCost
  );

  const reasonsByEvent: Record<string, string> = {};
  const venueById = getVenueMap(scenario);
  const slotById = getSlotMap(scenario);

  for (const event of orderedEvents) {
    const placement = findBestPlacement(scenario, state, event, {
      preferSlotId: event.preferredSlotId,
    });
    if (placement) {
      const totalCost = placement.venue.rentalCost + event.operatingCost;
      state.assignments[event.id] = {
        eventId: event.id,
        slotId: placement.slotId,
        venueId: placement.venue.id,
        volunteerIds: placement.volunteerIds,
        status: "scheduled",
        venueCost: placement.venue.rentalCost,
        operatingCost: event.operatingCost,
        totalCost,
      };
      reasonsByEvent[event.id] =
        `Baseline: ${placement.venue.name} (${placement.venue.capacity} seats for ${event.expectedAttendance}), ${slotById.get(placement.slotId)?.shortLabel}, ${event.minStaff} staff.`;
    } else {
      const reason = diagnosePlacementFailure(scenario, state, event);
      state.assignments[event.id] = makeCancelledAssignment(event, reason);
      reasonsByEvent[event.id] = reason;
    }
  }

  // Second pass: attempt bump-and-place for any unplaced higher-priority event
  for (const event of orderedEvents) {
    if (state.assignments[event.id].status !== "cancelled") continue;
    const bump = tryBumpAndPlace(scenario, state, event);
    if (bump) {
      const bumpedEvent = getEventMap(scenario).get(bump.bumpedEventId)!;
      state.assignments[event.id] = {
        eventId: event.id,
        slotId: bump.placed.slotId,
        venueId: bump.placed.venue.id,
        volunteerIds: bump.placed.volunteerIds,
        status: "scheduled",
        venueCost: bump.placed.venue.rentalCost,
        operatingCost: event.operatingCost,
        totalCost: bump.placed.venue.rentalCost + event.operatingCost,
      };
      state.assignments[bumpedEvent.id] = {
        eventId: bumpedEvent.id,
        slotId: bump.bumpedTo.slotId,
        venueId: bump.bumpedTo.venue.id,
        volunteerIds: bump.bumpedTo.volunteerIds,
        status: "scheduled",
        venueCost: bump.bumpedTo.venue.rentalCost,
        operatingCost: bumpedEvent.operatingCost,
        totalCost: bump.bumpedTo.venue.rentalCost + bumpedEvent.operatingCost,
      };
      reasonsByEvent[event.id] =
        `Scheduled in ${bump.placed.venue.name} (${venueById.get(bump.placed.venue.id)?.capacity} seats) by relocating lower-priority ${bumpedEvent.id}.`;
      reasonsByEvent[bumpedEvent.id] =
        `Relocated to ${bump.bumpedTo.venue.name} (${slotById.get(bump.bumpedTo.slotId)?.shortLabel}) to fit higher-priority ${event.id}.`;
    }
  }

  const metrics = computeMetrics(scenario, state);
  const validation = validateSchedule({
    scenario,
    assignments: state.assignments,
    availableBudget: state.availableBudget,
    closedVenueIds: [...state.closedVenueIds],
    unavailableVolunteerIds: [...state.unavailableVolunteerIds],
    eventAttendance: state.eventAttendance,
  });
  const changeLog = buildChangeLog(scenario, null, state.assignments, reasonsByEvent);
  const impactSummary = buildImpactSummary(
    changeLog,
    null,
    metrics,
    scenario.initialBudget,
    state.availableBudget
  );

  return {
    stepIndex: 0,
    label: "Baseline Plan",
    update: null,
    availableBudget: state.availableBudget,
    closedVenueIds: [],
    completedSlotIds: [],
    unavailableVolunteerIds: [],
    eventAttendance: { ...state.eventAttendance },
    assignments: cloneAssignments(state.assignments),
    metrics,
    changeLog,
    impactSummary,
    validation,
  };
}

export function applyDisruptionUpdate(
  scenario: CrisisScenario,
  prevSnapshot: ScheduleSnapshot,
  update: DisruptionUpdate
): ScheduleSnapshot {
  const venueById = getVenueMap(scenario);
  const slotById = getSlotMap(scenario);
  const eventById = getEventMap(scenario);

  const state: WorkingState = {
    availableBudget: prevSnapshot.availableBudget,
    closedVenueIds: new Set(prevSnapshot.closedVenueIds),
    completedSlotIds: new Set(prevSnapshot.completedSlotIds),
    unavailableVolunteerIds: new Set(prevSnapshot.unavailableVolunteerIds),
    eventAttendance: { ...prevSnapshot.eventAttendance },
    assignments: cloneAssignments(prevSnapshot.assignments),
  };

  const reasonsByEvent: Record<string, string> = {};
  const repairQueue = new Set<string>();
  const rejectedSmallerVenueNotes = new Map<string, string>();

  switch (update.type) {
    case "event_complete": {
      state.completedSlotIds.add(update.slotId);
      const slotLabel = slotById.get(update.slotId)?.shortLabel ?? update.slotId;
      for (const a of Object.values(state.assignments)) {
        if (a.slotId === update.slotId && a.status !== "cancelled") {
          a.status = "completed";
          a.changeReason = `Completed in ${slotLabel}; locked and excluded from future changes.`;
          reasonsByEvent[a.eventId] = a.changeReason;
        }
      }
      break;
    }

    case "speaker_cancel": {
      const event = eventById.get(update.eventId);
      if (event) {
        const current = state.assignments[event.id];
        if (current && current.status !== "completed" && current.status !== "cancelled") {
          const reason = `Speaker ${update.speakerName ?? event.speakerName ?? "guest"} cancelled with no substitute available; freed ${formatINR(current.totalCost)} and ${current.volunteerIds.length} volunteers.`;
          state.assignments[event.id] = makeCancelledAssignment(event, reason, true);
          reasonsByEvent[event.id] = reason;
          // Freed budget/rooms can recover previously cancelled events!
          tryRestoreCancelledEvents(
            scenario,
            state,
            reasonsByEvent,
            `freed resources after ${event.id} speaker cancellation`
          );
        }
      }
      break;
    }

    case "venue_close": {
      for (const vId of update.venueIds) {
        state.closedVenueIds.add(vId);
      }
      const closedNames = update.venueIds
        .map((id) => venueById.get(id)?.name ?? id)
        .join(", ");

      for (const a of Object.values(state.assignments)) {
        if (
          a.status !== "cancelled" &&
          a.status !== "completed" &&
          a.venueId &&
          update.venueIds.includes(a.venueId)
        ) {
          const ev = eventById.get(a.eventId);
          if (!ev) continue;
          const att = state.eventAttendance[ev.id] ?? ev.expectedAttendance;
          // Note any smaller open venues in the same slot so explanations are razor-sharp
          if (a.slotId) {
            const usedVenues = getUsedVenuesInSlot(state.assignments, a.slotId, ev.id);
            const tooSmall = scenario.venues.filter(
              (v) =>
                !state.closedVenueIds.has(v.id) &&
                !usedVenues.has(v.id) &&
                v.capacity < att
            );
            if (tooSmall.length > 0) {
              const sample = tooSmall.sort((x, y) => y.capacity - x.capacity)[0];
              rejectedSmallerVenueNotes.set(
                ev.id,
                `${sample.name} (${sample.capacity} seats) rejected — below ${att} required`
              );
            }
          }
          repairQueue.add(ev.id);
          reasonsByEvent[ev.id] = `Displaced by closure of ${closedNames} (${update.reason}).`;
        }
      }
      break;
    }

    case "sponsor_withdraw": {
      state.availableBudget = Math.max(
        0,
        state.availableBudget - update.amountCut
      );
      break;
    }

    case "volunteer_drop": {
      const newlyUnavailable: Volunteer[] = [];
      if (update.volunteerIds && update.volunteerIds.length > 0) {
        for (const vId of update.volunteerIds) {
          if (!state.unavailableVolunteerIds.has(vId)) {
            state.unavailableVolunteerIds.add(vId);
            const vol = scenario.volunteers.find((v) => v.id === vId);
            if (vol) newlyUnavailable.push(vol);
          }
        }
      } else {
        const dropCount = update.count ?? 5;
        // Deterministically pick active upcoming volunteers first so the disruption tests real reallocation
        const activeUpcomingVolIds = new Set<string>();
        for (const a of Object.values(state.assignments)) {
          if (a.status === "completed" || a.status === "cancelled") continue;
          for (const vId of a.volunteerIds) activeUpcomingVolIds.add(vId);
        }
        const candidates = scenario.volunteers
          .filter((v) => !state.unavailableVolunteerIds.has(v.id))
          .sort((a, b) => {
            const aActive = activeUpcomingVolIds.has(a.id) ? 0 : 1;
            const bActive = activeUpcomingVolIds.has(b.id) ? 0 : 1;
            if (aActive !== bActive) return aActive - bActive;
            return b.id.localeCompare(a.id);
          });
        for (const vol of candidates.slice(0, dropCount)) {
          state.unavailableVolunteerIds.add(vol.id);
          newlyUnavailable.push(vol);
        }
      }

      const dropSet = new Set(newlyUnavailable.map((v) => v.id));

      // First try silent same-slot replacement from reserve pool
      for (const a of Object.values(state.assignments)) {
        if (a.status === "cancelled" || a.status === "completed" || !a.slotId) {
          continue;
        }
        const missing = a.volunteerIds.filter((vId) => dropSet.has(vId));
        if (missing.length === 0) continue;

        const kept = a.volunteerIds.filter((vId) => !dropSet.has(vId));
        const ev = eventById.get(a.eventId)!;
        const usedVols = getUsedVolunteersInSlot(state.assignments, a.slotId, ev.id);
        for (const k of kept) usedVols.add(k);

        const replacements = scenario.volunteers
          .filter(
            (v) =>
              !state.unavailableVolunteerIds.has(v.id) &&
              !usedVols.has(v.id) &&
              v.availableSlots.includes(a.slotId!)
          )
          .slice(0, ev.minStaff - kept.length)
          .map((v) => v.id);

        if (kept.length + replacements.length >= ev.minStaff) {
          a.volunteerIds = [...kept, ...replacements];
          a.changeReason = `Backfilled ${missing.length} unavailable volunteer(s) from reserve pool (${update.reason}).`;
          reasonsByEvent[ev.id] = a.changeReason;
        } else {
          repairQueue.add(ev.id);
          reasonsByEvent[ev.id] =
            `Short ${ev.minStaff - (kept.length + replacements.length)} volunteer(s) in ${slotById.get(a.slotId)?.shortLabel} after drop (${update.reason}).`;
        }
      }
      break;
    }

    case "attendance_surge": {
      const ev = eventById.get(update.eventId);
      if (ev) {
        const prevAtt = state.eventAttendance[ev.id] ?? ev.expectedAttendance;
        state.eventAttendance[ev.id] = update.newAttendance;
        const current = state.assignments[ev.id];
        if (current && current.status !== "completed" && current.status !== "cancelled") {
          const currentVenue = current.venueId
            ? venueById.get(current.venueId)
            : undefined;
          if (!currentVenue || currentVenue.capacity < update.newAttendance) {
            rejectedSmallerVenueNotes.set(
              ev.id,
              `${currentVenue?.name ?? "current room"} (${currentVenue?.capacity ?? 0} seats) too small after surge from ${prevAtt} to ${update.newAttendance}`
            );
            repairQueue.add(ev.id);
            reasonsByEvent[ev.id] =
              `Attendance surged from ${prevAtt} to ${update.newAttendance} (${update.reason}).`;
          }
        }
      }
      break;
    }

    case "venue_reopen": {
      for (const vId of update.venueIds) {
        state.closedVenueIds.delete(vId);
      }
      tryRestoreCancelledEvents(
        scenario,
        state,
        reasonsByEvent,
        `venue reopened (${update.venueIds.map((id) => venueById.get(id)?.name ?? id).join(", ")})`
      );
      break;
    }

    case "budget_boost": {
      state.availableBudget += update.amountAdd;
      tryRestoreCancelledEvents(
        scenario,
        state,
        reasonsByEvent,
        `added ${formatINR(update.amountAdd)} funding`
      );
      break;
    }
  }

  // Repair Step A: Remove queued events from current slot/venue so they don't self-block,
  // while saving their previous details for accurate diffs & explanations.
  const displacedInfo = new Map<
    string,
    { prevSlotId: string | null; prevVenueId: string | null; prevVols: string[] }
  >();
  for (const eventId of repairQueue) {
    const a = state.assignments[eventId];
    displacedInfo.set(eventId, {
      prevSlotId: a.slotId,
      prevVenueId: a.venueId,
      prevVols: [...a.volunteerIds],
    });
    const ev = eventById.get(eventId)!;
    state.assignments[eventId] = makeCancelledAssignment(ev, "Awaiting relocation");
  }

  // Repair Step B: Re-place queued events in strict priority order
  const orderedRepair = [...repairQueue]
    .map((id) => eventById.get(id)!)
    .sort(
      (a, b) =>
        b.priority - a.priority ||
        (state.eventAttendance[b.id] ?? b.expectedAttendance) -
          (state.eventAttendance[a.id] ?? a.expectedAttendance)
    );

  for (const event of orderedRepair) {
    const prev = displacedInfo.get(event.id)!;
    const att = state.eventAttendance[event.id] ?? event.expectedAttendance;
    const note = rejectedSmallerVenueNotes.get(event.id);
    const placement = findBestPlacement(scenario, state, event, {
      preferSlotId: prev.prevSlotId,
      reuseVolunteersIfSameSlot: prev.prevVols,
    });

    if (placement) {
      const totalCost = placement.venue.rentalCost + event.operatingCost;
      const movedSlot = placement.slotId !== prev.prevSlotId;
      const prevVenueName = prev.prevVenueId
        ? venueById.get(prev.prevVenueId)?.name ?? prev.prevVenueId
        : "unassigned";
      const prevSlotLabel = prev.prevSlotId
        ? slotById.get(prev.prevSlotId)?.shortLabel ?? prev.prevSlotId
        : "";
      const nextSlotLabel = slotById.get(placement.slotId)?.shortLabel ?? placement.slotId;
      const noteSuffix = note ? ` (${note}).` : ".";
      const explanation = movedSlot
        ? `Moved from ${prevSlotLabel} · ${prevVenueName} to ${nextSlotLabel} · ${placement.venue.name} (${placement.venue.capacity} seats for ${att})${noteSuffix}`
        : `Reassigned in ${nextSlotLabel} from ${prevVenueName} to ${placement.venue.name} (${placement.venue.capacity} seats for ${att}, ${formatINR(totalCost)})${noteSuffix}`;

      state.assignments[event.id] = {
        eventId: event.id,
        slotId: placement.slotId,
        venueId: placement.venue.id,
        volunteerIds: placement.volunteerIds,
        status: "moved",
        venueCost: placement.venue.rentalCost,
        operatingCost: event.operatingCost,
        totalCost,
        changeReason: explanation,
        movedFrom:
          prev.prevSlotId && prev.prevVenueId
            ? { slotId: prev.prevSlotId, venueId: prev.prevVenueId }
            : undefined,
      };
      reasonsByEvent[event.id] = explanation;
      continue;
    }

    // Try bumping a lower-priority event if budget allows
    const bump = tryBumpAndPlace(scenario, state, event);
    if (bump) {
      const bumpedEvent = eventById.get(bump.bumpedEventId)!;
      const prevBumped = state.assignments[bumpedEvent.id];
      const noteSuffix = note ? ` (${note}).` : ".";
      state.assignments[event.id] = {
        eventId: event.id,
        slotId: bump.placed.slotId,
        venueId: bump.placed.venue.id,
        volunteerIds: bump.placed.volunteerIds,
        status: "moved",
        venueCost: bump.placed.venue.rentalCost,
        operatingCost: event.operatingCost,
        totalCost: bump.placed.venue.rentalCost + event.operatingCost,
        changeReason: `Moved to ${bump.placed.venue.name} (${bump.placed.venue.capacity} seats) by relocating lower-priority ${bumpedEvent.id}${noteSuffix}`,
        movedFrom:
          prev.prevSlotId && prev.prevVenueId
            ? { slotId: prev.prevSlotId, venueId: prev.prevVenueId }
            : undefined,
      };
      reasonsByEvent[event.id] = state.assignments[event.id].changeReason!;

      state.assignments[bumpedEvent.id] = {
        eventId: bumpedEvent.id,
        slotId: bump.bumpedTo.slotId,
        venueId: bump.bumpedTo.venue.id,
        volunteerIds: bump.bumpedTo.volunteerIds,
        status: "moved",
        venueCost: bump.bumpedTo.venue.rentalCost,
        operatingCost: bumpedEvent.operatingCost,
        totalCost: bump.bumpedTo.venue.rentalCost + bumpedEvent.operatingCost,
        changeReason: `Relocated from ${venueById.get(prevBumped.venueId ?? "")?.name} to ${bump.bumpedTo.venue.name} to make room for higher-priority ${event.id}.`,
        movedFrom:
          prevBumped.slotId && prevBumped.venueId
            ? { slotId: prevBumped.slotId, venueId: prevBumped.venueId }
            : undefined,
      };
      reasonsByEvent[bumpedEvent.id] = state.assignments[bumpedEvent.id].changeReason!;
      continue;
    }

    // Try shedding a strictly lower-priority event if budget is the only blocker
    const remainingBefore =
      state.availableBudget - getTotalSpend(state.assignments, event.id);
    const unconstrained = findBestPlacement(scenario, state, event, {
      preferSlotId: prev.prevSlotId,
      reuseVolunteersIfSameSlot: prev.prevVols,
      strictMaxBudget: false,
    });
    if (unconstrained) {
      const neededCost = unconstrained.venue.rentalCost + event.operatingCost;
      const deficit = neededCost - remainingBefore;
      if (deficit > 0) {
        const sacrificable = scenario.events
          .filter((other) => {
            if (other.id === event.id || other.priority >= event.priority) {
              return false;
            }
            const oa = state.assignments[other.id];
            return oa && oa.status !== "cancelled" && oa.status !== "completed";
          })
          .sort(
            (a, b) =>
              a.priority - b.priority ||
              state.assignments[b.id].totalCost -
                state.assignments[a.id].totalCost
          );

        const toCancel: FestEvent[] = [];
        let freed = 0;
        for (const cand of sacrificable) {
          toCancel.push(cand);
          freed += state.assignments[cand.id].totalCost;
          if (freed >= deficit) break;
        }

        if (freed >= deficit && toCancel.length > 0) {
          const backups = new Map(
            toCancel.map((c) => [c.id, { ...state.assignments[c.id] }])
          );
          for (const c of toCancel) {
            const cReason = `Cancelled to free ${formatINR(state.assignments[c.id].totalCost)} for higher-priority ${event.id} (P${event.priority}).`;
            state.assignments[c.id] = makeCancelledAssignment(c, cReason);
            reasonsByEvent[c.id] = cReason;
          }
          const retry = findBestPlacement(scenario, state, event, {
            preferSlotId: prev.prevSlotId,
            reuseVolunteersIfSameSlot: prev.prevVols,
          });
          if (retry) {
            const totalCost = retry.venue.rentalCost + event.operatingCost;
            const prevVenueName = prev.prevVenueId
              ? venueById.get(prev.prevVenueId)?.name ?? prev.prevVenueId
              : "unassigned";
            const explanation = `Upgraded from ${prevVenueName} to ${retry.venue.name} (${retry.venue.capacity} seats for ${att}) by reallocating budget from ${toCancel.map((c) => c.id).join(", ")}${note ? ` (${note}).` : "."}`;
            state.assignments[event.id] = {
              eventId: event.id,
              slotId: retry.slotId,
              venueId: retry.venue.id,
              volunteerIds: retry.volunteerIds,
              status: "moved",
              venueCost: retry.venue.rentalCost,
              operatingCost: event.operatingCost,
              totalCost,
              changeReason: explanation,
              movedFrom:
                prev.prevSlotId && prev.prevVenueId
                  ? { slotId: prev.prevSlotId, venueId: prev.prevVenueId }
                  : undefined,
            };
            reasonsByEvent[event.id] = explanation;
            continue;
          }
          // Roll back if re-placement still failed
          for (const [id, backup] of backups.entries()) {
            state.assignments[id] = backup;
            delete reasonsByEvent[id];
          }
        }
      }
    }

    // Last resort: cancel with concrete diagnostic reason
    const failReason = `${diagnosePlacementFailure(
      scenario,
      state,
      event,
      update.type === "venue_close" ? update.venueIds : undefined
    )}${note ? ` ${note}.` : ""}`;
    state.assignments[event.id] = makeCancelledAssignment(event, failReason);
    reasonsByEvent[event.id] = failReason;
  }

  // Repair Step C: Strict Budget Enforcement (if totalSpend > availableBudget)
  if (getTotalSpend(state.assignments) > state.availableBudget) {
    // Pass 1: Cheaper venue downgrades before cancelling ANY event!
    let improved = true;
    while (improved && getTotalSpend(state.assignments) > state.availableBudget) {
      improved = false;
      let bestSaving = 0;
      let bestMove: {
        event: FestEvent;
        slotId: string;
        venue: Venue;
        volunteerIds: string[];
      } | null = null;

      for (const ev of scenario.events) {
        const a = state.assignments[ev.id];
        if (!a || a.status === "cancelled" || a.status === "completed" || !a.slotId) {
          continue;
        }
        const att = state.eventAttendance[ev.id] ?? ev.expectedAttendance;
        const usedVenues = getUsedVenuesInSlot(state.assignments, a.slotId, ev.id);

        for (const v of scenario.venues) {
          if (state.closedVenueIds.has(v.id)) continue;
          if (usedVenues.has(v.id)) continue;
          if (ev.requiresIndoor && !v.indoor) continue;
          if (v.capacity < att) continue;
          const saving = a.venueCost - v.rentalCost;
          if (saving > bestSaving) {
            bestSaving = saving;
            bestMove = {
              event: ev,
              slotId: a.slotId,
              venue: v,
              volunteerIds: a.volunteerIds,
            };
          }
        }
      }

      if (bestMove && bestSaving > 0) {
        const prev = state.assignments[bestMove.event.id];
        const prevVenueName = prev.venueId
          ? venueById.get(prev.venueId)?.name ?? prev.venueId
          : "previous venue";
        const totalCost = bestMove.venue.rentalCost + bestMove.event.operatingCost;
        const reason = `Downgraded from ${prevVenueName} to ${bestMove.venue.name} (${bestMove.venue.capacity} seats) to save ${formatINR(bestSaving)} under revised ${formatINR(state.availableBudget)} budget.`;
        state.assignments[bestMove.event.id] = {
          ...prev,
          venueId: bestMove.venue.id,
          venueCost: bestMove.venue.rentalCost,
          totalCost,
          status: "moved",
          changeReason: reason,
          movedFrom:
            prev.movedFrom ??
            (prev.slotId && prev.venueId
              ? { slotId: prev.slotId, venueId: prev.venueId }
              : undefined),
        };
        reasonsByEvent[bestMove.event.id] = reason;
        improved = true;
      }
    }

    // Pass 2: Cancel lowest-priority, highest-cost-per-priority upcoming events until within budget
    while (getTotalSpend(state.assignments) > state.availableBudget) {
      const deficit = getTotalSpend(state.assignments) - state.availableBudget;
      const trimmable = scenario.events
        .filter((ev) => {
          const a = state.assignments[ev.id];
          return a && a.status !== "cancelled" && a.status !== "completed";
        })
        .sort((a, b) => {
          if (a.priority !== b.priority) return a.priority - b.priority;
          const aCost = state.assignments[a.id].totalCost;
          const bCost = state.assignments[b.id].totalCost;
          if (bCost !== aCost) return bCost - aCost;
          const aAtt = state.eventAttendance[a.id] ?? a.expectedAttendance;
          const bAtt = state.eventAttendance[b.id] ?? b.expectedAttendance;
          return aAtt - bAtt;
        });

      if (trimmable.length === 0) break;
      const victim = trimmable[0];
      const victimCost = state.assignments[victim.id].totalCost;
      const reason = `Cancelled to close ${formatINR(deficit)} budget deficit (revised cap ${formatINR(state.availableBudget)}); lowest priority (P${victim.priority}) freeing ${formatINR(victimCost)}.`;
      state.assignments[victim.id] = makeCancelledAssignment(victim, reason);
      reasonsByEvent[victim.id] = reason;
    }

    // Pass 3: If cancelling freed enough slack, see if a higher-value cancelled event fits back in
    if (getTotalSpend(state.assignments) <= state.availableBudget) {
      tryRestoreCancelledEvents(
        scenario,
        state,
        reasonsByEvent,
        "budget rebalancing freed affordable capacity"
      );
    }
  }

  const metrics = computeMetrics(scenario, state);
  const validation = validateSchedule({
    scenario,
    assignments: state.assignments,
    availableBudget: state.availableBudget,
    closedVenueIds: [...state.closedVenueIds],
    unavailableVolunteerIds: [...state.unavailableVolunteerIds],
    eventAttendance: state.eventAttendance,
    previousAssignments: prevSnapshot.assignments,
  });

  const changeLog = buildChangeLog(
    scenario,
    prevSnapshot.assignments,
    state.assignments,
    reasonsByEvent
  );
  const impactSummary = buildImpactSummary(
    changeLog,
    prevSnapshot.metrics,
    metrics,
    prevSnapshot.availableBudget,
    state.availableBudget
  );

  return {
    stepIndex: prevSnapshot.stepIndex + 1,
    label: update.title,
    update,
    availableBudget: state.availableBudget,
    closedVenueIds: [...state.closedVenueIds],
    completedSlotIds: [...state.completedSlotIds],
    unavailableVolunteerIds: [...state.unavailableVolunteerIds],
    eventAttendance: { ...state.eventAttendance },
    assignments: cloneAssignments(state.assignments),
    metrics,
    changeLog,
    impactSummary,
    validation,
  };
}

export function runFullSimulation(
  scenario: CrisisScenario,
  updates: DisruptionUpdate[] = scenario.defaultUpdates
): SimulationResult {
  const start = performance.now();
  const ordered = [...updates].sort((a, b) => a.order - b.order);
  const snapshots: ScheduleSnapshot[] = [];

  const initial = solveInitialSnapshot(scenario);
  snapshots.push(initial);

  let current = initial;
  for (const update of ordered) {
    current = applyDisruptionUpdate(scenario, current, update);
    snapshots.push(current);
  }

  const solveDurationMs = Math.round((performance.now() - start) * 100) / 100;

  return {
    scenarioId: scenario.id,
    festivalName: scenario.festivalName,
    initialBudget: scenario.initialBudget,
    finalBudget: current.availableBudget,
    snapshots,
    solveDurationMs,
  };
}
