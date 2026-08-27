import type { Material, ThermalMassLevel } from './types';

/**
 * Approximate thermo-physical properties for common shelter constructions.
 * Values are representative textbook figures (CIBSE Guide A / ASHRAE
 * Fundamentals order of magnitude) rounded for a design-stage prototype.
 */

export const WALL_MATERIALS: Material[] = [
  {
    id: 'adobe',
    name: 'Adobe / Rammed Earth',
    kind: 'wall',
    conductivity: 0.75,
    density: 1900,
    heatCapacity: 1000,
    absorptivity: 0.6,
    thickness: 0.4,
    leakage: 1.15,
    costIndex: 0.5,
    note: 'Vernacular Ladakhi construction. High mass, moderate conductivity.',
  },
  {
    id: 'brick',
    name: 'Fired Brick',
    kind: 'wall',
    conductivity: 0.81,
    density: 1800,
    heatCapacity: 880,
    absorptivity: 0.7,
    thickness: 0.23,
    leakage: 1.0,
    costIndex: 1.0,
    note: 'Standard 230 mm masonry. Balanced mass and buildability.',
  },
  {
    id: 'concrete',
    name: 'Dense Concrete',
    kind: 'wall',
    conductivity: 1.4,
    density: 2300,
    heatCapacity: 880,
    absorptivity: 0.65,
    thickness: 0.2,
    leakage: 0.85,
    costIndex: 1.35,
    note: 'Very high mass but conductive — needs an insulation layer.',
  },
  {
    id: 'stone',
    name: 'Stone Masonry',
    kind: 'wall',
    conductivity: 2.0,
    density: 2400,
    heatCapacity: 900,
    absorptivity: 0.6,
    thickness: 0.45,
    leakage: 1.3,
    costIndex: 0.7,
    note: 'Locally abundant, heavy, but thermally leaky at the joints.',
  },
  {
    id: 'insulated-composite',
    name: 'Insulated Composite Panel',
    kind: 'wall',
    conductivity: 0.09,
    density: 500,
    heatCapacity: 1000,
    absorptivity: 0.45,
    thickness: 0.15,
    leakage: 0.6,
    costIndex: 1.8,
    note: 'Low U-value and airtight, but contributes very little thermal mass.',
  },
];

export const ROOF_MATERIALS: Material[] = [
  {
    id: 'roof-concrete',
    name: 'Concrete Slab',
    kind: 'roof',
    conductivity: 1.4,
    density: 2300,
    heatCapacity: 880,
    absorptivity: 0.7,
    thickness: 0.15,
    leakage: 0.9,
    costIndex: 1.3,
    note: 'Massive but highly conductive — the classic night-time weak point.',
  },
  {
    id: 'roof-metal',
    name: 'Metal Deck Sheet',
    kind: 'roof',
    conductivity: 45,
    density: 7800,
    heatCapacity: 480,
    absorptivity: 0.75,
    thickness: 0.006,
    leakage: 1.35,
    costIndex: 0.6,
    note: 'Effectively no thermal resistance on its own. Radiates heat rapidly at night.',
  },
  {
    id: 'roof-insulated',
    name: 'Insulated Roof Assembly',
    kind: 'roof',
    conductivity: 0.045,
    density: 120,
    heatCapacity: 900,
    absorptivity: 0.5,
    thickness: 0.12,
    leakage: 0.65,
    costIndex: 1.7,
    note: 'Purpose-built cold-climate roof build-up. Lowest heat-loss path.',
  },
  {
    id: 'roof-composite',
    name: 'Timber Composite Deck',
    kind: 'roof',
    conductivity: 0.16,
    density: 700,
    heatCapacity: 1000,
    absorptivity: 0.55,
    thickness: 0.1,
    leakage: 0.85,
    costIndex: 1.1,
    note: 'Moderate resistance with some mass. Common prefabricated option.',
  },
];

/** Mineral-wool grade insulation applied as an added layer. */
export const INSULATION = {
  name: 'Mineral wool board',
  conductivity: 0.038,
  density: 40,
  heatCapacity: 1030,
  /** Relative cost per m² per 10 mm of thickness */
  costPer10mm: 0.06,
};

/** Single-leaf glazing typical of a low-cost shelter opening. */
export const GLAZING = {
  name: 'Double-glazed unit',
  uValue: 2.8,
  /** Solar heat gain coefficient */
  shgc: 0.72,
  costIndex: 2.4,
};

/** Combined external surface film coefficient, W/m²·K — used for sol-air. */
export const H_EXTERNAL = 20;
/** Internal surface resistance, m²·K/W */
export const R_SI = 0.13;
/** External surface resistance, m²·K/W */
export const R_SE = 0.04;

/**
 * Multiplier on the internally-coupled thermal mass. `Low` represents a
 * lightweight lined interior, `High` an exposed masonry floor plus added
 * storage (rock bed or water drums) as used in Ladakhi passive-solar builds.
 */
export const THERMAL_MASS_FACTOR: Record<ThermalMassLevel, number> = {
  Low: 0.55,
  Medium: 1.0,
  High: 1.85,
};

export const THERMAL_MASS_NOTE: Record<ThermalMassLevel, string> = {
  Low: 'Lined interior, minimal exposed mass — fast response, large swings.',
  Medium: 'Exposed floor slab. Balanced response.',
  High: 'Exposed masonry plus added storage mass — slow, stable, retains solar gain.',
};

const WALL_INDEX = new Map(WALL_MATERIALS.map((m) => [m.id, m]));
const ROOF_INDEX = new Map(ROOF_MATERIALS.map((m) => [m.id, m]));

export function getWallMaterial(id: string): Material {
  const found = WALL_INDEX.get(id);
  if (!found) throw new Error(`Unknown wall material: ${id}`);
  return found;
}

export function getRoofMaterial(id: string): Material {
  const found = ROOF_INDEX.get(id);
  if (!found) throw new Error(`Unknown roof material: ${id}`);
  return found;
}

/**
 * Steady-state U-value of an opaque element with an optional added
 * insulation layer: U = 1 / (Rsi + t/k + t_ins/k_ins + Rse).
 */
export function uValue(material: Material, insulationMm: number): number {
  const rTotal =
    R_SI +
    material.thickness / material.conductivity +
    insulationMm / 1000 / INSULATION.conductivity +
    R_SE;
  return 1 / rTotal;
}
