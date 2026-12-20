export type VenueType =
  | "stage"
  | "auditorium"
  | "hall"
  | "lab"
  | "outdoor"
  | "studio";

export type EventCategory =
  | "Flagship"
  | "Technical"
  | "Cultural"
  | "Workshop"
  | "Talk"
  | "Competition"
  | "Community";

export type VolunteerRole = "tech" | "crowd" | "logistics" | "general";

export type EventStatus = "completed" | "scheduled" | "moved" | "cancelled";

export interface Slot {
  id: string;
  day: 1 | 2;
  label: string;
  shortLabel: string;
  timeRange: string;
  order: number;
}

export interface Venue {
  id: string;
  name: string;
  building: string;
  capacity: number;
  rentalCost: number;
  type: VenueType;
  indoor: boolean;
}

export interface Volunteer {
  id: string;
  name: string;
  role: VolunteerRole;
  availableSlots: string[];
}

export interface FestEvent {
  id: string;
  title: string;
  category: EventCategory;
  expectedAttendance: number;
  minStaff: number;
  operatingCost: number;
  priority: 1 | 2 | 3 | 4 | 5;
  preferredVenueTypes: VenueType[];
  preferredSlotId: string;
  preferredRole?: VolunteerRole;
  requiresIndoor?: boolean;
  speakerName?: string;
}

export interface Assignment {
  eventId: string;
  slotId: string | null;
  venueId: string | null;
  volunteerIds: string[];
  status: EventStatus;
  venueCost: number;
  operatingCost: number;
  totalCost: number;
  changeReason?: string;
  movedFrom?: {
    slotId: string;
    venueId: string;
  };
  cancelledBySpeaker?: boolean;
}

export type DisruptionUpdate =
  | {
      id: string;
      order: number;
      type: "event_complete";
      title: string;
      description: string;
      slotId: string;
    }
  | {
      id: string;
      order: number;
      type: "speaker_cancel";
      title: string;
      description: string;
      eventId: string;
      speakerName?: string;
    }
  | {
      id: string;
      order: number;
      type: "venue_close";
      title: string;
      description: string;
      venueIds: string[];
      reason: string;
    }
  | {
      id: string;
      order: number;
      type: "sponsor_withdraw";
      title: string;
      description: string;
      amountCut: number;
      sponsorName?: string;
    }
  | {
      id: string;
      order: number;
      type: "volunteer_drop";
      title: string;
      description: string;
      volunteerIds?: string[];
      count?: number;
      reason: string;
    }
  | {
      id: string;
      order: number;
      type: "attendance_surge";
      title: string;
      description: string;
      eventId: string;
      newAttendance: number;
      reason: string;
    }
  | {
      id: string;
      order: number;
      type: "venue_reopen";
      title: string;
      description: string;
      venueIds: string[];
      reason: string;
    }
  | {
      id: string;
      order: number;
      type: "budget_boost";
      title: string;
      description: string;
      amountAdd: number;
      sourceName?: string;
    };

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

export type DisruptionUpdateInput = DistributiveOmit<
  DisruptionUpdate,
  "id" | "order"
>;

export type ChangeAction =
  | "scheduled"
  | "kept"
  | "venue_swapped"
  | "moved"
  | "downgraded"
  | "restaffed"
  | "cancelled"
  | "restored"
  | "locked_completed";

export interface ChangeLogEntry {
  eventId: string;
  eventTitle: string;
  action: ChangeAction;
  from: {
    slotId: string | null;
    venueId: string | null;
    staffCount: number;
    cost: number;
  } | null;
  to: {
    slotId: string | null;
    venueId: string | null;
    staffCount: number;
    cost: number;
  };
  costDelta: number;
  reason: string;
}

export interface ValidationViolation {
  code: string;
  eventId?: string;
  slotId?: string;
  venueId?: string;
  message: string;
}

export interface ValidationCheck {
  label: string;
  passed: boolean;
  detail: string;
}

export interface ValidationResult {
  feasible: boolean;
  violations: ValidationViolation[];
  checks: ValidationCheck[];
}

export interface SnapshotMetrics {
  totalEvents: number;
  completedCount: number;
  scheduledCount: number;
  movedCount: number;
  activeCount: number;
  cancelledCount: number;
  totalSpend: number;
  completedSpend: number;
  upcomingSpend: number;
  remainingFunds: number;
  budgetUtilizationPct: number;
  attendeesServed: number;
  totalExpectedAttendees: number;
  attendanceServedPct: number;
  totalVolunteers: number;
  availableVolunteersCount: number;
  maxStaffedInAnySlot: number;
  peakUnassignedVolunteers: number;
  totalStaffAssignments: number;
  unassignedVolunteersBySlot: Record<string, number>;
  staffedVolunteersBySlot: Record<string, number>;
  avgVenueUtilizationPct: number;
}

export interface ImpactSummary {
  headline: string;
  eventsLocked: number;
  eventsMoved: number;
  eventsSwapped: number;
  eventsDowngraded: number;
  eventsCancelled: number;
  eventsRestored: number;
  spendDelta: number;
  budgetDelta: number;
  attendeesDelta: number;
}

export interface ScheduleSnapshot {
  stepIndex: number;
  label: string;
  update: DisruptionUpdate | null;
  availableBudget: number;
  closedVenueIds: string[];
  completedSlotIds: string[];
  unavailableVolunteerIds: string[];
  eventAttendance: Record<string, number>;
  assignments: Record<string, Assignment>;
  metrics: SnapshotMetrics;
  changeLog: ChangeLogEntry[];
  impactSummary: ImpactSummary;
  validation: ValidationResult;
}

export interface CrisisScenario {
  id: string;
  name: string;
  tagline: string;
  description: string;
  festivalName: string;
  initialBudget: number;
  slots: Slot[];
  venues: Venue[];
  volunteers: Volunteer[];
  events: FestEvent[];
  defaultUpdates: DisruptionUpdate[];
}

export interface SimulationResult {
  scenarioId: string;
  festivalName: string;
  initialBudget: number;
  finalBudget: number;
  snapshots: ScheduleSnapshot[];
  solveDurationMs: number;
}
