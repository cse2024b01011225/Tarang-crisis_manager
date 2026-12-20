import { NextRequest, NextResponse } from "next/server";
import { runFullSimulation } from "@/lib/solver";
import {
  getScenarioById,
  SCENARIOS,
  TARANG_FULL_SCENARIO,
} from "@/lib/scenarios";
import { CrisisScenario, DisruptionUpdate } from "@/lib/types";

export async function GET() {
  return NextResponse.json({
    service: "Tarang '26 Festival Crisis Manager",
    version: "1.0.0",
    endpoints: {
      "POST /api/crisis-manager": {
        description:
          "Run the deterministic festival scheduler and sequential disruption solver.",
        body: {
          scenarioId: "Optional preset: 'tarang-26' | 'demo-case'",
          scenario: "Optional custom CrisisScenario object",
          updates: "Optional ordered array of DisruptionUpdate objects",
        },
        returns:
          "Full step-by-step snapshots with schedule, venue/volunteer allocation, total spend, remaining funds, unassigned volunteers, change log, and independent constraint validation.",
      },
    },
    presets: SCENARIOS.map((s) => ({
      id: s.id,
      name: s.name,
      tagline: s.tagline,
      events: s.events.length,
      venues: s.venues.length,
      volunteers: s.volunteers.length,
      initialBudget: s.initialBudget,
      defaultUpdates: s.defaultUpdates.length,
    })),
  });
}

function isValidScenario(obj: unknown): obj is CrisisScenario {
  if (!obj || typeof obj !== "object") return false;
  const s = obj as Record<string, unknown>;
  return (
    typeof s.id === "string" &&
    typeof s.festivalName === "string" &&
    typeof s.initialBudget === "number" &&
    s.initialBudget >= 0 &&
    Array.isArray(s.slots) &&
    Array.isArray(s.venues) &&
    Array.isArray(s.volunteers) &&
    Array.isArray(s.events)
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      scenarioId?: string;
      scenario?: unknown;
      updates?: DisruptionUpdate[];
    };

    let scenario: CrisisScenario;
    if (body.scenario !== undefined) {
      if (!isValidScenario(body.scenario)) {
        return NextResponse.json(
          {
            error:
              "Invalid custom scenario object. Expected id, festivalName, initialBudget, slots[], venues[], volunteers[], and events[].",
          },
          { status: 400 }
        );
      }
      scenario = body.scenario;
    } else if (body.scenarioId) {
      const found = getScenarioById(body.scenarioId);
      if (!found) {
        return NextResponse.json(
          {
            error: `Unknown scenarioId '${body.scenarioId}'. Available: ${SCENARIOS.map((s) => s.id).join(", ")}`,
          },
          { status: 400 }
        );
      }
      scenario = found;
    } else {
      scenario = TARANG_FULL_SCENARIO;
    }

    const updates = Array.isArray(body.updates)
      ? body.updates.map((u, idx) => ({
          ...u,
          order: typeof u.order === "number" ? u.order : idx + 1,
        }))
      : scenario.defaultUpdates;

    const result = runFullSimulation(scenario, updates);

    return NextResponse.json({
      ...result,
      summary: {
        allStepsFeasible: result.snapshots.every((s) => s.validation.feasible),
        finalStep: (() => {
          const last = result.snapshots[result.snapshots.length - 1];
          return {
            stepIndex: last.stepIndex,
            activeEvents: last.metrics.activeCount,
            completedEvents: last.metrics.completedCount,
            cancelledEvents: last.metrics.cancelledCount,
            totalSpend: last.metrics.totalSpend,
            remainingFunds: last.metrics.remainingFunds,
            attendeesServed: last.metrics.attendeesServed,
            peakUnassignedVolunteers: last.metrics.peakUnassignedVolunteers,
            feasible: last.validation.feasible,
          };
        })(),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
