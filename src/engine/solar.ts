/**
 * Deterministic solar geometry.
 *
 * Everything here is standard textbook solar-position and surface-irradiance
 * maths (Duffie & Beckman). It is what makes orientation a *real* input:
 * a south-facing wall at 34°N in winter receives substantially more energy
 * than a horizontal one, and the model reproduces that.
 */

const DEG = Math.PI / 180;

export interface SolarPosition {
  /** Solar altitude above the horizon, degrees */
  altitude: number;
  /** Solar azimuth measured from due south, positive towards west, degrees */
  azimuth: number;
}

/** Solar declination for a day of year, degrees (Cooper's equation). */
export function declination(dayOfYear: number): number {
  return 23.45 * Math.sin(DEG * ((360 * (284 + dayOfYear)) / 365));
}

/** Extraterrestrial normal irradiance for a day of year, W/m². */
export function extraterrestrialNormal(dayOfYear: number): number {
  return 1367 * (1 + 0.033 * Math.cos(DEG * ((360 * dayOfYear) / 365)));
}

/**
 * Sun position for a given apparent solar time (decimal hours, 12.0 = solar noon).
 */
export function solarPosition(
  latitude: number,
  dayOfYear: number,
  solarTimeHours: number
): SolarPosition {
  const dec = declination(dayOfYear) * DEG;
  const lat = latitude * DEG;
  const hourAngle = (solarTimeHours - 12) * 15 * DEG;

  const sinAlt =
    Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(hourAngle);
  const altitude = Math.asin(Math.max(-1, Math.min(1, sinAlt)));

  const azimuth = Math.atan2(
    Math.sin(hourAngle),
    Math.cos(hourAngle) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat)
  );

  return { altitude: altitude / DEG, azimuth: azimuth / DEG };
}

/**
 * Erbs correlation — splits global horizontal irradiance into its diffuse
 * fraction using the clearness index.
 */
export function erbsDiffuseFraction(kt: number): number {
  if (kt <= 0.22) return 1 - 0.09 * kt;
  if (kt <= 0.8) {
    return (
      0.9511 -
      0.1604 * kt +
      4.388 * kt * kt -
      16.638 * kt * kt * kt +
      12.336 * kt * kt * kt * kt
    );
  }
  return 0.165;
}

export interface IrradianceSplit {
  /** Global horizontal, W/m² */
  ghi: number;
  /** Diffuse horizontal, W/m² */
  dhi: number;
  /** Direct normal, W/m² */
  dni: number;
}

export function splitIrradiance(
  ghi: number,
  position: SolarPosition,
  dayOfYear: number
): IrradianceSplit {
  const sinAlt = Math.sin(position.altitude * DEG);
  if (ghi <= 0 || sinAlt <= 0.02) {
    return { ghi: Math.max(0, ghi), dhi: Math.max(0, ghi), dni: 0 };
  }
  const i0 = extraterrestrialNormal(dayOfYear) * sinAlt;
  const kt = Math.max(0, Math.min(1, ghi / i0));
  const dhi = ghi * erbsDiffuseFraction(kt);
  const dni = Math.max(0, (ghi - dhi) / sinAlt);
  return { ghi, dhi, dni: Math.min(dni, 1100) };
}

/**
 * Total irradiance on an arbitrarily oriented plane using the isotropic sky
 * model. `surfaceAzimuth` is measured from due south, positive west.
 * `tilt` is 90° for a wall, 0° for a flat roof.
 */
export function irradianceOnSurface(
  split: IrradianceSplit,
  position: SolarPosition,
  surfaceAzimuth: number,
  tilt: number,
  albedo: number
): number {
  if (position.altitude <= 0) return 0;
  const tiltRad = tilt * DEG;
  const altRad = position.altitude * DEG;
  const relAz = (position.azimuth - surfaceAzimuth) * DEG;

  const cosIncidence =
    Math.cos(altRad) * Math.cos(relAz) * Math.sin(tiltRad) +
    Math.sin(altRad) * Math.cos(tiltRad);

  const beam = split.dni * Math.max(0, cosIncidence);
  const sky = split.dhi * ((1 + Math.cos(tiltRad)) / 2);
  const ground = split.ghi * albedo * ((1 - Math.cos(tiltRad)) / 2);

  return beam + sky + ground;
}

/** Sunrise / sunset in apparent solar hours for the given day. */
export function daylightWindow(
  latitude: number,
  dayOfYear: number
): { sunrise: number; sunset: number; dayLength: number } {
  const dec = declination(dayOfYear) * DEG;
  const lat = latitude * DEG;
  const cosH = -Math.tan(lat) * Math.tan(dec);
  if (cosH >= 1) return { sunrise: 12, sunset: 12, dayLength: 0 };
  if (cosH <= -1) return { sunrise: 0, sunset: 24, dayLength: 24 };
  const h = Math.acos(cosH) / DEG / 15;
  return { sunrise: 12 - h, sunset: 12 + h, dayLength: 2 * h };
}
