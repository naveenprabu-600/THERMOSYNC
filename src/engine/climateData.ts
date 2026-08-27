import type { ClimateProfile } from './types';

/**
 * Climate profiles are 24-hour *design day* datasets, not measured time series.
 * The Leh profile represents a clear cold-season day at 3 500 m: a very large
 * diurnal swing, a hard night-time minimum, and an exceptionally strong solar
 * resource — the exact combination that makes passive design worthwhile there.
 */

export const LEH_WINTER: ClimateProfile = {
  id: 'leh-winter',
  name: 'Ladakh Cold-Season Design Day',
  region: 'Leh, Ladakh',
  latitude: 34.15,
  longitude: 77.58,
  altitude: 3500,
  dayOfYear: 15,
  season: 'Cold-season clear design day',
  ambient: [
    -5.9, -6.7, -7.3, -7.8, -8.2, -8.5, -8.7, -8.1, -6.1, -3.1, 0.1, 2.9, 4.9, 6.4, 7.3,
    7.5, 6.3, 3.9, 0.9, -1.1, -2.6, -3.8, -4.7, -5.4,
  ],
  solar: [0, 0, 0, 0, 0, 0, 0, 20, 145, 295, 425, 535, 605, 600, 530, 415, 265, 95, 5, 0, 0, 0, 0, 0],
  windSpeed: 3.0,
  sunshineHours: 8.4,
  groundTemp: 6,
  albedo: 0.45,
  annualSolarResource: '1 900 – 2 100 kWh/m²·yr',
  cloudFreeDays: '300+',
  comfortMin: 12,
  comfortMax: 26,
};

/**
 * User-editable deviations from the base profile. The "Custom climate" option
 * in the Design Lab drives these; the Ladakh preset resets them to zero.
 */
export interface ClimateOverrides {
  /** Shifts the whole ambient curve, K */
  tempShift: number;
  /** Scales the diurnal swing about its daily mean, 0.4–1.6 */
  swingScale: number;
  /** Scales the solar resource, 0.3–1.3 */
  solarScale: number;
  /** Mean wind speed, m/s */
  windSpeed: number;
}

export const DEFAULT_OVERRIDES: ClimateOverrides = {
  tempShift: 0,
  swingScale: 1,
  solarScale: 1,
  windSpeed: LEH_WINTER.windSpeed,
};

export const CLIMATE_OPTIONS = [
  { id: 'leh-winter', label: 'Leh, Ladakh', sub: 'Ladakh winter design day' },
  { id: 'custom', label: 'Custom climate', sub: 'Derived from the Ladakh profile' },
] as const;

const round1 = (v: number) => Math.round(v * 10) / 10;

/**
 * Builds the effective climate for a design. For `leh-winter` this is the
 * untouched preset; for `custom` the overrides are applied to it.
 */
export function resolveClimate(
  climateId: string,
  overrides: ClimateOverrides
): ClimateProfile {
  if (climateId !== 'custom') return LEH_WINTER;

  const base = LEH_WINTER;
  const mean = base.ambient.reduce((s, v) => s + v, 0) / base.ambient.length;
  const ambient = base.ambient.map((v) =>
    round1(mean + (v - mean) * overrides.swingScale + overrides.tempShift)
  );
  const solar = base.solar.map((v) => Math.round(v * overrides.solarScale));
  const dailySolar = solar.reduce((s, v) => s + v, 0);

  return {
    ...base,
    id: 'custom',
    name: 'Custom Climate Profile',
    region: 'User-defined site',
    season: 'Derived from Ladakh winter',
    ambient,
    solar,
    windSpeed: overrides.windSpeed,
    sunshineHours: round1(base.sunshineHours * Math.min(1.15, overrides.solarScale)),
    groundTemp: round1(base.groundTemp + overrides.tempShift * 0.6),
    annualSolarResource: `${Math.round((dailySolar / 1000) * 330)} kWh/m²·yr (est.)`,
  };
}

/** Daily solar energy on the horizontal, kWh/m². */
export function dailySolarEnergy(climate: ClimateProfile): number {
  return climate.solar.reduce((s, v) => s + v, 0) / 1000;
}

/** Mean daily ambient temperature, °C. */
export function meanAmbient(climate: ClimateProfile): number {
  return climate.ambient.reduce((s, v) => s + v, 0) / climate.ambient.length;
}
