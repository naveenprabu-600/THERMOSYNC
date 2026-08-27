import { irradianceOnSurface, solarPosition, splitIrradiance } from './solar';
import { ORIENTATIONS, ORIENTATION_AZIMUTH, type ClimateProfile, type Orientation } from './types';

const STEPS_PER_HOUR = 6;
const IST_MERIDIAN = 82.5;

export interface FacadeSolar {
  orientation: Orientation;
  /** Daily incident solar energy on that vertical façade, kWh/m² */
  daily: number;
  /** Peak instantaneous irradiance on that façade, W/m² */
  peak: number;
  /** Clock hour at which the peak occurs */
  peakHour: number;
}

function interpolateHourly(series: number[], t: number): number {
  const x = t - 0.5;
  const i = Math.floor(x);
  const frac = x - i;
  const a = series[(((i % 24) + 24) % 24)];
  const b = series[((((i + 1) % 24) + 24) % 24)];
  return a + (b - a) * frac;
}

/**
 * Integrates the incident solar energy on each vertical façade and on the
 * roof for the design day. This is what makes the orientation advice factual
 * rather than a rule of thumb: at 34°N in winter a south wall genuinely
 * out-collects a horizontal roof.
 */
export function facadeSolarTotals(climate: ClimateProfile): {
  facades: FacadeSolar[];
  roofDaily: number;
  best: FacadeSolar;
} {
  const dt = 1 / STEPS_PER_HOUR;
  const totals: Record<Orientation, number> = { North: 0, East: 0, South: 0, West: 0 };
  const peaks: Record<Orientation, number> = { North: 0, East: 0, South: 0, West: 0 };
  const peakHours: Record<Orientation, number> = { North: 0, East: 0, South: 0, West: 0 };
  let roofTotal = 0;

  for (let step = 0; step < 24 * STEPS_PER_HOUR; step++) {
    const t = (step + 0.5) * dt;
    const solarTime = t - (IST_MERIDIAN - climate.longitude) / 15;
    const position = solarPosition(climate.latitude, climate.dayOfYear, solarTime);
    const ghi = position.altitude > 0 ? Math.max(0, interpolateHourly(climate.solar, t)) : 0;
    const split = splitIrradiance(ghi, position, climate.dayOfYear);

    for (const o of ORIENTATIONS) {
      const value = irradianceOnSurface(split, position, ORIENTATION_AZIMUTH[o], 90, climate.albedo);
      totals[o] += value * dt;
      if (value > peaks[o]) {
        peaks[o] = value;
        peakHours[o] = t;
      }
    }
    roofTotal += irradianceOnSurface(split, position, 0, 0, climate.albedo) * dt;
  }

  const facades: FacadeSolar[] = ORIENTATIONS.map((o) => ({
    orientation: o,
    daily: totals[o] / 1000,
    peak: peaks[o],
    peakHour: peakHours[o],
  })).sort((a, b) => b.daily - a.daily);

  return { facades, roofDaily: roofTotal / 1000, best: facades[0] };
}
