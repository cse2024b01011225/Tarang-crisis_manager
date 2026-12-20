import { runFullSimulation } from "../src/lib/solver";
import { TARANG_FULL_SCENARIO, HACKATHON_DEMO_SCENARIO } from "../src/lib/scenarios";
import { getSnapshotTotalsCheck } from "../src/lib/validator";

let failed = false;

function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error("FAIL:", msg);
    failed = true;
  }
}

console.log("=== Tarang '26 Full Festival Scenario ===");
const totalAtt = TARANG_FULL_SCENARIO.events.reduce(
  (sum, e) => sum + e.expectedAttendance,
  0
);
console.log(
  `Counts: ${TARANG_FULL_SCENARIO.events.length} events, ${TARANG_FULL_SCENARIO.venues.length} venues, ${TARANG_FULL_SCENARIO.volunteers.length} volunteers, ${totalAtt} attendees, budget ₹${TARANG_FULL_SCENARIO.initialBudget}`
);
assert(TARANG_FULL_SCENARIO.events.length === 30, "Expected 30 events");
assert(TARANG_FULL_SCENARIO.venues.length === 10, "Expected 10 venues");
assert(TARANG_FULL_SCENARIO.volunteers.length === 50, "Expected 50 volunteers");
assert(totalAtt === 5000, `Expected 5000 total attendees, got ${totalAtt}`);

const fullResult = runFullSimulation(TARANG_FULL_SCENARIO);
console.log(`Solved ${fullResult.snapshots.length} steps in ${fullResult.solveDurationMs}ms`);
for (const snap of fullResult.snapshots) {
  console.log(
    `[Step ${snap.stepIndex}] ${snap.label}: ${snap.metrics.activeCount}/${snap.metrics.totalEvents} active (${snap.metrics.completedCount} locked, ${snap.metrics.cancelledCount} cancelled) | Spend ₹${snap.metrics.totalSpend.toLocaleString("en-IN")} / ₹${snap.availableBudget.toLocaleString("en-IN")} (rem ₹${snap.metrics.remainingFunds.toLocaleString("en-IN")}) | Peak unassigned vols: ${snap.metrics.peakUnassignedVolunteers} | Feasible: ${snap.validation.feasible} | Changes: ${snap.changeLog.length}`
  );
  if (!snap.validation.feasible) {
    console.error("  Violations:", snap.validation.violations);
  }
  assert(snap.validation.feasible, `Full step ${snap.stepIndex} must be feasible`);
  assert(getSnapshotTotalsCheck(snap), `Full step ${snap.stepIndex} cost totals must match`);
  assert(snap.metrics.totalSpend <= snap.availableBudget, `Full step ${snap.stepIndex} budget exceeded`);
}

// Check that Step 1 locked events stay identical through the final step
const s1LockedIds = Object.values(fullResult.snapshots[1].assignments)
  .filter((a) => a.status === "completed")
  .map((a) => a.eventId);
assert(s1LockedIds.length >= 4, `Expected Day 1 morning locked events, got ${s1LockedIds.length}`);
const finalSnap = fullResult.snapshots[fullResult.snapshots.length - 1];
for (const id of s1LockedIds) {
  const before = fullResult.snapshots[1].assignments[id];
  const after = finalSnap.assignments[id];
  assert(
    after.status === "completed" &&
      after.slotId === before.slotId &&
      after.venueId === before.venueId &&
      after.totalCost === before.totalCost,
    `Locked event ${id} was modified!`
  );
}

console.log("\n=== Official Hackathon Demo Case ===");
const demoResult = runFullSimulation(HACKATHON_DEMO_SCENARIO);
for (const snap of demoResult.snapshots) {
  console.log(
    `[Step ${snap.stepIndex}] ${snap.label}: ${snap.metrics.activeCount}/${snap.metrics.totalEvents} active | Spend ₹${snap.metrics.totalSpend.toLocaleString("en-IN")} / ₹${snap.availableBudget.toLocaleString("en-IN")} | Feasible: ${snap.validation.feasible}`
  );
  const ws = snap.assignments["DM-02"];
  console.log(`  DM-02 (200-seat workshop): status=${ws.status}, venue=${ws.venueId}, slot=${ws.slotId}, cost=₹${ws.totalCost}`);
  if (ws.changeReason) console.log(`    reason: ${ws.changeReason}`);
  assert(snap.validation.feasible, `Demo step ${snap.stepIndex} must be feasible`);
  assert(getSnapshotTotalsCheck(snap), `Demo step ${snap.stepIndex} cost totals must match`);
}

const demoBeforeClose = demoResult.snapshots[2].assignments["DM-02"];
const finalDemoWorkshop = demoResult.snapshots[demoResult.snapshots.length - 1].assignments["DM-02"];
assert(
  demoBeforeClose.venueId === "V1",
  `Expected DM-02 to start in V1 before closure, got ${demoBeforeClose.venueId}`
);
assert(
  finalDemoWorkshop.status === "moved" && finalDemoWorkshop.venueId === "V3",
  `Expected DM-02 to move to V3 (220 seats) after V1 closes, got ${finalDemoWorkshop.venueId} (${finalDemoWorkshop.status})`
);
assert(
  (finalDemoWorkshop.changeReason ?? "").includes("120 seats"),
  `Expected DM-02 change reason to explicitly note 120-seat room rejection, got: ${finalDemoWorkshop.changeReason}`
);

if (failed) {
  console.error("\nVERIFICATION FAILED");
  process.exit(1);
}
console.log("\nALL SOLVER & CONSISTENCY CHECKS PASSED!");
