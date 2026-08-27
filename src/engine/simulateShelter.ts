import {
  GLAZING,
  H_EXTERNAL,
  INSULATION,
  R_SI,
  THERMAL_MASS_FACTOR,
  getRoofMaterial,
  getWallMaterial,
  uValue,
} from './materials';
import {
  irradianceOnSurface,
  solarPosition,
  splitIrradiance,
  type SolarPosition,
} from './solar';
import {
  ORIENTATIONS,
  ORIENTATION_AZIMUTH,
  type ClimateProfile,
  type EnvelopeProperties,
  type HourResult,
  type LossBreakdown,
  type Orientation,
  type ShelterDesign,
  type SimulationMetrics,
  type SimulationResult,
} from './types';

/* ------------------------------------------------------------------ */
/* Model constants — all surfaced in the "Model Assumptions" panel.     */
/* ------------------------------------------------------------------ */

/** Sub-steps per simulated hour (5-minute integration step). */
const SUB_STEPS = 12;
/** Days of spin-up before the reported cycle, to remove the initial condition. */
const SPIN_UP_DAYS = 4;
/** Density x specific heat of air at altitude, J/m3.K. */
const AIR_HEAT_CAPACITY = 1150;
/** Volumetric heat capacity of the ground-bearing floor slab, J/m3.K. */
const FLOOR_VOLUMETRIC_CAPACITY = 1_936_000;
/** Depth of construction that participates in a 24-hour cycle, m. */
const DIURNAL_PENETRATION_DEPTH = 0.1;
/** Ground thermal resistance below the slab, m2.K/W. */
const R_GROUND = 1.0;
/** Glazed fraction of a nominal opening (the rest is frame). */
const FRAME_FACTOR = 0.85;
/** Base infiltration rate of a tight shelter, air changes per hour. */
const ACH_BASE = 0.25;
/** Additional air changes per hour per % of glazed opening. */
const ACH_PER_OPENING_PCT = 0.035;
/** Continuous internal gain - two occupants at rest, W. */
const INTERNAL_GAIN_BASE = 120;
/** Additional evening gain (lighting, cooking) between 18:00 and 22:00, W. */
const INTERNAL_GAIN_EVENING = 60;
/** Fraction of the wall insulation also laid beneath the floor slab. */
const FLOOR_INSULATION_RATIO = 0.5;
/** Maximum share of any one facade that may be glazed. */
const MAX_FACADE_GLAZING = 0.5;
/** Share of the glazing placed on the nominated facade. */
const PRIMARY_OPENING_SHARE = 0.7;
/** Reference meridian of Indian Standard Time, degrees east. */
const IST_MERIDIAN = 82.5;

export const MODEL_CONSTANTS = {
  SUB_STEPS,
  SPIN_UP_DAYS,
  AIR_HEAT_CAPACITY,
  R_GROUND,
  FRAME_FACTOR,
  ACH_BASE,
  ACH_PER_OPENING_PCT,
  INTERNAL_GAIN_BASE,
  INTERNAL_GAIN_EVENING,
  FLOOR_INSULATION_RATIO,
  MAX_FACADE_GLAZING,
  DIURNAL_PENETRATION_DEPTH,
  timeStepMinutes: 60 / SUB_STEPS,
};

const emptyByOrientation = (): Record<Orientation, number> => ({
  North: 0,
  East: 0,
  South: 0,
  West: 0,
});

const opposite: Record<Orientation, Orientation> = {
  North: 'South',
  South: 'North',
  East: 'West',
  West: 'East',
};

const perpendicular: Record<Orientation, [Orientation, Orientation]> = {
  North: ['East', 'West'],
  South: ['East', 'West'],
  East: ['North', 'South'],
  West: ['North', 'South'],
};

/* ------------------------------------------------------------------ */
/* Envelope                                                            */
/* ------------------------------------------------------------------ */

/**
 * Facade areas keyed by the compass direction each one faces. The long
 * elevation (length x height) faces the shelter's stated orientation.
 */
function facadeAreas(design: ShelterDesign): Record<Orientation, number> {
  const areas = emptyByOrientation();
  const longFacade = design.length * design.height;
  const shortFacade = design.width * design.height;
  areas[design.orientation] = longFacade;
  areas[opposite[design.orientation]] = longFacade;
  const [a, b] = perpendicular[design.orientation];
  areas[a] = shortFacade;
  areas[b] = shortFacade;
  return areas;
}

/**
 * Places the requested glazing on the facades. The nominated facade takes the
 * majority; the remainder spreads over the others in proportion to their area.
 * No facade may be glazed beyond MAX_FACADE_GLAZING, so an unbuildable request
 * is clamped rather than silently accepted.
 */
function distributeOpenings(
  requested: number,
  areas: Record<Orientation, number>,
  primary: Orientation
): Record<Orientation, number> {
  const placed = emptyByOrientation();
  const capOf = (o: Orientation) => areas[o] * MAX_FACADE_GLAZING;

  placed[primary] = Math.min(requested * PRIMARY_OPENING_SHARE, capOf(primary));
  const remaining = requested - placed[primary];

  const others = ORIENTATIONS.filter((o) => o !== primary);
  const otherArea = others.reduce((s, o) => s + areas[o], 0);
  if (otherArea > 0 && remaining > 0) {
    for (const o of others) {
      placed[o] = Math.min(remaining * (areas[o] / otherArea), capOf(o));
    }
  }

  // Anything still unplaced returns to the nominated facade if it has room.
  const total = ORIENTATIONS.reduce((s, o) => s + placed[o], 0);
  const unplaced = requested - total;
  if (unplaced > 1e-6) {
    placed[primary] = Math.min(placed[primary] + unplaced, capOf(primary));
  }
  return placed;
}

export function computeEnvelope(
  design: ShelterDesign,
  climate: ClimateProfile
): EnvelopeProperties {
  const wall = getWallMaterial(design.wallMaterialId);
  const roof = getRoofMaterial(design.roofMaterialId);

  const floorArea = design.length * design.width;
  const roofArea = floorArea;
  const grossWallArea = 2 * (design.length + design.width) * design.height;
  const volume = floorArea * design.height;
  const areas = facadeAreas(design);

  const openingByFacade = distributeOpenings(
    (design.openingPct / 100) * grossWallArea,
    areas,
    design.openingOrientation
  );
  const openingArea = ORIENTATIONS.reduce((s, o) => s + openingByFacade[o], 0);
  const netWallArea = Math.max(0, grossWallArea - openingArea);

  const uWall = uValue(wall, design.wallInsulationMm);
  const uRoof = uValue(roof, design.roofInsulationMm);
  const uOpening = GLAZING.uValue;

  // Ground-bearing floor: slab + sub-slab insulation + ground resistance.
  const floorInsulation = (design.wallInsulationMm * FLOOR_INSULATION_RATIO) / 1000;
  const uFloor =
    1 / (R_SI + 0.15 / 1.4 + floorInsulation / INSULATION.conductivity + R_GROUND);

  // Infiltration: base leakage of the construction, worsened by glazed area
  // and by wind exposure.
  const leakage = wall.leakage * 0.6 + roof.leakage * 0.4;
  const windFactor = 1 + 0.06 * (climate.windSpeed - 2);
  const ach = Math.min(
    3,
    Math.max(
      0.15,
      (ACH_BASE + ACH_PER_OPENING_PCT * design.openingPct) * leakage * windFactor
    )
  );
  const infiltrationUA = (ach * volume * AIR_HEAT_CAPACITY) / 3600;

  const uaTotal =
    uWall * netWallArea +
    uRoof * roofArea +
    uOpening * openingArea +
    uFloor * floorArea +
    infiltrationUA;

  // Thermal capacitance: the air plus the inner skin of every solid element
  // that can charge and discharge within a 24-hour cycle.
  const wallActive = Math.min(wall.thickness, DIURNAL_PENETRATION_DEPTH);
  const roofActive = Math.min(roof.thickness, DIURNAL_PENETRATION_DEPTH);
  const solidCapacitance =
    netWallArea * wallActive * wall.density * wall.heatCapacity +
    roofArea * roofActive * roof.density * roof.heatCapacity +
    floorArea * DIURNAL_PENETRATION_DEPTH * FLOOR_VOLUMETRIC_CAPACITY;

  const capacitance =
    volume * AIR_HEAT_CAPACITY + solidCapacitance * THERMAL_MASS_FACTOR[design.thermalMass];

  const insulationCost =
    ((design.wallInsulationMm / 10) * netWallArea +
      (design.roofInsulationMm / 10) * roofArea) *
    INSULATION.costPer10mm;
  const costIndex =
    wall.costIndex * netWallArea +
    roof.costIndex * roofArea +
    GLAZING.costIndex * openingArea +
    insulationCost +
    floorArea * 0.8;

  return {
    floorArea,
    roofArea,
    grossWallArea,
    netWallArea,
    openingArea,
    volume,
    uWall,
    uRoof,
    uOpening,
    uFloor,
    uaTotal,
    capacitance,
    timeConstant: capacitance / uaTotal / 3600,
    ach,
    facadeAreas: areas,
    openingByFacade,
    costIndex,
  };
}

/* ------------------------------------------------------------------ */
/* Simulation                                                          */
/* ------------------------------------------------------------------ */

/** Hourly values are hour-centred averages; interpolate between mid-points. */
function interpolateHourly(series: number[], t: number): number {
  const x = t - 0.5;
  const i = Math.floor(x);
  const frac = x - i;
  const a = series[(((i % 24) + 24) % 24)];
  const b = series[((((i + 1) % 24) + 24) % 24)];
  return a + (b - a) * frac;
}

interface StepGains {
  solar: number;
  facadeIrradiance: number;
  irradiance: number;
  position: SolarPosition;
}

/**
 * Useful solar gain at one instant: direct gain through the glazing plus the
 * sol-air effect on the opaque envelope.
 */
function solarGainAt(
  t: number,
  design: ShelterDesign,
  climate: ClimateProfile,
  envelope: EnvelopeProperties
): StepGains {
  // Apparent solar time - corrects clock time to the site's longitude.
  const solarTime = t - (IST_MERIDIAN - climate.longitude) / 15;
  const position = solarPosition(climate.latitude, climate.dayOfYear, solarTime);
  const rawGhi = Math.max(0, interpolateHourly(climate.solar, t));
  const ghi = position.altitude > 0 ? rawGhi : 0;
  const split = splitIrradiance(ghi, position, climate.dayOfYear);

  let glazingGain = 0;
  let opaqueGain = 0;
  let facadeIrradiance = 0;

  for (const o of ORIENTATIONS) {
    const surfaceIrradiance = irradianceOnSurface(
      split,
      position,
      ORIENTATION_AZIMUTH[o],
      90,
      climate.albedo
    );
    if (o === design.openingOrientation) facadeIrradiance = surfaceIrradiance;

    const glazed = envelope.openingByFacade[o];
    glazingGain += surfaceIrradiance * glazed * GLAZING.shgc * FRAME_FACTOR;

    // Sol-air: absorbed radiation lifts the outer surface temperature by
    // alpha.I/h_o, and a fraction U/h_o of that reaches the interior.
    const opaqueArea = Math.max(0, envelope.facadeAreas[o] - glazed);
    opaqueGain +=
      (design.solarAbsorptivity * surfaceIrradiance * opaqueArea * envelope.uWall) /
      H_EXTERNAL;
  }

  const roofIrradiance = irradianceOnSurface(split, position, 0, 0, climate.albedo);
  opaqueGain +=
    (design.solarAbsorptivity * roofIrradiance * envelope.roofArea * envelope.uRoof) /
    H_EXTERNAL;

  return { solar: glazingGain + opaqueGain, facadeIrradiance, irradiance: ghi, position };
}

function internalGainAt(t: number): number {
  const hour = Math.floor(t) % 24;
  return INTERNAL_GAIN_BASE + (hour >= 18 && hour <= 22 ? INTERNAL_GAIN_EVENING : 0);
}

export function simulateShelter(
  design: ShelterDesign,
  climate: ClimateProfile
): SimulationResult {
  const envelope = computeEnvelope(design, climate);
  const dt = 1 / SUB_STEPS;
  const dtSeconds = dt * 3600;

  const comfortMin = climate.comfortMin;
  const comfortMax = climate.comfortMax;

  // Start from the daily mean ambient; four cycles wash out the initial guess.
  let indoor = climate.ambient.reduce((s, v) => s + v, 0) / 24 + 6;

  const hours: HourResult[] = [];
  let comfortHours = 0;
  let coldDegreeHours = 0;
  let overheatDegreeHours = 0;
  let solarEnergyWh = 0;
  let peakSolarGainW = 0;
  const losses: LossBreakdown = {
    walls: 0,
    roof: 0,
    openings: 0,
    infiltration: 0,
    ground: 0,
  };

  const infiltrationUA = (envelope.ach * envelope.volume * AIR_HEAT_CAPACITY) / 3600;

  for (let day = 0; day <= SPIN_UP_DAYS; day++) {
    const recording = day === SPIN_UP_DAYS;

    for (let h = 0; h < 24; h++) {
      let accIndoor = 0;
      let accSolar = 0;
      let accWall = 0;
      let accRoof = 0;
      let accOpening = 0;
      let accInfiltration = 0;
      let accGround = 0;
      let accIrradiance = 0;
      let accFacade = 0;
      let accInternal = 0;
      let daylight = false;

      for (let s = 0; s < SUB_STEPS; s++) {
        const t = h + (s + 0.5) * dt;
        const outdoor = interpolateHourly(climate.ambient, t);
        const gains = solarGainAt(t, design, climate, envelope);
        const internal = internalGainAt(t);
        if (gains.position.altitude > 0) daylight = true;

        const deltaT = indoor - outdoor;
        const wallLoss = envelope.uWall * envelope.netWallArea * deltaT;
        const roofLoss = envelope.uRoof * envelope.roofArea * deltaT;
        const openingLoss = envelope.uOpening * envelope.openingArea * deltaT;
        const infiltrationLoss = infiltrationUA * deltaT;
        const groundLoss =
          envelope.uFloor * envelope.floorArea * (indoor - climate.groundTemp);

        const net =
          gains.solar +
          internal -
          wallLoss -
          roofLoss -
          openingLoss -
          infiltrationLoss -
          groundLoss;

        indoor += (net * dtSeconds) / envelope.capacitance;

        if (recording) {
          accIndoor += indoor;
          accSolar += gains.solar;
          accWall += wallLoss;
          accRoof += roofLoss;
          accOpening += openingLoss;
          accInfiltration += infiltrationLoss;
          accGround += groundLoss;
          accIrradiance += gains.irradiance;
          accFacade += gains.facadeIrradiance;
          accInternal += internal;

          if (indoor >= comfortMin && indoor <= comfortMax) comfortHours += dt;
          if (indoor < comfortMin) coldDegreeHours += (comfortMin - indoor) * dt;
          if (indoor > comfortMax) overheatDegreeHours += (indoor - comfortMax) * dt;

          solarEnergyWh += gains.solar * dt;
          peakSolarGainW = Math.max(peakSolarGainW, gains.solar);

          losses.walls += Math.max(0, wallLoss) * dt;
          losses.roof += Math.max(0, roofLoss) * dt;
          losses.openings += Math.max(0, openingLoss) * dt;
          losses.infiltration += Math.max(0, infiltrationLoss) * dt;
          losses.ground += Math.max(0, groundLoss) * dt;
        }
      }

      if (recording) {
        const mean = (v: number) => v / SUB_STEPS;
        hours.push({
          hour: h,
          outdoor: climate.ambient[h],
          indoor: mean(accIndoor),
          irradiance: mean(accIrradiance),
          facadeIrradiance: mean(accFacade),
          solarGain: mean(accSolar),
          internalGain: mean(accInternal),
          wallLoss: mean(accWall),
          roofLoss: mean(accRoof),
          openingLoss: mean(accOpening),
          infiltrationLoss: mean(accInfiltration),
          groundLoss: mean(accGround),
          netFlux: mean(
            accSolar +
              accInternal -
              accWall -
              accRoof -
              accOpening -
              accInfiltration -
              accGround
          ),
          daylight,
        });
      }
    }
  }

  const indoorSeries = hours.map((h) => h.indoor);
  const outdoorSeries = hours.map((h) => h.outdoor);
  const minIndoor = Math.min(...indoorSeries);
  const maxIndoor = Math.max(...indoorSeries);
  const minOutdoor = Math.min(...outdoorSeries);
  const maxOutdoor = Math.max(...outdoorSeries);
  const meanIndoor = indoorSeries.reduce((s, v) => s + v, 0) / 24;
  const meanOutdoor = outdoorSeries.reduce((s, v) => s + v, 0) / 24;

  const totalLossWh =
    losses.walls + losses.roof + losses.openings + losses.infiltration + losses.ground;
  const share = (v: number): number => (totalLossWh > 0 ? (v / totalLossWh) * 100 : 0);

  const uplift = maxIndoor - minOutdoor;
  const nightRetentionPct =
    uplift > 0.5 ? Math.max(0, Math.min(100, ((minIndoor - minOutdoor) / uplift) * 100)) : 0;

  const metrics: SimulationMetrics = {
    comfortHours,
    minIndoor,
    maxIndoor,
    meanIndoor,
    minOutdoor,
    maxOutdoor,
    indoorSwing: maxIndoor - minIndoor,
    outdoorSwing: maxOutdoor - minOutdoor,
    peakSolarGainW,
    solarGainKWh: solarEnergyWh / 1000,
    totalLossKWh: totalLossWh / 1000,
    nightRetentionPct,
    coldDegreeHours,
    overheatDegreeHours,
    meanUplift: meanIndoor - meanOutdoor,
    losses: {
      walls: losses.walls / 1000,
      roof: losses.roof / 1000,
      openings: losses.openings / 1000,
      infiltration: losses.infiltration / 1000,
      ground: losses.ground / 1000,
    },
    lossShare: {
      walls: share(losses.walls),
      roof: share(losses.roof),
      openings: share(losses.openings),
      infiltration: share(losses.infiltration),
      ground: share(losses.ground),
    },
  };

  return { design, climate, envelope, hours, metrics, comfortMin, comfortMax };
}
