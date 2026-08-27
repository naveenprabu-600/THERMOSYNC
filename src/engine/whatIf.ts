import { ROOF_MATERIALS, WALL_MATERIALS } from './materials';
import { simulateShelter } from './simulateShelter';
import {
  ORIENTATIONS,
  THERMAL_MASS_LEVELS,
  type ClimateProfile,
  type ShelterDesign,
  type SimulationResult,
} from './types';

/**
 * What-If Lab: change exactly one variable and see the whole 24-hour response
 * move. Everything is re-simulated — nothing is interpolated from the
 * current result.
 */

export interface WhatIfOption {
  value: string | number;
  label: string;
}

export interface WhatIfParameter {
  key: string;
  label: string;
  /** Short description of the physical mechanism this variable acts through */
  mechanism: string;
  options: WhatIfOption[];
  current: (design: ShelterDesign) => string | number;
  apply: (design: ShelterDesign, value: string | number) => ShelterDesign;
  format: (value: string | number) => string;
}

export const WHAT_IF_PARAMETERS: WhatIfParameter[] = [
  {
    key: 'roofInsulationMm',
    label: 'Roof insulation',
    mechanism: 'Adds thermal resistance to the surface with the clearest view of the night sky.',
    options: [0, 20, 40, 60, 80, 100, 120, 150].map((v) => ({ value: v, label: `${v} mm` })),
    current: (d) => d.roofInsulationMm,
    apply: (d, v) => ({ ...d, roofInsulationMm: Number(v) }),
    format: (v) => `${v} mm`,
  },
  {
    key: 'wallInsulationMm',
    label: 'Wall insulation',
    mechanism: 'Lowers the U-value of the largest area in the envelope.',
    options: [0, 20, 40, 60, 80, 100, 120, 150].map((v) => ({ value: v, label: `${v} mm` })),
    current: (d) => d.wallInsulationMm,
    apply: (d, v) => ({ ...d, wallInsulationMm: Number(v) }),
    format: (v) => `${v} mm`,
  },
  {
    key: 'openingPct',
    label: 'Opening area',
    mechanism: 'Trades night-time conduction and leakage against daytime solar aperture.',
    options: [0, 4, 8, 12, 16, 20, 24, 28].map((v) => ({ value: v, label: `${v}%` })),
    current: (d) => d.openingPct,
    apply: (d, v) => ({ ...d, openingPct: Number(v) }),
    format: (v) => `${v}%`,
  },
  {
    key: 'openingOrientation',
    label: 'Opening façade',
    mechanism: 'Determines how much of the available solar resource the aperture actually sees.',
    options: ORIENTATIONS.map((o) => ({ value: o, label: `${o}-facing` })),
    current: (d) => d.openingOrientation,
    apply: (d, v) => ({ ...d, openingOrientation: v as ShelterDesign['openingOrientation'] }),
    format: (v) => `${v}-facing`,
  },
  {
    key: 'orientation',
    label: 'Shelter orientation',
    mechanism: 'Rotates the long façade, changing which elevation carries the largest area.',
    options: ORIENTATIONS.map((o) => ({ value: o, label: `${o}-facing` })),
    current: (d) => d.orientation,
    apply: (d, v) => ({ ...d, orientation: v as ShelterDesign['orientation'] }),
    format: (v) => `Long façade ${v}`,
  },
  {
    key: 'thermalMass',
    label: 'Thermal mass',
    mechanism: 'Sets how much solar surplus can be stored during the day and released at night.',
    options: THERMAL_MASS_LEVELS.map((m) => ({ value: m, label: m })),
    current: (d) => d.thermalMass,
    apply: (d, v) => ({ ...d, thermalMass: v as ShelterDesign['thermalMass'] }),
    format: (v) => `${v} mass`,
  },
  {
    key: 'wallMaterialId',
    label: 'Wall construction',
    mechanism: 'Changes conductivity, stored heat and airtightness together.',
    options: WALL_MATERIALS.map((m) => ({ value: m.id, label: m.name })),
    current: (d) => d.wallMaterialId,
    apply: (d, v) => ({ ...d, wallMaterialId: String(v) }),
    format: (v) => WALL_MATERIALS.find((m) => m.id === v)?.name ?? String(v),
  },
  {
    key: 'roofMaterialId',
    label: 'Roof construction',
    mechanism: 'Changes the resistance and stored heat of the upper envelope.',
    options: ROOF_MATERIALS.map((m) => ({ value: m.id, label: m.name })),
    current: (d) => d.roofMaterialId,
    apply: (d, v) => ({ ...d, roofMaterialId: String(v) }),
    format: (v) => ROOF_MATERIALS.find((m) => m.id === v)?.name ?? String(v),
  },
  {
    key: 'solarAbsorptivity',
    label: 'Solar absorptivity',
    mechanism: 'Sets how much incident radiation the opaque envelope converts into sol-air heat.',
    options: [0.2, 0.35, 0.5, 0.65, 0.8, 0.95].map((v) => ({
      value: v,
      label: `α ${v.toFixed(2)}`,
    })),
    current: (d) => d.solarAbsorptivity,
    apply: (d, v) => ({ ...d, solarAbsorptivity: Number(v) }),
    format: (v) => `α ${Number(v).toFixed(2)}`,
  },
];

export interface WhatIfDelta {
  label: string;
  unit: string;
  before: number;
  after: number;
  delta: number;
  /** True when a rise in this figure is an improvement */
  higherIsBetter: boolean;
  decimals: number;
}

export interface WhatIfOutcome {
  parameter: WhatIfParameter;
  fromValue: string | number;
  toValue: string | number;
  current: SimulationResult;
  variant: SimulationResult;
  deltas: WhatIfDelta[];
  /** Percentage change in daily envelope loss */
  lossChangePct: number;
}

export function runWhatIf(
  design: ShelterDesign,
  climate: ClimateProfile,
  parameter: WhatIfParameter,
  toValue: string | number,
  current: SimulationResult
): WhatIfOutcome {
  const variant = simulateShelter(parameter.apply(design, toValue), climate);
  const a = current.metrics;
  const b = variant.metrics;

  const deltas: WhatIfDelta[] = [
    {
      label: 'Comfort hours',
      unit: 'h',
      before: a.comfortHours,
      after: b.comfortHours,
      delta: b.comfortHours - a.comfortHours,
      higherIsBetter: true,
      decimals: 1,
    },
    {
      label: 'Minimum indoor',
      unit: '°C',
      before: a.minIndoor,
      after: b.minIndoor,
      delta: b.minIndoor - a.minIndoor,
      higherIsBetter: true,
      decimals: 1,
    },
    {
      label: 'Maximum indoor',
      unit: '°C',
      before: a.maxIndoor,
      after: b.maxIndoor,
      delta: b.maxIndoor - a.maxIndoor,
      higherIsBetter: false,
      decimals: 1,
    },
    {
      label: 'Daily heat loss',
      unit: 'kWh',
      before: a.totalLossKWh,
      after: b.totalLossKWh,
      delta: b.totalLossKWh - a.totalLossKWh,
      higherIsBetter: false,
      decimals: 1,
    },
    {
      label: 'Night retention',
      unit: '%',
      before: a.nightRetentionPct,
      after: b.nightRetentionPct,
      delta: b.nightRetentionPct - a.nightRetentionPct,
      higherIsBetter: true,
      decimals: 0,
    },
    {
      label: 'Indoor swing',
      unit: 'K',
      before: a.indoorSwing,
      after: b.indoorSwing,
      delta: b.indoorSwing - a.indoorSwing,
      higherIsBetter: false,
      decimals: 1,
    },
  ];

  return {
    parameter,
    fromValue: parameter.current(design),
    toValue,
    current,
    variant,
    deltas,
    lossChangePct:
      a.totalLossKWh > 0 ? ((b.totalLossKWh - a.totalLossKWh) / a.totalLossKWh) * 100 : 0,
  };
}
