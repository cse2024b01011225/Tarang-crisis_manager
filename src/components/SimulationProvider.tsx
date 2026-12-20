"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  ReactNode,
} from "react";
import {
  CrisisScenario,
  DisruptionUpdate,
  DisruptionUpdateInput,
  ScheduleSnapshot,
  SimulationResult,
} from "@/lib/types";
import { SCENARIOS } from "@/lib/scenarios";
import { runFullSimulation } from "@/lib/solver";

interface SimulationContextValue {
  scenarios: CrisisScenario[];
  scenario: CrisisScenario;
  updates: DisruptionUpdate[];
  simulation: SimulationResult;
  activeStep: number;
  setActiveStep: (step: number) => void;
  snapshot: ScheduleSnapshot;
  prevSnapshot: ScheduleSnapshot | null;
  baselineSnapshot: ScheduleSnapshot;
  hasCustomChanges: boolean;
  switchScenarioById: (id: string) => void;
  injectUpdate: (raw: DisruptionUpdateInput, fromStep?: number) => void;
  removeUpdateAt: (orderIndex: number) => void;
  resetScenario: () => void;
  importScenario: (
    custom: CrisisScenario,
    customUpdates?: DisruptionUpdate[]
  ) => void;
}

const SimulationContext = createContext<SimulationContextValue | null>(null);

export function SimulationProvider({ children }: { children: ReactNode }) {
  const [scenario, setScenario] = useState<CrisisScenario>(SCENARIOS[0]);
  const [updates, setUpdates] = useState<DisruptionUpdate[]>(
    SCENARIOS[0].defaultUpdates
  );
  const [activeStep, setActiveStepState] = useState<number>(
    SCENARIOS[0].defaultUpdates.length
  );

  const simulation = useMemo(
    () => runFullSimulation(scenario, updates),
    [scenario, updates]
  );

  const safeStep = Math.max(
    0,
    Math.min(activeStep, simulation.snapshots.length - 1)
  );
  const snapshot = simulation.snapshots[safeStep];
  const prevSnapshot =
    safeStep > 0 ? simulation.snapshots[safeStep - 1] : null;
  const baselineSnapshot = simulation.snapshots[0];

  const hasCustomChanges = useMemo(() => {
    const preset = SCENARIOS.find((s) => s.id === scenario.id);
    if (!preset) return true;
    return JSON.stringify(updates) !== JSON.stringify(preset.defaultUpdates);
  }, [scenario.id, updates]);

  const setActiveStep = (step: number) => {
    setActiveStepState(
      Math.max(0, Math.min(step, simulation.snapshots.length - 1))
    );
  };

  const switchScenarioById = (id: string) => {
    const found = SCENARIOS.find((s) => s.id === id);
    if (!found) return;
    setScenario(found);
    setUpdates(found.defaultUpdates);
    setActiveStepState(found.defaultUpdates.length);
  };

  const injectUpdate = (raw: DisruptionUpdateInput, fromStep?: number) => {
    const base = typeof fromStep === "number" ? fromStep : safeStep;
    const kept = updates.slice(0, base);
    const nextOrder = kept.length + 1;
    const newUpdate = {
      ...raw,
      id: `LIVE-${Date.now().toString(36).slice(-4).toUpperCase()}`,
      order: nextOrder,
    } as DisruptionUpdate;
    const next = [...kept, newUpdate];
    setUpdates(next);
    setActiveStepState(next.length);
  };

  const removeUpdateAt = (orderIndex: number) => {
    const next = updates
      .filter((_, idx) => idx !== orderIndex)
      .map((u, idx) => ({ ...u, order: idx + 1 }));
    setUpdates(next);
    setActiveStepState(Math.min(safeStep, next.length));
  };

  const resetScenario = () => {
    const preset = SCENARIOS.find((s) => s.id === scenario.id) ?? SCENARIOS[0];
    setScenario(preset);
    setUpdates(preset.defaultUpdates);
    setActiveStepState(preset.defaultUpdates.length);
  };

  const importScenario = (
    custom: CrisisScenario,
    customUpdates?: DisruptionUpdate[]
  ) => {
    const resolved =
      customUpdates && customUpdates.length > 0
        ? customUpdates
        : custom.defaultUpdates ?? [];
    setScenario(custom);
    setUpdates(resolved);
    setActiveStepState(resolved.length);
  };

  return (
    <SimulationContext.Provider
      value={{
        scenarios: SCENARIOS,
        scenario,
        updates,
        simulation,
        activeStep: safeStep,
        setActiveStep,
        snapshot,
        prevSnapshot,
        baselineSnapshot,
        hasCustomChanges,
        switchScenarioById,
        injectUpdate,
        removeUpdateAt,
        resetScenario,
        importScenario,
      }}
    >
      {children}
    </SimulationContext.Provider>
  );
}

export function useSimulation() {
  const ctx = useContext(SimulationContext);
  if (!ctx) {
    throw new Error("useSimulation must be used inside SimulationProvider");
  }
  return ctx;
}
