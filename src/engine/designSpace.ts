import { simulateShelter } from './simulateShelter';
import type { ClimateProfile, ShelterDesign } from './types';

/**
 * Design-space sweep.
 *
 * Holds every variable of the current design fixed except insulation
 * thickness and opening ratio, then runs the full thermal simulation at every
 * intersection. The result is a map of the region in which the design works —
 * the point being that the optimum is a *region*, not a single point, and a
 * builder needs to know how much tolerance they have.
 */

export const INSULATION_AXIS = [0, 20, 40, 60, 80, 100, 120, 150];
export const OPENING_AXIS = [0, 4, 8, 12, 16, 20, 24, 28];

export type DesignSpaceMetric = 'comfortHours' | 'minIndoor' | 'totalLossKWh';

export interface DesignSpaceCell {
  insulationMm: number;
  openingPct: number;
  comfortHours: number;
  minIndoor: number;
  maxIndoor: number;
  totalLossKWh: number;
  /** True if this cell matches the design currently loaded in the Design Lab */
  isCurrent: boolean;
}

export interface DesignSpace {
  cells: DesignSpaceCell[];
  insulationAxis: number[];
  openingAxis: number[];
  best: DesignSpaceCell;
  /** Number of grid points within 0.5 h of the best comfort result */
  feasible: number;
  evaluated: number;
  /** Range of each metric across the grid, for colour scaling */
  ranges: Record<DesignSpaceMetric, { min: number; max: number }>;
}

const nearest = (value: number, axis: number[]) =>
  axis.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a));

/**
 * The sweep applies a single insulation thickness to both the walls and the
 * roof so the axis stays one-dimensional and readable.
 */
export function sweepDesignSpace(
  design: ShelterDesign,
  climate: ClimateProfile
): DesignSpace {
  const currentInsulation = nearest(
    (design.wallInsulationMm + design.roofInsulationMm) / 2,
    INSULATION_AXIS
  );
  const currentOpening = nearest(design.openingPct, OPENING_AXIS);

  const cells: DesignSpaceCell[] = [];
  for (const openingPct of OPENING_AXIS) {
    for (const insulationMm of INSULATION_AXIS) {
      const { metrics } = simulateShelter(
        {
          ...design,
          wallInsulationMm: insulationMm,
          roofInsulationMm: insulationMm,
          openingPct,
        },
        climate
      );
      cells.push({
        insulationMm,
        openingPct,
        comfortHours: metrics.comfortHours,
        minIndoor: metrics.minIndoor,
        maxIndoor: metrics.maxIndoor,
        totalLossKWh: metrics.totalLossKWh,
        isCurrent: insulationMm === currentInsulation && openingPct === currentOpening,
      });
    }
  }

  const rangeOf = (pick: (c: DesignSpaceCell) => number) => {
    const values = cells.map(pick);
    return { min: Math.min(...values), max: Math.max(...values) };
  };

  // Many cells tie at full comfort, so rank the ties the way an engineer would:
  // most hours first, then the largest resilience margin, then the least
  // material. Without the last term the marker lands on an arbitrary corner.
  const better = (b: DesignSpaceCell, a: DesignSpaceCell) => {
    if (Math.abs(b.comfortHours - a.comfortHours) > 0.05) return b.comfortHours > a.comfortHours;
    if (Math.abs(b.minIndoor - a.minIndoor) > 0.2) return b.minIndoor > a.minIndoor;
    return b.insulationMm < a.insulationMm;
  };
  const best = cells.reduce((a, b) => (better(b, a) ? b : a));

  // The plateau within a whisker of the best result — the buildable region,
  // which matters more on site than a single optimal point.
  const feasible = cells.filter((c) => c.comfortHours >= best.comfortHours - 0.5).length;

  return {
    cells,
    insulationAxis: INSULATION_AXIS,
    openingAxis: OPENING_AXIS,
    best,
    feasible,
    evaluated: cells.length,
    ranges: {
      comfortHours: rangeOf((c) => c.comfortHours),
      minIndoor: rangeOf((c) => c.minIndoor),
      totalLossKWh: rangeOf((c) => c.totalLossKWh),
    },
  };
}

export const METRIC_META: Record<
  DesignSpaceMetric,
  { label: string; unit: string; higherIsBetter: boolean; format: (v: number) => string }
> = {
  comfortHours: {
    label: 'Comfort hours',
    unit: 'h',
    higherIsBetter: true,
    format: (v) => v.toFixed(1),
  },
  minIndoor: {
    label: 'Minimum indoor temperature',
    unit: '°C',
    higherIsBetter: true,
    format: (v) => v.toFixed(1),
  },
  totalLossKWh: {
    label: 'Daily envelope heat loss',
    unit: 'kWh',
    higherIsBetter: false,
    format: (v) => v.toFixed(1),
  },
};
