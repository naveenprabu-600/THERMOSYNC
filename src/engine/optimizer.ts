import { ROOF_MATERIALS, WALL_MATERIALS } from './materials';
import { simulateShelter } from './simulateShelter';
import {
  THERMAL_MASS_LEVELS,
  type Orientation,
  type ClimateProfile,
  type ShelterDesign,
  type SimulationResult,
} from './types';

/**
 * Passive design optimiser.
 *
 * The search is a deterministic coordinate descent: each design variable is
 * swept in turn while the others are held, the best value is kept, and the
 * whole cycle repeats until a pass produces no improvement. Every candidate is
 * scored by running the *same* thermal simulation the rest of the application
 * uses — nothing here is a heuristic short-cut or a lookup table.
 */

/** Minimum glazing retained for daylight and ventilation, % of wall area. */
export const MIN_OPENING_PCT = 4;
/** Penalty weight on degree-hours above the comfort ceiling. */
const OVERHEAT_WEIGHT = 0.25;
/** Penalty weight on degree-hours below the comfort floor. */
const COLD_WEIGHT = 0.02;
/** Penalty weight on relative construction cost — a tie-break, not a driver. */
const COST_WEIGHT = 0.35;
/** Reward per K of margin between the coldest hour and the comfort floor. */
const RESILIENCE_WEIGHT = 0.4;
/** Margin beyond which extra minimum temperature stops earning credit, K. */
const RESILIENCE_CAP = 6;
/** Maximum coordinate-descent passes. */
const MAX_PASSES = 4;

const INSULATION_STEPS = [0, 25, 50, 75, 100, 125, 150];
const OPENING_STEPS = [4, 8, 12, 16, 20, 24, 28];

export interface OptimizerStep {
  pass: number;
  parameter: string;
  from: string;
  to: string;
  score: number;
  comfortHours: number;
}

export interface OptimizationOutcome {
  baseline: SimulationResult;
  optimized: SimulationResult;
  baselineScore: number;
  optimizedScore: number;
  /** Number of complete thermal simulations run during the search */
  evaluated: number;
  /** Accepted moves, in the order the search made them */
  steps: OptimizerStep[];
  passes: number;
  elapsedMs: number;
}

/**
 * Composite objective.
 *
 * Comfort hours lead, but they saturate at 24 — so once a design is habitable
 * round the clock the score keeps resolving on the *margin* between the
 * coldest hour and the comfort floor. That margin is what a shelter has left
 * when the design day turns out colder than assumed, so optimising for it is
 * optimising for resilience rather than for a number that has stopped moving.
 * Overheating is penalised because a shelter that bakes at midday has not been
 * solved, only shifted, and cost breaks the remaining ties.
 */
export function scoreDesign(result: SimulationResult, referenceCost: number): number {
  const m = result.metrics;
  const costRatio = referenceCost > 0 ? result.envelope.costIndex / referenceCost : 1;
  const margin = Math.max(
    -10,
    Math.min(RESILIENCE_CAP, m.minIndoor - result.comfortMin)
  );
  return (
    m.comfortHours +
    RESILIENCE_WEIGHT * margin -
    OVERHEAT_WEIGHT * m.overheatDegreeHours -
    COLD_WEIGHT * m.coldDegreeHours -
    COST_WEIGHT * Math.max(0, costRatio - 1)
  );
}

/**
 * A rectangular plan is symmetric about its long axis, so "long façade north"
 * and "long façade south" describe the same building. Evaluating south first
 * means the search reports the conventional description of that geometry
 * instead of an equivalent one that would read as an error.
 */
const ORIENTATION_ORDER: Orientation[] = ['South', 'East', 'West', 'North'];

type Dimension = {
  key: string;
  label: string;
  /** Candidate values for this variable */
  values: unknown[];
  apply: (design: ShelterDesign, value: never) => ShelterDesign;
  describe: (design: ShelterDesign) => string;
};

const DIMENSIONS: Dimension[] = [
  {
    key: 'openingOrientation',
    label: 'Opening façade',
    values: ORIENTATION_ORDER,
    apply: (d, v: never) => ({ ...d, openingOrientation: v }),
    describe: (d) => `${d.openingOrientation}-facing`,
  },
  {
    key: 'orientation',
    label: 'Shelter orientation',
    values: ORIENTATION_ORDER,
    apply: (d, v: never) => ({ ...d, orientation: v }),
    describe: (d) => `${d.orientation}-facing`,
  },
  {
    key: 'roofMaterialId',
    label: 'Roof construction',
    values: ROOF_MATERIALS.map((m) => m.id),
    apply: (d, v: never) => ({ ...d, roofMaterialId: v }),
    describe: (d) => ROOF_MATERIALS.find((m) => m.id === d.roofMaterialId)?.name ?? d.roofMaterialId,
  },
  {
    key: 'wallMaterialId',
    label: 'Wall construction',
    values: WALL_MATERIALS.map((m) => m.id),
    apply: (d, v: never) => ({ ...d, wallMaterialId: v }),
    describe: (d) => WALL_MATERIALS.find((m) => m.id === d.wallMaterialId)?.name ?? d.wallMaterialId,
  },
  {
    key: 'roofInsulationMm',
    label: 'Roof insulation',
    values: INSULATION_STEPS,
    apply: (d, v: never) => ({ ...d, roofInsulationMm: v }),
    describe: (d) => `${d.roofInsulationMm} mm`,
  },
  {
    key: 'wallInsulationMm',
    label: 'Wall insulation',
    values: INSULATION_STEPS,
    apply: (d, v: never) => ({ ...d, wallInsulationMm: v }),
    describe: (d) => `${d.wallInsulationMm} mm`,
  },
  {
    key: 'openingPct',
    label: 'Opening area',
    values: OPENING_STEPS,
    apply: (d, v: never) => ({ ...d, openingPct: v }),
    describe: (d) => `${d.openingPct}%`,
  },
  {
    key: 'thermalMass',
    label: 'Thermal mass',
    values: THERMAL_MASS_LEVELS,
    apply: (d, v: never) => ({ ...d, thermalMass: v }),
    describe: (d) => `${d.thermalMass}`,
  },
];

export function optimizeDesign(
  baselineDesign: ShelterDesign,
  climate: ClimateProfile
): OptimizationOutcome {
  const started = Date.now();
  const baseline = simulateShelter(baselineDesign, climate);
  const referenceCost = baseline.envelope.costIndex;
  const baselineScore = scoreDesign(baseline, referenceCost);

  let current = baselineDesign;
  let currentResult = baseline;
  let currentScore = baselineScore;
  let evaluated = 1;
  const steps: OptimizerStep[] = [];
  let passes = 0;

  for (let pass = 1; pass <= MAX_PASSES; pass++) {
    passes = pass;
    let improvedThisPass = false;

    for (const dim of DIMENSIONS) {
      const before = dim.describe(current);
      let bestDesign = current;
      let bestResult = currentResult;
      let bestScore = currentScore;

      for (const value of dim.values) {
        const candidateDesign = dim.apply(current, value as never);
        if (candidateDesign[dim.key as keyof ShelterDesign] === current[dim.key as keyof ShelterDesign]) {
          continue;
        }
        const candidate = simulateShelter(candidateDesign, climate);
        evaluated++;
        const score = scoreDesign(candidate, referenceCost);
        if (score > bestScore + 1e-6) {
          bestScore = score;
          bestDesign = candidateDesign;
          bestResult = candidate;
        }
      }

      if (bestDesign !== current) {
        current = bestDesign;
        currentResult = bestResult;
        currentScore = bestScore;
        improvedThisPass = true;
        steps.push({
          pass,
          parameter: dim.label,
          from: before,
          to: dim.describe(current),
          score: bestScore,
          comfortHours: bestResult.metrics.comfortHours,
        });
      }
    }

    if (!improvedThisPass) break;
  }

  // Fine refinement on the continuous variables once the coarse grid settles.
  const refinements: Array<{ key: keyof ShelterDesign; label: string; deltas: number[]; min: number; max: number }> = [
    { key: 'roofInsulationMm', label: 'Roof insulation', deltas: [-10, -5, 5, 10], min: 0, max: 150 },
    { key: 'wallInsulationMm', label: 'Wall insulation', deltas: [-10, -5, 5, 10], min: 0, max: 150 },
    { key: 'openingPct', label: 'Opening area', deltas: [-2, -1, 1, 2], min: MIN_OPENING_PCT, max: 30 },
  ];

  for (const ref of refinements) {
    const before = current[ref.key] as number;
    let bestDesign = current;
    let bestResult = currentResult;
    let bestScore = currentScore;

    for (const delta of ref.deltas) {
      const next = Math.round(Math.min(ref.max, Math.max(ref.min, before + delta)));
      if (next === before) continue;
      const candidateDesign = { ...current, [ref.key]: next };
      const candidate = simulateShelter(candidateDesign, climate);
      evaluated++;
      const score = scoreDesign(candidate, referenceCost);
      if (score > bestScore + 1e-6) {
        bestScore = score;
        bestDesign = candidateDesign;
        bestResult = candidate;
      }
    }

    if (bestDesign !== current) {
      current = bestDesign;
      currentResult = bestResult;
      currentScore = bestScore;
      steps.push({
        pass: passes + 1,
        parameter: `${ref.label} (refine)`,
        from: `${before} ${ref.key === 'openingPct' ? '%' : 'mm'}`,
        to: `${current[ref.key]} ${ref.key === 'openingPct' ? '%' : 'mm'}`,
        score: bestScore,
        comfortHours: bestResult.metrics.comfortHours,
      });
    }
  }

  return {
    baseline,
    optimized: currentResult,
    baselineScore,
    optimizedScore: currentScore,
    evaluated,
    steps,
    passes,
    elapsedMs: Date.now() - started,
  };
}
