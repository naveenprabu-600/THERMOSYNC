import { daylightWindow } from './solar';
import { simulateShelter } from './simulateShelter';
import { ROOF_MATERIALS, WALL_MATERIALS, getRoofMaterial, getWallMaterial } from './materials';
import type {
  ClimateProfile,
  Orientation,
  ShelterDesign,
  SimulationResult,
  ThermalMassLevel,
} from './types';

/* ------------------------------------------------------------------ */
/* Heat-loss pathways                                                  */
/* ------------------------------------------------------------------ */

export type PathwayKey = 'roof' | 'walls' | 'openings' | 'infiltration' | 'ground';

export interface Pathway {
  key: PathwayKey;
  label: string;
  /** Energy lost through this pathway over the 24-hour cycle, kWh */
  energy: number;
  /** Share of total envelope loss, % */
  share: number;
  detail: string;
}

export function lossPathways(result: SimulationResult): Pathway[] {
  const { metrics, envelope } = result;
  const rows: Pathway[] = [
    {
      key: 'roof',
      label: 'Roof',
      energy: metrics.losses.roof,
      share: metrics.lossShare.roof,
      detail: `${envelope.roofArea.toFixed(1)} m² at U ${envelope.uRoof.toFixed(2)} W/m²·K`,
    },
    {
      key: 'walls',
      label: 'Walls',
      energy: metrics.losses.walls,
      share: metrics.lossShare.walls,
      detail: `${envelope.netWallArea.toFixed(1)} m² at U ${envelope.uWall.toFixed(2)} W/m²·K`,
    },
    {
      key: 'openings',
      label: 'Openings',
      energy: metrics.losses.openings,
      share: metrics.lossShare.openings,
      detail: `${envelope.openingArea.toFixed(1)} m² glazed at U ${envelope.uOpening.toFixed(2)} W/m²·K`,
    },
    {
      key: 'infiltration',
      label: 'Infiltration',
      energy: metrics.losses.infiltration,
      share: metrics.lossShare.infiltration,
      detail: `${envelope.ach.toFixed(2)} air changes per hour`,
    },
    {
      key: 'ground',
      label: 'Ground / floor',
      energy: metrics.losses.ground,
      share: metrics.lossShare.ground,
      detail: `${envelope.floorArea.toFixed(1)} m² slab at U ${envelope.uFloor.toFixed(2)} W/m²·K`,
    },
  ];
  return rows.sort((a, b) => b.share - a.share);
}

export function dominantPathway(result: SimulationResult): Pathway {
  return lossPathways(result)[0];
}

/* ------------------------------------------------------------------ */
/* Critical period                                                     */
/* ------------------------------------------------------------------ */

export interface Period {
  startHour: number;
  endHour: number;
  hours: number;
  label: string;
}

const clock = (h: number) => `${String(((h % 24) + 24) % 24).padStart(2, '0')}:00`;

/**
 * Longest contiguous run of hours failing a test, treating midnight as a
 * wrap-around rather than a boundary — night-time failures span it.
 */
function longestRun(flags: boolean[]): Period | null {
  if (flags.every((f) => !f)) return null;
  if (flags.every((f) => f)) {
    return { startHour: 0, endHour: 23, hours: 24, label: '00:00 – 23:00 (entire day)' };
  }
  let best = { start: 0, len: 0 };
  for (let start = 0; start < 24; start++) {
    if (!flags[start] || flags[(start + 23) % 24]) continue; // only run beginnings
    let len = 0;
    while (len < 24 && flags[(start + len) % 24]) len++;
    if (len > best.len) best = { start, len };
  }
  const endHour = (best.start + best.len - 1) % 24;
  const wraps = best.start + best.len > 24;
  return {
    startHour: best.start,
    endHour,
    hours: best.len,
    label: `${clock(best.start)} – ${clock(endHour + 1)}${wraps ? ' (+1 d)' : ''}`,
  };
}

export function coldPeriod(result: SimulationResult): Period | null {
  return longestRun(result.hours.map((h) => h.indoor < result.comfortMin));
}

export function overheatPeriod(result: SimulationResult): Period | null {
  return longestRun(result.hours.map((h) => h.indoor > result.comfortMax));
}

/** Sunrise and sunset in local clock hours for the simulated day. */
export function solarWindow(climate: ClimateProfile): {
  sunrise: number;
  sunset: number;
  dayLength: number;
} {
  const w = daylightWindow(climate.latitude, climate.dayOfYear);
  const offset = (82.5 - climate.longitude) / 15;
  return {
    sunrise: w.sunrise + offset,
    sunset: w.sunset + offset,
    dayLength: w.dayLength,
  };
}

/** Hour at which the peak useful solar gain occurs. */
export function peakSolarHour(result: SimulationResult): number {
  let best = 0;
  for (const h of result.hours) if (h.solarGain > result.hours[best].solarGain) best = h.hour;
  return best;
}

/** Hour at which the indoor temperature bottoms out. */
export function coldestHour(result: SimulationResult): number {
  let best = 0;
  for (const h of result.hours) if (h.indoor < result.hours[best].indoor) best = h.hour;
  return best;
}

/* ------------------------------------------------------------------ */
/* Recommendations                                                     */
/* ------------------------------------------------------------------ */

export interface Recommendation {
  id: string;
  /** Short imperative headline, e.g. "Increase roof insulation" */
  action: string;
  from: string;
  to: string;
  /** Why this move addresses what the simulation found */
  rationale: string;
  patch: Partial<ShelterDesign>;
  deltaComfortHours: number;
  deltaMinIndoor: number;
  deltaLossPct: number;
  targetPathway: PathwayKey | 'solar' | 'storage';
}

const NEXT_MASS: Record<ThermalMassLevel, ThermalMassLevel | null> = {
  Low: 'Medium',
  Medium: 'High',
  High: null,
};

interface CandidateMove {
  id: string;
  action: string;
  from: string;
  to: string;
  rationale: string;
  patch: Partial<ShelterDesign>;
  targetPathway: PathwayKey | 'solar' | 'storage';
}

/**
 * Builds the set of single-change moves that are actually available for this
 * design, then *simulates every one of them* so the reported improvement is a
 * model prediction rather than a guess.
 */
export function buildRecommendations(
  result: SimulationResult,
  climate: ClimateProfile,
  limit = 4
): Recommendation[] {
  const d = result.design;
  const moves: CandidateMove[] = [];
  const roof = getRoofMaterial(d.roofMaterialId);
  const wall = getWallMaterial(d.wallMaterialId);

  if (d.roofInsulationMm < 150) {
    const to = Math.min(150, d.roofInsulationMm + 50);
    moves.push({
      id: 'roof-insulation',
      action: 'Increase roof insulation',
      from: `${d.roofInsulationMm} mm`,
      to: `${to} mm`,
      rationale:
        'The roof faces the cold night sky with no obstruction, so it runs the largest temperature difference of any surface after sunset.',
      patch: { roofInsulationMm: to },
      targetPathway: 'roof',
    });
  }
  if (d.wallInsulationMm < 150) {
    const to = Math.min(150, d.wallInsulationMm + 50);
    moves.push({
      id: 'wall-insulation',
      action: 'Increase wall insulation',
      from: `${d.wallInsulationMm} mm`,
      to: `${to} mm`,
      rationale:
        'Walls are the largest single area in the envelope, so their U-value scales the whole conductive loss.',
      patch: { wallInsulationMm: to },
      targetPathway: 'walls',
    });
  }
  if (d.roofMaterialId !== 'roof-insulated') {
    moves.push({
      id: 'roof-material',
      action: 'Change roof construction',
      from: roof.name,
      to: 'Insulated Roof Assembly',
      rationale:
        'A purpose-built cold-climate roof build-up removes the weakest element of the envelope outright.',
      patch: { roofMaterialId: 'roof-insulated' },
      targetPathway: 'roof',
    });
  }
  if (d.wallMaterialId !== 'insulated-composite') {
    moves.push({
      id: 'wall-material',
      action: 'Change wall construction',
      from: wall.name,
      to: 'Insulated Composite Panel',
      rationale:
        'A composite wall cuts both conduction and air leakage, though it must be paired with added thermal mass indoors.',
      patch: { wallMaterialId: 'insulated-composite' },
      targetPathway: 'walls',
    });
  }
  if (d.openingOrientation !== 'South') {
    moves.push({
      id: 'opening-orientation',
      action: 'Reorient the glazing',
      from: `${d.openingOrientation}-facing`,
      to: 'South-facing',
      rationale:
        'At this latitude the winter sun stays low in the southern sky, so a south wall collects far more energy per m² than any other — or than the roof.',
      patch: { openingOrientation: 'South' },
      targetPathway: 'solar',
    });
  }
  if (d.orientation !== 'South') {
    moves.push({
      id: 'building-orientation',
      action: 'Rotate the shelter and its aperture south',
      from: `Long façade ${d.orientation}, ${d.openingOrientation.toLowerCase()} glazing`,
      to: 'Long façade South, south glazing',
      rationale:
        'Turning the long elevation south puts the largest available area on the strongest solar façade, and moves the glazing onto it. This is the only recommendation that changes two variables, because rotating the shelter without moving the aperture achieves very little.',
      patch: { orientation: 'South', openingOrientation: 'South' },
      targetPathway: 'solar',
    });
  }
  if (d.openingPct > 6) {
    const to = Math.max(6, d.openingPct - 6);
    moves.push({
      id: 'reduce-openings',
      action: 'Reduce glazed opening area',
      from: `${d.openingPct}%`,
      to: `${to}%`,
      rationale:
        'Glazing is the least resistant part of the envelope and also the largest driver of air leakage.',
      patch: { openingPct: to },
      targetPathway: 'openings',
    });
  }
  if (d.openingPct < 26) {
    const to = Math.min(30, d.openingPct + 6);
    moves.push({
      id: 'increase-openings',
      action: 'Enlarge the solar aperture',
      from: `${d.openingPct}%`,
      to: `${to}%`,
      rationale:
        'More glazing on a well-oriented façade admits more daytime solar energy — worthwhile only once the envelope can hold it overnight.',
      patch: { openingPct: to },
      targetPathway: 'solar',
    });
  }
  const nextMass = NEXT_MASS[d.thermalMass];
  if (nextMass) {
    moves.push({
      id: 'thermal-mass',
      action: 'Add internal thermal mass',
      from: `${d.thermalMass} mass`,
      to: `${nextMass} mass`,
      rationale:
        'Mass stores the midday solar surplus and releases it after sunset, flattening the daily swing instead of losing the heat immediately.',
      patch: { thermalMass: nextMass },
      targetPathway: 'storage',
    });
  }
  if (d.solarAbsorptivity < 0.85) {
    const to = Math.min(0.95, Math.round((d.solarAbsorptivity + 0.15) * 100) / 100);
    moves.push({
      id: 'absorptivity',
      action: 'Darken the external surface',
      from: `α ${d.solarAbsorptivity.toFixed(2)}`,
      to: `α ${to.toFixed(2)}`,
      rationale:
        'A higher solar absorptivity raises the sol-air temperature of the opaque envelope, converting the walls themselves into a modest collector.',
      patch: { solarAbsorptivity: to },
      targetPathway: 'solar',
    });
  }

  const base = result.metrics;
  const scored: Recommendation[] = moves.map((move) => {
    const candidate = simulateShelter({ ...d, ...move.patch }, climate);
    const m = candidate.metrics;
    return {
      ...move,
      deltaComfortHours: m.comfortHours - base.comfortHours,
      deltaMinIndoor: m.minIndoor - base.minIndoor,
      deltaLossPct:
        base.totalLossKWh > 0 ? ((m.totalLossKWh - base.totalLossKWh) / base.totalLossKWh) * 100 : 0,
    };
  });

  return scored
    .sort(
      (a, b) =>
        b.deltaComfortHours - a.deltaComfortHours ||
        b.deltaMinIndoor - a.deltaMinIndoor ||
        a.deltaLossPct - b.deltaLossPct
    )
    .slice(0, limit);
}

/* ------------------------------------------------------------------ */
/* Comparison helpers                                                  */
/* ------------------------------------------------------------------ */

export interface DesignDelta {
  label: string;
  before: string;
  after: string;
  changed: boolean;
}

const orientationLabel = (o: Orientation) => `${o}-facing`;

export function designDeltas(a: ShelterDesign, b: ShelterDesign): DesignDelta[] {
  const rows: DesignDelta[] = [
    {
      label: 'Wall construction',
      before: getWallMaterial(a.wallMaterialId).name,
      after: getWallMaterial(b.wallMaterialId).name,
      changed: a.wallMaterialId !== b.wallMaterialId,
    },
    {
      label: 'Roof construction',
      before: getRoofMaterial(a.roofMaterialId).name,
      after: getRoofMaterial(b.roofMaterialId).name,
      changed: a.roofMaterialId !== b.roofMaterialId,
    },
    {
      label: 'Wall insulation',
      before: `${a.wallInsulationMm} mm`,
      after: `${b.wallInsulationMm} mm`,
      changed: a.wallInsulationMm !== b.wallInsulationMm,
    },
    {
      label: 'Roof insulation',
      before: `${a.roofInsulationMm} mm`,
      after: `${b.roofInsulationMm} mm`,
      changed: a.roofInsulationMm !== b.roofInsulationMm,
    },
    {
      label: 'Opening area',
      before: `${a.openingPct}%`,
      after: `${b.openingPct}%`,
      changed: a.openingPct !== b.openingPct,
    },
    {
      label: 'Opening façade',
      before: orientationLabel(a.openingOrientation),
      after: orientationLabel(b.openingOrientation),
      changed: a.openingOrientation !== b.openingOrientation,
    },
    {
      label: 'Shelter orientation',
      before: orientationLabel(a.orientation),
      after: orientationLabel(b.orientation),
      changed: a.orientation !== b.orientation,
    },
    {
      label: 'Thermal mass',
      before: a.thermalMass,
      after: b.thermalMass,
      changed: a.thermalMass !== b.thermalMass,
    },
    {
      label: 'Solar absorptivity',
      before: a.solarAbsorptivity.toFixed(2),
      after: b.solarAbsorptivity.toFixed(2),
      changed: Math.abs(a.solarAbsorptivity - b.solarAbsorptivity) > 1e-6,
    },
  ];
  return rows;
}

export const WALL_MATERIAL_OPTIONS = WALL_MATERIALS;
export const ROOF_MATERIAL_OPTIONS = ROOF_MATERIALS;
