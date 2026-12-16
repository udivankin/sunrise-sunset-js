/**
 * Sunrise, sunset, twilight and solar position
 * Based on NREL's Solar Position Algorithm for Solar Radiation Applications
 *
 * @module sunrise-sunset-js
 */

import {
  SpaData,
  SpaFunction,
  SpaOptions,
  SolarPosition,
  TwilightTimes,
} from './types';
import {
  ZENITH_CIVIL_TWILIGHT,
  ZENITH_NAUTICAL_TWILIGHT,
  ZENITH_ASTRONOMICAL_TWILIGHT,
  ZENITH_GOLDEN_HOUR,
  ZENITH_BLUE_HOUR,
} from './constants';
import { fractionalHourToDate } from './utils/time';
import {
  initSpaFromDate,
  spaCalculate,
  isValidSunTime,
} from './spa';

// Re-export types for consumers
export type { SpaOptions, SolarPosition, TwilightTimes } from './types';

/**
 * Event altitudes for twilight, golden hour and blue hour, in degrees.
 * Order matters: see twilightFromSpa.
 */
const TWILIGHT_ALTITUDES = [
  90 - ZENITH_CIVIL_TWILIGHT,
  90 - ZENITH_NAUTICAL_TWILIGHT,
  90 - ZENITH_ASTRONOMICAL_TWILIGHT,
  90 - ZENITH_GOLDEN_HOUR,
  90 - ZENITH_BLUE_HOUR,
];

/**
 * Run the SPA for a date. Returns null for invalid input (out of range,
 * NaN, Infinity, an invalid Date or an unknown timezoneId).
 */
function runSpa(
  latitude: number,
  longitude: number,
  date: Date,
  options: SpaOptions | undefined,
  spaFunction: SpaFunction,
  altitudes: number[] = []
): SpaData | null {
  const spa = initSpaFromDate(date, latitude, longitude, options, spaFunction, altitudes);
  return spaCalculate(spa) === 0 ? spa : null;
}

/** Fractional hours of the SPA day as a Date, or null when the event does not exist */
function spaTimeToDate(spa: SpaData, hours: number): Date | null {
  if (!isValidSunTime(hours)) {
    return null;
  }
  return fractionalHourToDate(spa.year, spa.month, spa.day, hours, spa.timezone);
}

function twilightFromSpa(spa: SpaData): TwilightTimes {
  const toDate = (hours: number) => spaTimeToDate(spa, hours);
  const [civil, nautical, astronomical, golden, blue] = spa.customRiseSet;
  const sunrise = toDate(spa.sunrise);
  const sunset = toDate(spa.sunset);

  return {
    civilDawn: toDate(civil.rise),
    civilDusk: toDate(civil.set),
    nauticalDawn: toDate(nautical.rise),
    nauticalDusk: toDate(nautical.set),
    astronomicalDawn: toDate(astronomical.rise),
    astronomicalDusk: toDate(astronomical.set),
    goldenHour: {
      morning: { start: sunrise, end: toDate(golden.rise) },
      evening: { start: toDate(golden.set), end: sunset },
    },
    blueHour: {
      morning: { start: toDate(blue.rise), end: sunrise },
      evening: { start: sunset, end: toDate(blue.set) },
    },
  };
}

/**
 * Get the sunrise time for a given location and date
 *
 * Sunrise, solar noon and sunset are those of the local calendar day of
 * `date` (in `timezone`, `timezoneId` or the runtime's timezone). Sunrise is
 * the one before that day's solar noon, so at high latitudes it can fall
 * on the day before.
 *
 * @param latitude - Observer latitude in degrees (positive north)
 * @param longitude - Observer longitude in degrees (positive east)
 * @param date - Date for calculation (defaults to current date/time)
 * @param options - Optional SPA calculation options
 * @returns Date object representing sunrise time, or null if the sun does not
 *   rise before solar noon that day (polar day or night) or the input is invalid
 *
 * @example
 * ```typescript
 * const sunrise = getSunrise(51.5074, -0.1278); // London
 * console.log(sunrise?.toLocaleTimeString());
 * ```
 */
export function getSunrise(
  latitude: number,
  longitude: number,
  date: Date = new Date(),
  options?: SpaOptions
): Date | null {
  const spa = runSpa(latitude, longitude, date, options, SpaFunction.SPA_RTS);
  return spa && spaTimeToDate(spa, spa.sunrise);
}

/**
 * Get the sunset time for a given location and date
 *
 * Sunset is the one after the local day's solar noon, so at high latitudes it
 * can fall after midnight, on the next day.
 *
 * @param latitude - Observer latitude in degrees (positive north)
 * @param longitude - Observer longitude in degrees (positive east)
 * @param date - Date for calculation (defaults to current date/time)
 * @param options - Optional SPA calculation options
 * @returns Date object representing sunset time, or null if the sun does not
 *   set after solar noon that day (polar day or night) or the input is invalid
 *
 * @example
 * ```typescript
 * const sunset = getSunset(51.5074, -0.1278); // London
 * console.log(sunset?.toLocaleTimeString());
 * ```
 */
export function getSunset(
  latitude: number,
  longitude: number,
  date: Date = new Date(),
  options?: SpaOptions
): Date | null {
  const spa = runSpa(latitude, longitude, date, options, SpaFunction.SPA_RTS);
  return spa && spaTimeToDate(spa, spa.sunset);
}

/**
 * Get the solar noon (sun transit) time for a given location and date
 *
 * @param latitude - Observer latitude in degrees (positive north)
 * @param longitude - Observer longitude in degrees (positive east)
 * @param date - Date for calculation (defaults to current date/time)
 * @param options - Optional SPA calculation options
 * @returns Date object representing solar noon time, or null if the input is invalid
 *
 * @example
 * ```typescript
 * const noon = getSolarNoon(51.5074, -0.1278); // London
 * console.log(noon?.toLocaleTimeString());
 * ```
 */
export function getSolarNoon(
  latitude: number,
  longitude: number,
  date: Date = new Date(),
  options?: SpaOptions
): Date | null {
  const spa = runSpa(latitude, longitude, date, options, SpaFunction.SPA_RTS);
  return spa && spaTimeToDate(spa, spa.suntransit);
}

/**
 * Get the solar position (zenith, azimuth, elevation, etc.) at an instant
 *
 * @param latitude - Observer latitude in degrees (positive north)
 * @param longitude - Observer longitude in degrees (positive east)
 * @param date - Date for calculation (defaults to current date/time)
 * @param options - Optional SPA calculation options
 * @returns Solar position object, or null if the input is invalid
 *
 * @example
 * ```typescript
 * const position = getSolarPosition(51.5074, -0.1278);
 * console.log(`Sun is at ${position?.elevation}° elevation, ${position?.azimuth}° azimuth`);
 * ```
 */
export function getSolarPosition(
  latitude: number,
  longitude: number,
  date: Date = new Date(),
  options?: SpaOptions
): SolarPosition | null {
  const spa = runSpa(latitude, longitude, date, options, SpaFunction.SPA_ZA_INC);

  if (!spa) {
    return null;
  }

  return {
    zenith: spa.zenith,
    azimuth: spa.azimuth,
    azimuthAstro: spa.azimuthAstro,
    elevation: spa.e,
    rightAscension: spa.alpha,
    declination: spa.delta,
    hourAngle: spa.h,
    incidence: spa.incidence,
  };
}

/**
 * Get civil, nautical, and astronomical twilight times, golden hour and blue hour
 *
 * Civil twilight: Sun is 6° below the horizon
 * Nautical twilight: Sun is 12° below the horizon
 * Astronomical twilight: Sun is 18° below the horizon
 *
 * Dawn is before the local day's solar noon and dusk after it. A time is null
 * when the sun does not cross that altitude on that side of solar noon.
 *
 * @param latitude - Observer latitude in degrees (positive north)
 * @param longitude - Observer longitude in degrees (positive east)
 * @param date - Date for calculation (defaults to current date/time)
 * @param options - Optional SPA calculation options
 * @returns Twilight times object, or null if the input is invalid
 *
 * @example
 * ```typescript
 * const twilight = getTwilight(51.5074, -0.1278);
 * console.log(`Civil dawn: ${twilight?.civilDawn?.toLocaleTimeString()}`);
 * console.log(`Civil dusk: ${twilight?.civilDusk?.toLocaleTimeString()}`);
 * ```
 */
export function getTwilight(
  latitude: number,
  longitude: number,
  date: Date = new Date(),
  options?: SpaOptions
): TwilightTimes | null {
  const spa = runSpa(latitude, longitude, date, options, SpaFunction.SPA_RTS, TWILIGHT_ALTITUDES);
  return spa && twilightFromSpa(spa);
}

/**
 * Get all sun times for a given location and date in a single call
 * More efficient than calling individual functions separately
 *
 * @param latitude - Observer latitude in degrees (positive north)
 * @param longitude - Observer longitude in degrees (positive east)
 * @param date - Date for calculation (defaults to current date/time)
 * @param options - Optional SPA calculation options
 * @returns Object containing sunrise, sunset, solar noon, and twilight times
 *   (all null if the input is invalid)
 *
 * @example
 * ```typescript
 * const times = getSunTimes(51.5074, -0.1278);
 * console.log(`Sunrise: ${times.sunrise?.toLocaleTimeString()}`);
 * console.log(`Sunset: ${times.sunset?.toLocaleTimeString()}`);
 * console.log(`Solar noon: ${times.solarNoon?.toLocaleTimeString()}`);
 * ```
 */
export function getSunTimes(
  latitude: number,
  longitude: number,
  date: Date = new Date(),
  options?: SpaOptions
): {
  sunrise: Date | null;
  sunset: Date | null;
  solarNoon: Date | null;
  twilight: TwilightTimes | null;
} {
  const spa = runSpa(latitude, longitude, date, options, SpaFunction.SPA_RTS, TWILIGHT_ALTITUDES);

  if (!spa) {
    return { sunrise: null, sunset: null, solarNoon: null, twilight: null };
  }

  return {
    sunrise: spaTimeToDate(spa, spa.sunrise),
    sunset: spaTimeToDate(spa, spa.sunset),
    solarNoon: spaTimeToDate(spa, spa.suntransit),
    twilight: twilightFromSpa(spa),
  };
}
