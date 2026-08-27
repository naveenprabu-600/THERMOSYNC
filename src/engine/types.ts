/**
 * ThermoSync — core domain types.
 *
 * Everything in `src/engine` is pure, deterministic TypeScript with no React
 * and no I/O. The same functions power every screen in the application.
 */

export type Orientation = 'North' | 'East' | 'South' | 'West';

export const ORIENTATIONS: Orientation[] = ['North', 'East', 'South', 'West'];

/** Surface azimuth in degrees, measured from due south, positive towards west. */
export const ORIENTATION_AZIMUTH: Record<Orientation, number> = {
  South: 0,
  West: 90,
  North: 180,
  East: -90,
};

export type ThermalMassLevel = 'Low' | 'Medium' | 'High';

export const THERMAL_MASS_LEVELS: ThermalMassLevel[] = ['Low', 'Medium', 'High'];

export type MaterialKind = 'wall' | 'roof';

export interface Material {
  id: string;
  name: string;
  kind: MaterialKind;
  /** Thermal conductivity, W/m·K */
  conductivity: number;
  /** Density, kg/m³ */
  density: number;
  /** Specific heat capacity, J/kg·K */
  heatCapacity: number;
  /** Solar absorptivity of the external surface, 0–1 */
  absorptivity: number;
  /** Typical constructed thickness, m */
  thickness: number;
  /** Relative airtightness of the construction, 1.0 = reference (higher = leakier) */
  leakage: number;
  /** Relative material cost index per m², 1.0 = reference */
  costIndex: number;
  note: string;
}

export interface ShelterDesign {
  climateId: string;
  /** Long façade, m */
  length: number;
  /** Short façade, m */
  width: number;
  /** Internal height, m */
  height: number;
  /** Direction the long (front) façade faces */
  orientation: Orientation;
  wallMaterialId: string;
  roofMaterialId: string;
  /** Wall insulation layer, mm */
  wallInsulationMm: number;
  /** Roof insulation layer, mm */
  roofInsulationMm: number;
  /** Glazed opening area as % of gross wall area */
  openingPct: number;
  /** Façade carrying the glazing */
  openingOrientation: Orientation;
  thermalMass: ThermalMassLevel;
  /** External surface solar absorptivity override, 0.2–0.95 */
  solarAbsorptivity: number;
}

export interface ClimateProfile {
  id: string;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
  altitude: number;
  /** Day of year used for the solar geometry model */
  dayOfYear: number;
  season: string;
  /** 24 hourly dry-bulb air temperatures, °C, index = hour 0–23 */
  ambient: number[];
  /** 24 hourly global horizontal irradiance values, W/m² */
  solar: number[];
  /** Mean wind speed, m/s */
  windSpeed: number;
  /** Daily sunshine duration, h */
  sunshineHours: number;
  /** Deep-ground temperature used for floor coupling, °C */
  groundTemp: number;
  /** Ground reflectance (snow cover raises this considerably) */
  albedo: number;
  /** Annual solar resource, kWh/m²·year — headline figure only */
  annualSolarResource: string;
  cloudFreeDays: string;
  comfortMin: number;
  comfortMax: number;
}

/** One simulated hour of the converged 24-hour cycle. */
export interface HourResult {
  hour: number;
  /** Outdoor dry-bulb, °C */
  outdoor: number;
  /** Indoor operative temperature, °C */
  indoor: number;
  /** Global horizontal irradiance, W/m² */
  irradiance: number;
  /** Irradiance on the glazed façade, W/m² */
  facadeIrradiance: number;
  /** Useful solar gain reaching the interior, W */
  solarGain: number;
  /** Internal gains (occupants + equipment), W */
  internalGain: number;
  /** Conduction through opaque walls, W (positive = loss) */
  wallLoss: number;
  /** Conduction through the roof, W (positive = loss) */
  roofLoss: number;
  /** Conduction through glazed openings, W (positive = loss) */
  openingLoss: number;
  /** Air-change / infiltration loss, W (positive = loss) */
  infiltrationLoss: number;
  /** Loss to ground through the floor, W (positive = loss) */
  groundLoss: number;
  /** Net rate of change of stored energy, W */
  netFlux: number;
  /** True while the sun is above the horizon */
  daylight: boolean;
}

export interface LossBreakdown {
  walls: number;
  roof: number;
  openings: number;
  infiltration: number;
  ground: number;
}

export interface EnvelopeProperties {
  floorArea: number;
  roofArea: number;
  grossWallArea: number;
  netWallArea: number;
  openingArea: number;
  volume: number;
  uWall: number;
  uRoof: number;
  uOpening: number;
  uFloor: number;
  /** Total envelope conductance, W/K */
  uaTotal: number;
  /** Effective thermal capacitance, J/K */
  capacitance: number;
  /** Time constant, hours */
  timeConstant: number;
  /** Air changes per hour */
  ach: number;
  /** Façade areas keyed by the direction they face, m² */
  facadeAreas: Record<Orientation, number>;
  /** Glazing area per façade, m² */
  openingByFacade: Record<Orientation, number>;
  costIndex: number;
}

export interface SimulationMetrics {
  /** Hours inside the comfort band, resolved to the sub-step */
  comfortHours: number;
  minIndoor: number;
  maxIndoor: number;
  meanIndoor: number;
  minOutdoor: number;
  maxOutdoor: number;
  /** Indoor swing over the day, K */
  indoorSwing: number;
  /** Outdoor swing over the day, K */
  outdoorSwing: number;
  /** Peak instantaneous useful solar gain, W */
  peakSolarGainW: number;
  /** Total useful solar gain over 24 h, kWh */
  solarGainKWh: number;
  /** Total envelope heat loss over 24 h, kWh */
  totalLossKWh: number;
  /** Share of the evening's stored warmth still present at sunrise, % */
  nightRetentionPct: number;
  /** Degree-hours below the comfort floor, K·h */
  coldDegreeHours: number;
  /** Degree-hours above the comfort ceiling, K·h */
  overheatDegreeHours: number;
  /** Mean indoor–outdoor uplift, K */
  meanUplift: number;
  losses: LossBreakdown;
  lossShare: LossBreakdown;
}

export interface SimulationResult {
  design: ShelterDesign;
  climate: ClimateProfile;
  envelope: EnvelopeProperties;
  hours: HourResult[];
  metrics: SimulationMetrics;
  comfortMin: number;
  comfortMax: number;
}
