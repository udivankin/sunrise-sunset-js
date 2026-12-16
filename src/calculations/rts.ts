/**
 * Sunrise, Transit, and Sunset (RTS) calculations for Solar Position Algorithm
 *
 * Follows NREL SPA (Reda & Andreas, TP-560-34302, Appendix A.2) for the
 * three-day right ascension / declination table, the interpolation and the
 * altitude formula. Two things differ from the single correction step of the
 * paper, so that the results stay valid at high latitudes and for any
 * altitude (twilight, golden hour, blue hour):
 *
 * - The transit is refined until it converges and is kept on the requested
 *   local day. Rise and set are then searched around that same transit.
 * - Rise and set are solved with a bracketed Newton iteration: the rise lies
 *   between the previous lower culmination and the transit, the set between
 *   the transit and the next lower culmination. An event that does not exist
 *   on that side (polar day, polar night, the first or last day of either) is
 *   reported as missing instead of being extrapolated.
 */

import { SUN_RADIUS, INVALID_VALUE } from '../constants';
import { JDSign } from '../types';
import {
  deg2rad,
  rad2deg,
  limitDegrees180pm,
  limitZero2one,
  limitMinutes,
} from '../utils/math';

/**
 * Calculate sun hour angle at rise/set for a given altitude
 * @param latitude - Observer latitude in degrees
 * @param deltaZero - Geocentric declination in degrees
 * @param h0Prime - Altitude of the event in degrees (negative below the horizon)
 * @returns Hour angle in degrees (0-180), or INVALID_VALUE if the sun does not
 *   reach that altitude at this declination
 */
export function sunHourAngleAtRiseSet(
  latitude: number,
  deltaZero: number,
  h0Prime: number
): number {
  const latitudeRad = deg2rad(latitude);
  const deltaZeroRad = deg2rad(deltaZero);

  const argument =
    (Math.sin(deg2rad(h0Prime)) -
      Math.sin(latitudeRad) * Math.sin(deltaZeroRad)) /
    (Math.cos(latitudeRad) * Math.cos(deltaZeroRad));

  if (Math.abs(argument) <= 1) {
    return rad2deg(Math.acos(argument));
  }

  return INVALID_VALUE;
}

/**
 * Calculate approximate sun transit time
 * @param alphaZero - Right ascension at 0h TT of the day, in degrees
 * @param longitude - Observer longitude in degrees
 * @param nu - Greenwich sidereal time at 0h UT of the day, in degrees
 * @returns Approximate transit time as day fraction (not wrapped)
 */
export function approxSunTransitTime(
  alphaZero: number,
  longitude: number,
  nu: number
): number {
  return (alphaZero - longitude - nu) / 360.0;
}

/**
 * Interpolate alpha or delta from the three-day table (A.2.10)
 * @param ad - Array of [yesterday, today, tomorrow] values
 * @param n - Day fraction from 0h TT of today
 * @returns Interpolated value
 */
export function rtsAlphaDeltaPrime(ad: number[], n: number): number {
  let a = ad[JDSign.JD_ZERO] - ad[JDSign.JD_MINUS];
  let b = ad[JDSign.JD_PLUS] - ad[JDSign.JD_ZERO];

  // Handle wraparound for right ascension (360° -> 0°)
  if (Math.abs(a) >= 2.0) {
    a = limitZero2one(a);
  }
  if (Math.abs(b) >= 2.0) {
    b = limitZero2one(b);
  }

  return ad[JDSign.JD_ZERO] + (n * (a + b + (b - a) * n)) / 2.0;
}

/**
 * Calculate sun altitude for RTS (A.2.13)
 * @param latitude - Observer latitude in degrees
 * @param deltaPrime - Declination in degrees
 * @param hPrime - Local hour angle in degrees
 * @returns Sun altitude in degrees
 */
export function rtsSunAltitude(
  latitude: number,
  deltaPrime: number,
  hPrime: number
): number {
  const latitudeRad = deg2rad(latitude);
  const deltaPrimeRad = deg2rad(deltaPrime);

  return rad2deg(
    Math.asin(
      Math.sin(latitudeRad) * Math.sin(deltaPrimeRad) +
        Math.cos(latitudeRad) *
          Math.cos(deltaPrimeRad) *
          Math.cos(deg2rad(hPrime))
    )
  );
}

/**
 * Calculate equation of time (A.1)
 * @param m - Sun mean longitude in degrees
 * @param alpha - Geocentric right ascension in degrees
 * @param delPsi - Nutation in longitude in degrees
 * @param epsilon - True obliquity in degrees
 * @returns Equation of time in minutes
 */
export function equationOfTime(
  m: number,
  alpha: number,
  delPsi: number,
  epsilon: number
): number {
  return limitMinutes(
    4.0 * (m - 0.0057183 - alpha + delPsi * Math.cos(deg2rad(epsilon)))
  );
}

/**
 * Everything needed to evaluate the sun's altitude at any moment of the day,
 * without calling the VSOP87 series again.
 */
export interface RtsContext {
  /** Geocentric right ascension at 0h TT of yesterday, today, tomorrow (degrees) */
  alpha: number[];
  /** Geocentric declination at 0h TT of yesterday, today, tomorrow (degrees) */
  delta: number[];
  /** Greenwich apparent sidereal time at 0h UT of today (degrees) */
  nu: number;
  latitude: number;
  longitude: number;
  /** TT - UT in seconds */
  deltaT: number;
}

interface SunAt {
  /** Geocentric altitude in degrees */
  altitude: number;
  /** Local hour angle in degrees (-180 to 180) */
  hourAngle: number;
  /** Declination in degrees */
  declination: number;
}

/**
 * Sun altitude, hour angle and declination at a day fraction of the RTS day
 * (A.2.8 to A.2.13)
 */
export function sunAt(ctx: RtsContext, m: number): SunAt {
  const nuM = ctx.nu + 360.985647 * m;
  const n = m + ctx.deltaT / 86400.0;
  const alphaPrime = rtsAlphaDeltaPrime(ctx.alpha, n);
  const declination = rtsAlphaDeltaPrime(ctx.delta, n);
  const hourAngle = limitDegrees180pm(nuM + ctx.longitude - alphaPrime);

  return {
    altitude: rtsSunAltitude(ctx.latitude, declination, hourAngle),
    hourAngle,
    declination,
  };
}

/** Convergence threshold for day fractions: about 1 ms */
const DAYFRAC_EPSILON = 1e-8;
const MAX_ITERATIONS = 50;

/**
 * Find the sun transit (upper culmination) on the RTS day.
 * @returns Day fraction from local midnight. It lies in [0, 1) unless the day
 *   has no transit at all, which can happen within a few seconds of midnight;
 *   it is then the transit closest to the day.
 */
export function findSunTransit(ctx: RtsContext): number {
  let m = limitZero2one(
    approxSunTransitTime(ctx.alpha[JDSign.JD_ZERO], ctx.longitude, ctx.nu)
  );
  let wrapped = false;

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    let next = m - sunAt(ctx, m).hourAngle / 360.0;

    // Keep the transit of the requested day: when the refinement crosses
    // midnight, the next transit is about one day later (or earlier).
    if ((next < 0 || next >= 1) && !wrapped) {
      next = limitZero2one(next);
      wrapped = true;
    }

    const done = Math.abs(next - m) < DAYFRAC_EPSILON;
    m = next;
    if (done) break;
  }

  return m;
}

/**
 * Solve altitude(m) = target on [lo, hi], where the altitude rises (rising
 * = true) or falls (rising = false) across the interval and the target lies
 * strictly between the altitudes at both ends.
 * Newton steps (the SPA correction of A.2.16) with a bisection fallback.
 */
function solveCrossing(
  ctx: RtsContext,
  lo: number,
  hi: number,
  target: number,
  rising: boolean,
  start: number
): number {
  // Keep the bracket so that f(below) < 0 < f(above), with f = altitude - target
  let below = rising ? lo : hi;
  let above = rising ? hi : lo;
  let m = start > lo && start < hi ? start : (lo + hi) / 2;

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    const sun = sunAt(ctx, m);
    const f = sun.altitude - target;

    if (f < 0) below = m;
    else above = m;

    const slope =
      360.0 *
      Math.cos(deg2rad(sun.declination)) *
      Math.cos(deg2rad(ctx.latitude)) *
      Math.sin(deg2rad(sun.hourAngle));

    // d(altitude)/dm = -slope / cos(altitude), in degrees per day. SPA's
    // correction leaves out the cos(altitude); with it this is a Newton step.
    let next = slope !== 0 ? m + (f * Math.cos(deg2rad(sun.altitude))) / slope : NaN;
    const left = Math.min(below, above);
    const right = Math.max(below, above);

    if (!(next > left && next < right)) {
      next = (below + above) / 2;
    }

    if (Math.abs(next - m) < DAYFRAC_EPSILON || right - left < DAYFRAC_EPSILON) {
      return next;
    }
    m = next;
  }

  return m;
}

/**
 * Rise and set times for any altitude, around a given transit.
 * @param ctx - RTS context
 * @param transit - Day fraction of the transit, from findSunTransit
 * @param altitude - Geometric altitude of the sun's centre for the event, in
 *   degrees (e.g. -0.8333 for sunrise, -6 for civil twilight)
 * @returns Day fractions from local midnight; null when the sun does not cross
 *   that altitude on that side of the transit. rise < transit < set whenever
 *   both are present.
 */
export function findRiseAndSet(
  ctx: RtsContext,
  transit: number,
  altitude: number
): { rise: number | null; set: number | null } {
  const top = sunAt(ctx, transit);

  // The sun never gets up to this altitude: polar night for this event
  if (top.altitude <= altitude) {
    return { rise: null, set: null };
  }

  // SPA's first guess (A.2.6), from the declination at transit
  const h0 = sunHourAngleAtRiseSet(ctx.latitude, top.declination, altitude);
  const h0Dfrac = h0 === INVALID_VALUE ? 0.25 : h0 / 360.0;

  const result: { rise: number | null; set: number | null } = { rise: null, set: null };

  const before = transit - 0.5;
  if (sunAt(ctx, before).altitude < altitude) {
    result.rise = solveCrossing(ctx, before, transit, altitude, true, transit - h0Dfrac);
  }

  const after = transit + 0.5;
  if (sunAt(ctx, after).altitude < altitude) {
    result.set = solveCrossing(ctx, transit, after, altitude, false, transit + h0Dfrac);
  }

  return result;
}

/**
 * RTS calculation result interface
 */
export interface RtsResult {
  /** Sunrise in fractional hours from local midnight (negative if on the day before), or INVALID_VALUE */
  sunrise: number;
  /** Solar noon/transit in fractional hours from local midnight */
  suntransit: number;
  /** Sunset in fractional hours from local midnight (24 or more if on the next day), or INVALID_VALUE */
  sunset: number;
  /** Sunrise hour angle in degrees, or INVALID_VALUE */
  srha: number;
  /** Sunset hour angle in degrees, or INVALID_VALUE */
  ssha: number;
  /** Sun transit altitude in degrees */
  sta: number;
  /** Rise and set, in fractional hours, for each of the extra altitudes asked for */
  custom: { rise: number; set: number }[];
}

/**
 * Build the RTS context: Greenwich sidereal time at 0h UT and the three-day
 * right ascension / declination table at 0h TT (A.2.1 to A.2.2).
 *
 * @param jdMidnight - Julian day of local midnight of the requested day
 * @param deltaT - TT - UT in seconds
 * @param calculateRaDec - Geocentric RA/Dec/sidereal time at a Julian day,
 *   with the given delta T added to get the ephemeris time
 */
export function createRtsContext(
  jdMidnight: number,
  latitude: number,
  longitude: number,
  deltaT: number,
  calculateRaDec: (jd: number, deltaT: number) => { alpha: number; delta: number; nu: number }
): RtsContext {
  const alpha: number[] = [];
  const delta: number[] = [];
  let nu = 0;

  for (let i = 0; i < JDSign.JD_COUNT; i++) {
    // As in NREL spa.c, the table is taken at 0h TT (delta T = 0); the
    // interpolation factor n = m + deltaT / 86400 then shifts UT to TT once.
    const result = calculateRaDec(jdMidnight + i - 1, 0);
    alpha[i] = result.alpha;
    delta[i] = result.delta;
    if (i === JDSign.JD_ZERO) {
      // spa.c takes nu from a call with delta T; it only changes through
      // nutation, by far less than a millisecond of time.
      nu = result.nu;
    }
  }

  return { alpha, delta, nu, latitude, longitude, deltaT };
}

/**
 * Calculate sun rise/transit/set times, and rise/set for extra altitudes.
 *
 * @param ctx - RTS context for the requested local day
 * @param atmosphericRefraction - Refraction at the horizon, in degrees
 * @param altitudes - Extra event altitudes in degrees (twilight etc.)
 */
export function calculateSunRiseTransitSet(
  ctx: RtsContext,
  atmosphericRefraction: number,
  altitudes: number[] = []
): RtsResult {
  const h0Prime = -1 * (SUN_RADIUS + atmosphericRefraction);
  const transit = findSunTransit(ctx);
  const sta = sunAt(ctx, transit).altitude;

  const toHours = (m: number | null): number => (m === null ? INVALID_VALUE : 24.0 * m);

  const main = findRiseAndSet(ctx, transit, h0Prime);
  const custom = altitudes.map((altitude) => {
    const times = findRiseAndSet(ctx, transit, altitude);
    return { rise: toHours(times.rise), set: toHours(times.set) };
  });

  return {
    sunrise: toHours(main.rise),
    suntransit: 24.0 * transit,
    sunset: toHours(main.set),
    srha: main.rise === null ? INVALID_VALUE : sunAt(ctx, main.rise).hourAngle,
    ssha: main.set === null ? INVALID_VALUE : sunAt(ctx, main.set).hourAngle,
    sta,
    custom,
  };
}
