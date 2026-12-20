import {
  Assignment,
  CrisisScenario,
  FestEvent,
  ScheduleSnapshot,
  ValidationCheck,
  ValidationResult,
  ValidationViolation,
  Venue,
  Volunteer,
} from "./types";
import { formatINR } from "./format";

export interface ValidationInput {
  scenario: CrisisScenario;
  assignments: Record<string, Assignment>;
  availableBudget: number;
  closedVenueIds: string[];
  unavailableVolunteerIds: string[];
  eventAttendance: Record<string, number>;
  previousAssignments?: Record<string, Assignment> | null;
}

export function validateSchedule(input: ValidationInput): ValidationResult {
  const {
    scenario,
    assignments,
    availableBudget,
    closedVenueIds,
    unavailableVolunteerIds,
    eventAttendance,
    previousAssignments,
  } = input;

  const violations: ValidationViolation[] = [];
  const closedSet = new Set(closedVenueIds);
  const unavailableVolSet = new Set(unavailableVolunteerIds);

  const venueById = new Map<string, Venue>(scenario.venues.map((v) => [v.id, v]));
  const slotIds = new Set(scenario.slots.map((s) => s.id));
  const volunteerById = new Map<string, Volunteer>(
    scenario.volunteers.map((v) => [v.id, v])
  );
  const eventById = new Map<string, FestEvent>(scenario.events.map((e) => [e.id, e]));

  const venueBookings = new Map<string, string>(); // `${slotId}::${venueId}` -> eventId
  const volunteerBookings = new Map<string, string>(); // `${slotId}::${volunteerId}` -> eventId

  let totalSpend = 0;
  let activeChecked = 0;
  let capacityIssues = 0;
  let venueConflictIssues = 0;
  let volunteerIssues = 0;
  let costMathIssues = 0;
  let completedLockIssues = 0;
  let closedVenueIssues = 0;

  for (const event of scenario.events) {
    const a = assignments[event.id];
    if (!a) {
      violations.push({
        code: "MISSING_ASSIGNMENT",
        eventId: event.id,
        message: `${event.id} (${event.title}) is missing from the schedule.`,
      });
      continue;
    }

    // Check immutability of completed events
    const prev = previousAssignments?.[event.id];
    if (prev && prev.status === "completed") {
      const changed =
        a.status !== "completed" ||
        a.slotId !== prev.slotId ||
        a.venueId !== prev.venueId ||
        a.totalCost !== prev.totalCost ||
        a.volunteerIds.join(",") !== prev.volunteerIds.join(",");
      if (changed) {
        completedLockIssues++;
        violations.push({
          code: "COMPLETED_EVENT_MODIFIED",
          eventId: event.id,
          message: `Completed event ${event.id} (${event.title}) was modified after locking.`,
        });
      }
    }

    if (a.status === "cancelled") {
      if (a.totalCost !== 0 || a.venueCost !== 0 || a.operatingCost !== 0) {
        costMathIssues++;
        violations.push({
          code: "CANCELLED_EVENT_COST",
          eventId: event.id,
          message: `Cancelled event ${event.id} still reports cost ${formatINR(a.totalCost)}.`,
        });
      }
      if (a.volunteerIds.length > 0) {
        volunteerIssues++;
        violations.push({
          code: "CANCELLED_EVENT_STAFFED",
          eventId: event.id,
          message: `Cancelled event ${event.id} still holds ${a.volunteerIds.length} volunteers.`,
        });
      }
      continue;
    }

    activeChecked++;

    if (!a.slotId || !slotIds.has(a.slotId)) {
      violations.push({
        code: "INVALID_SLOT",
        eventId: event.id,
        message: `${event.id} (${event.title}) has an invalid or missing time slot.`,
      });
      continue;
    }

    const venue = a.venueId ? venueById.get(a.venueId) : undefined;
    if (!venue) {
      violations.push({
        code: "INVALID_VENUE",
        eventId: event.id,
        message: `${event.id} (${event.title}) has an invalid or missing venue.`,
      });
      continue;
    }

    // Completed events that happened before a venue closed remain valid records
    if (a.status !== "completed" && closedSet.has(venue.id)) {
      closedVenueIssues++;
      violations.push({
        code: "CLOSED_VENUE_USED",
        eventId: event.id,
        venueId: venue.id,
        slotId: a.slotId,
        message: `${event.id} (${event.title}) is assigned to closed venue ${venue.name}.`,
      });
    }

    if (a.status !== "completed" && event.requiresIndoor && !venue.indoor) {
      capacityIssues++;
      violations.push({
        code: "INDOOR_REQUIRED",
        eventId: event.id,
        venueId: venue.id,
        message: `${event.id} (${event.title}) requires an indoor venue, but ${venue.name} is outdoor.`,
      });
    }

    const attendance = eventAttendance[event.id] ?? event.expectedAttendance;
    if (a.status !== "completed" && venue.capacity < attendance) {
      capacityIssues++;
      violations.push({
        code: "CAPACITY_EXCEEDED",
        eventId: event.id,
        venueId: venue.id,
        message: `${event.id} (${event.title}) expects ${attendance} attendees, exceeding ${venue.name} capacity (${venue.capacity}).`,
      });
    }

    // Venue conflict
    const vKey = `${a.slotId}::${venue.id}`;
    const existingVenueEvent = venueBookings.get(vKey);
    if (existingVenueEvent) {
      venueConflictIssues++;
      violations.push({
        code: "VENUE_DOUBLE_BOOKED",
        eventId: event.id,
        venueId: venue.id,
        slotId: a.slotId,
        message: `${venue.name} is double-booked in ${a.slotId} by ${existingVenueEvent} and ${event.id}.`,
      });
    } else {
      venueBookings.set(vKey, event.id);
    }

    // Volunteer checks
    const uniqueVols = new Set(a.volunteerIds);
    if (uniqueVols.size !== a.volunteerIds.length) {
      volunteerIssues++;
      violations.push({
        code: "DUPLICATE_VOLUNTEER",
        eventId: event.id,
        message: `${event.id} (${event.title}) lists the same volunteer more than once.`,
      });
    }

    if (uniqueVols.size < event.minStaff) {
      volunteerIssues++;
      violations.push({
        code: "UNDERSTAFFED",
        eventId: event.id,
        slotId: a.slotId,
        message: `${event.id} (${event.title}) has ${uniqueVols.size} volunteers, below minimum ${event.minStaff}.`,
      });
    }

    for (const volId of uniqueVols) {
      const vol = volunteerById.get(volId);
      if (!vol) {
        volunteerIssues++;
        violations.push({
          code: "UNKNOWN_VOLUNTEER",
          eventId: event.id,
          message: `${event.id} references unknown volunteer ${volId}.`,
        });
        continue;
      }
      if (a.status !== "completed" && unavailableVolSet.has(volId)) {
        volunteerIssues++;
        violations.push({
          code: "UNAVAILABLE_VOLUNTEER",
          eventId: event.id,
          slotId: a.slotId,
          message: `${event.id} uses unavailable volunteer ${volId} (${vol.name}).`,
        });
      }
      if (!vol.availableSlots.includes(a.slotId)) {
        volunteerIssues++;
        violations.push({
          code: "SHIFT_CONFLICT",
          eventId: event.id,
          slotId: a.slotId,
          message: `${volId} (${vol.name}) is not rostered for ${a.slotId} (assigned to ${event.id}).`,
        });
      }
      const volKey = `${a.slotId}::${volId}`;
      const existingVolEvent = volunteerBookings.get(volKey);
      if (existingVolEvent) {
        volunteerIssues++;
        violations.push({
          code: "VOLUNTEER_DOUBLE_BOOKED",
          eventId: event.id,
          slotId: a.slotId,
          message: `${volId} (${vol.name}) is double-booked in ${a.slotId} (${existingVolEvent} & ${event.id}).`,
        });
      } else {
        volunteerBookings.set(volKey, event.id);
      }
    }

    // Cost consistency check
    const expectedVenueCost = venue.rentalCost;
    const expectedOpCost = event.operatingCost;
    const expectedTotal = expectedVenueCost + expectedOpCost;
    if (
      a.venueCost !== expectedVenueCost ||
      a.operatingCost !== expectedOpCost ||
      a.totalCost !== expectedTotal
    ) {
      costMathIssues++;
      violations.push({
        code: "COST_MISMATCH",
        eventId: event.id,
        message: `${event.id} cost (${formatINR(a.totalCost)}) differs from venue + operating (${formatINR(expectedTotal)}).`,
      });
    }

    totalSpend += a.totalCost;
  }

  // Check for orphan assignment IDs
  for (const eventId of Object.keys(assignments)) {
    if (!eventById.has(eventId)) {
      violations.push({
        code: "UNKNOWN_EVENT",
        eventId,
        message: `Schedule contains unknown event ID ${eventId}.`,
      });
    }
  }

  const budgetOk = totalSpend <= availableBudget;
  if (!budgetOk) {
    violations.push({
      code: "BUDGET_EXCEEDED",
      message: `Total spend ${formatINR(totalSpend)} exceeds available budget ${formatINR(availableBudget)} by ${formatINR(totalSpend - availableBudget)}.`,
    });
  }

  const checks: ValidationCheck[] = [
    {
      label: "Budget ceiling",
      passed: budgetOk,
      detail: `${formatINR(totalSpend)} / ${formatINR(availableBudget)}`,
    },
    {
      label: "Venue capacity & indoor rules",
      passed: capacityIssues === 0,
      detail:
        capacityIssues === 0
          ? `All ${activeChecked} active events fit their rooms`
          : `${capacityIssues} issue(s)`,
    },
    {
      label: "No closed venues assigned",
      passed: closedVenueIssues === 0,
      detail:
        closedVenueIssues === 0
          ? `${closedSet.size} closed venue(s) respected`
          : `${closedVenueIssues} conflict(s)`,
    },
    {
      label: "No venue time overlaps",
      passed: venueConflictIssues === 0,
      detail:
        venueConflictIssues === 0
          ? "Zero double-bookings across all slots"
          : `${venueConflictIssues} overlap(s)`,
    },
    {
      label: "Volunteer shifts & minimums",
      passed: volunteerIssues === 0,
      detail:
        volunteerIssues === 0
          ? "All minimums met, zero double-bookings"
          : `${volunteerIssues} staffing issue(s)`,
    },
    {
      label: "Completed events locked",
      passed: completedLockIssues === 0,
      detail:
        completedLockIssues === 0
          ? "No completed events altered"
          : `${completedLockIssues} modified`,
    },
    {
      label: "Cost ledger consistency",
      passed: costMathIssues === 0,
      detail:
        costMathIssues === 0
          ? "Line items match schedule totals"
          : `${costMathIssues} mismatch(es)`,
    },
  ];

  return {
    feasible: violations.length === 0,
    violations,
    checks,
  };
}

export function getSnapshotTotalsCheck(snapshot: ScheduleSnapshot): boolean {
  const sum = Object.values(snapshot.assignments).reduce(
    (acc, a) => acc + a.totalCost,
    0
  );
  return (
    sum === snapshot.metrics.totalSpend &&
    snapshot.availableBudget - sum === snapshot.metrics.remainingFunds
  );
}
