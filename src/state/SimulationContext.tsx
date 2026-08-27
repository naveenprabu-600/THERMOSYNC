import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  DEFAULT_OVERRIDES,
  resolveClimate,
  type ClimateOverrides,
} from '../engine/climateData';
import { DEFAULT_DESIGN, LADAKH_DEMO_DESIGN } from '../engine/designs';
import { optimizeDesign, type OptimizationOutcome } from '../engine/optimizer';
import { simulateShelter } from '../engine/simulateShelter';
import type { ClimateProfile, ShelterDesign, SimulationResult } from '../engine/types';

export type PageId =
  | 'overview'
  | 'design-lab'
  | 'simulation'
  | 'autopsy'
  | 'optimizer'
  | 'what-if'
  | 'design-space'
  | 'report';

interface SimulationContextValue {
  design: ShelterDesign;
  climate: ClimateProfile;
  overrides: ClimateOverrides;
  /** Live result for the design currently in the Design Lab */
  result: SimulationResult;

  page: PageId;
  setPage: (page: PageId) => void;

  /** True once the user has run the simulation at least once */
  hasRun: boolean;
  isRunning: boolean;
  runSimulation: (navigateTo?: PageId) => void;

  updateDesign: (patch: Partial<ShelterDesign>) => void;
  setClimateId: (id: string) => void;
  updateOverrides: (patch: Partial<ClimateOverrides>) => void;
  resetClimate: () => void;
  loadDemo: () => void;
  resetDesign: () => void;

  optimization: OptimizationOutcome | null;
  isOptimizing: boolean;
  /** True when the design has changed since the optimisation was run */
  optimizationStale: boolean;
  optimizedApplied: boolean;
  runOptimization: () => void;
  applyOptimized: () => void;
  revertToBaseline: () => void;
}

const SimulationContext = createContext<SimulationContextValue | null>(null);

/** Identity of a design + climate pair, used to detect a stale optimisation. */
function signature(design: ShelterDesign, climate: ClimateProfile): string {
  return JSON.stringify([design, climate.id, climate.ambient, climate.solar, climate.windSpeed]);
}

export function SimulationProvider({ children }: { children: ReactNode }) {
  const [design, setDesign] = useState<ShelterDesign>(DEFAULT_DESIGN);
  const [overrides, setOverrides] = useState<ClimateOverrides>(DEFAULT_OVERRIDES);
  const [page, setPage] = useState<PageId>('overview');
  const [hasRun, setHasRun] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [optimization, setOptimization] = useState<OptimizationOutcome | null>(null);
  const [optimizedFor, setOptimizedFor] = useState<string | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [optimizedApplied, setOptimizedApplied] = useState(false);

  const timers = useRef<number[]>([]);
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((id) => window.clearTimeout(id));
  }, []);

  const schedule = useCallback((fn: () => void, delay: number) => {
    const id = window.setTimeout(fn, delay);
    timers.current.push(id);
  }, []);

  const climate = useMemo(
    () => resolveClimate(design.climateId, overrides),
    [design.climateId, overrides]
  );

  // The simulation is cheap (~1 ms), so it runs on every state change rather
  // than being cached behind a button. The button exists for the demo
  // narrative and to gate the downstream pages, not because it is expensive.
  const result = useMemo(() => simulateShelter(design, climate), [design, climate]);

  const currentSignature = useMemo(() => signature(design, climate), [design, climate]);
  const optimizationStale = optimization !== null && optimizedFor !== currentSignature;

  const updateDesign = useCallback((patch: Partial<ShelterDesign>) => {
    setDesign((prev) => ({ ...prev, ...patch }));
    setOptimizedApplied(false);
  }, []);

  const setClimateId = useCallback((id: string) => {
    setDesign((prev) => ({ ...prev, climateId: id }));
  }, []);

  const updateOverrides = useCallback((patch: Partial<ClimateOverrides>) => {
    setOverrides((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetClimate = useCallback(() => {
    setOverrides(DEFAULT_OVERRIDES);
    setDesign((prev) => ({ ...prev, climateId: 'leh-winter' }));
  }, []);

  const runSimulation = useCallback(
    (navigateTo: PageId = 'simulation') => {
      setIsRunning(true);
      schedule(() => {
        setIsRunning(false);
        setHasRun(true);
        setPage(navigateTo);
      }, 480);
    },
    [schedule]
  );

  const loadDemo = useCallback(() => {
    setDesign(LADAKH_DEMO_DESIGN);
    setOverrides(DEFAULT_OVERRIDES);
    setOptimization(null);
    setOptimizedFor(null);
    setOptimizedApplied(false);
    setIsRunning(true);
    schedule(() => {
      setIsRunning(false);
      setHasRun(true);
      setPage('simulation');
    }, 640);
  }, [schedule]);

  const resetDesign = useCallback(() => {
    setDesign(DEFAULT_DESIGN);
    setOverrides(DEFAULT_OVERRIDES);
    setOptimization(null);
    setOptimizedFor(null);
    setOptimizedApplied(false);
  }, []);

  const runOptimization = useCallback(() => {
    setIsOptimizing(true);
    // Yield a frame so the searching state paints before the synchronous
    // search blocks the main thread for a few hundred milliseconds.
    schedule(() => {
      const outcome = optimizeDesign(design, climate);
      setOptimization(outcome);
      setOptimizedFor(signature(design, climate));
      setOptimizedApplied(false);
      setIsOptimizing(false);
      setHasRun(true);
    }, 90);
  }, [design, climate, schedule]);

  const applyOptimized = useCallback(() => {
    if (!optimization) return;
    const optimized = optimization.optimized.design;
    setDesign(optimized);
    setOptimizedFor(signature(optimized, climate));
    setOptimizedApplied(true);
  }, [optimization, climate]);

  const revertToBaseline = useCallback(() => {
    if (!optimization) return;
    const baseline = optimization.baseline.design;
    setDesign(baseline);
    setOptimizedFor(signature(baseline, climate));
    setOptimizedApplied(false);
  }, [optimization, climate]);

  const value = useMemo<SimulationContextValue>(
    () => ({
      design,
      climate,
      overrides,
      result,
      page,
      setPage,
      hasRun,
      isRunning,
      runSimulation,
      updateDesign,
      setClimateId,
      updateOverrides,
      resetClimate,
      loadDemo,
      resetDesign,
      optimization,
      isOptimizing,
      optimizationStale,
      optimizedApplied,
      runOptimization,
      applyOptimized,
      revertToBaseline,
    }),
    [
      design,
      climate,
      overrides,
      result,
      page,
      hasRun,
      isRunning,
      runSimulation,
      updateDesign,
      setClimateId,
      updateOverrides,
      resetClimate,
      loadDemo,
      resetDesign,
      optimization,
      isOptimizing,
      optimizationStale,
      optimizedApplied,
      runOptimization,
      applyOptimized,
      revertToBaseline,
    ]
  );

  return <SimulationContext.Provider value={value}>{children}</SimulationContext.Provider>;
}

export function useSimulation(): SimulationContextValue {
  const ctx = useContext(SimulationContext);
  if (!ctx) throw new Error('useSimulation must be used inside a SimulationProvider');
  return ctx;
}
