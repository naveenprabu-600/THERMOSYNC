import type { ShelterDesign } from './types';

/**
 * The design the application opens with: a plausible, competently built but
 * climate-naive shelter. It is not a strawman — it has some insulation and a
 * normal roof — it simply was not designed for where it stands.
 */
export const DEFAULT_DESIGN: ShelterDesign = {
  climateId: 'leh-winter',
  length: 4,
  width: 3,
  height: 2.5,
  orientation: 'East',
  wallMaterialId: 'brick',
  roofMaterialId: 'roof-composite',
  wallInsulationMm: 30,
  roofInsulationMm: 25,
  openingPct: 18,
  openingOrientation: 'East',
  thermalMass: 'Low',
  solarAbsorptivity: 0.6,
};

/**
 * The scenario behind "Load Ladakh Demo": a stone-and-metal field shelter of
 * the kind actually put up across Ladakh. Heavy walls, an uninsulated metal
 * roof, generous east-facing glazing and almost no usable thermal storage.
 */
export const LADAKH_DEMO_DESIGN: ShelterDesign = {
  climateId: 'leh-winter',
  length: 4,
  width: 3,
  height: 2.5,
  orientation: 'East',
  wallMaterialId: 'stone',
  roofMaterialId: 'roof-metal',
  wallInsulationMm: 20,
  roofInsulationMm: 15,
  openingPct: 20,
  openingOrientation: 'East',
  thermalMass: 'Low',
  solarAbsorptivity: 0.6,
};

export const GEOMETRY_LIMITS = {
  length: { min: 2.5, max: 8, step: 0.25 },
  width: { min: 2, max: 6, step: 0.25 },
  height: { min: 2, max: 4, step: 0.1 },
  wallInsulationMm: { min: 0, max: 150, step: 5 },
  roofInsulationMm: { min: 0, max: 150, step: 5 },
  openingPct: { min: 0, max: 30, step: 1 },
  solarAbsorptivity: { min: 0.2, max: 0.95, step: 0.05 },
};
