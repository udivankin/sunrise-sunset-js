/**
 * Temporal API for sun times: accepts Temporal dates and returns
 * Temporal.Instant values. Needs a runtime with native Temporal.
 *
 * @module sunrise-sunset-js/temporal
 */

import {
  getSunrise as getDateSunrise,
  getSunset as getDateSunset,
  getSolarNoon as getDateSolarNoon,
  getSolarPosition as getDateSolarPosition,
  getTwilight as getDateTwilight,
  getSunTimes as getDateSunTimes,
} from './index';
import { SpaOptions, SolarPosition, TwilightTimes } from './types';
import { utcTimestamp } from './utils/time';

export type { SpaOptions, SolarPosition } from './types';

/*
 * Temporal types
 *
 * This module does not declare a global Temporal namespace: that would clash
 * with the real one from TypeScript's lib, @types/node or a polyfill. Each
 * type below is the global Temporal type when the program has one, and a
 * structural type with what this module needs when it does not.
 */

/** The global Temporal namespace's type, or undefined when there is none */
type GlobalTemporal = typeof globalThis extends { Temporal: infer T } ? T : undefined;

export interface TemporalInstantLike {
  readonly epochMilliseconds: number;
  toString(options?: unknown): string;
}

export interface TemporalZonedDateTimeLike {
  readonly epochMilliseconds: number;
  readonly timeZoneId: string;
  toInstant(): unknown;
  toPlainDate(): unknown;
  toString(options?: unknown): string;
}

export interface TemporalPlainDateLike {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  toPlainDateTime(time?: unknown): unknown;
}

export interface TemporalPlainDateTimeLike {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly millisecond: number;
  toZonedDateTime(timeZone: string): unknown;
}

type GlobalTemporalType<Name extends string, Fallback> = GlobalTemporal extends {
  [K in Name]: { prototype: infer T };
}
  ? T
  : Fallback;

/** Temporal.Instant, or TemporalInstantLike when the program has no Temporal types */
export type TemporalInstant = GlobalTemporalType<'Instant', TemporalInstantLike>;
/** Temporal.ZonedDateTime, or TemporalZonedDateTimeLike when the program has no Temporal types */
export type TemporalZonedDateTime = GlobalTemporalType<'ZonedDateTime', TemporalZonedDateTimeLike>;
/** Temporal.PlainDate, or TemporalPlainDateLike when the program has no Temporal types */
export type TemporalPlainDate = GlobalTemporalType<'PlainDate', TemporalPlainDateLike>;
/** Temporal.PlainDateTime, or TemporalPlainDateTimeLike when the program has no Temporal types */
export type TemporalPlainDateTime = GlobalTemporalType<'PlainDateTime', TemporalPlainDateTimeLike>;

export type TemporalDateInput =
  | Date
  | TemporalInstant
  | TemporalZonedDateTime
  | TemporalPlainDate
  | TemporalPlainDateTime;

export type TemporalTwilightTimes = {
  civilDawn: TemporalInstant | null;
  civilDusk: TemporalInstant | null;
  nauticalDawn: TemporalInstant | null;
  nauticalDusk: TemporalInstant | null;
  astronomicalDawn: TemporalInstant | null;
  astronomicalDusk: TemporalInstant | null;
  /** See TwilightTimes.goldenHour */
  goldenHour: {
    morning: { start: TemporalInstant | null; end: TemporalInstant | null };
    evening: { start: TemporalInstant | null; end: TemporalInstant | null };
  };
  /** See TwilightTimes.blueHour */
  blueHour: {
    morning: { start: TemporalInstant | null; end: TemporalInstant | null };
    evening: { start: TemporalInstant | null; end: TemporalInstant | null };
  };
};

export type TemporalSunTimes = {
  sunrise: TemporalInstant | null;
  sunset: TemporalInstant | null;
  solarNoon: TemporalInstant | null;
  twilight: TemporalTwilightTimes | null;
};

/* Runtime shapes, read structurally so that polyfills work too */

interface InstantShape {
  readonly epochMilliseconds: number;
  toZonedDateTimeISO(timeZone: string): unknown;
}

interface ZonedDateTimeShape {
  readonly epochMilliseconds: number;
  readonly timeZoneId?: string;
  toInstant(): unknown;
  toPlainDate(): unknown;
  toString(): string;
}

interface PlainDateTimeShape {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly millisecond: number;
  toZonedDateTime(timeZone: string): { readonly epochMilliseconds: number };
}

interface PlainDateShape {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  toPlainDateTime(time?: { hour?: number }): PlainDateTimeShape;
}

interface TemporalConstructor {
  Instant: {
    fromEpochMilliseconds(epochMilliseconds: number): TemporalInstant;
  };
}

function getNativeTemporal(): TemporalConstructor {
  const temporal = (globalThis as unknown as { Temporal?: TemporalConstructor }).Temporal;

  if (!temporal) {
    throw new Error(
      'Temporal is not available in this runtime. Use Node.js 26+ or a runtime with native Temporal support.'
    );
  }

  return temporal;
}

function isDate(value: unknown): value is Date {
  return value instanceof Date;
}

function isInstant(value: unknown): value is InstantShape {
  return (
    typeof (value as InstantShape).epochMilliseconds === 'number' &&
    typeof (value as InstantShape).toZonedDateTimeISO === 'function'
  );
}

function isZonedDateTime(value: unknown): value is ZonedDateTimeShape {
  return (
    typeof (value as ZonedDateTimeShape).epochMilliseconds === 'number' &&
    typeof (value as ZonedDateTimeShape).toInstant === 'function' &&
    typeof (value as ZonedDateTimeShape).toPlainDate === 'function'
  );
}

function isPlainDateTime(value: unknown): value is PlainDateTimeShape {
  return (
    typeof (value as PlainDateTimeShape).toZonedDateTime === 'function' &&
    typeof (value as PlainDateTimeShape).hour === 'number'
  );
}

/** The IANA timezone of a ZonedDateTime; older Temporal builds only show it in toString() */
function zonedTimeZoneId(date: ZonedDateTimeShape): string | undefined {
  if (typeof date.timeZoneId === 'string') return date.timeZoneId;
  const annotation = /\[!?([^\]=]+)\]/.exec(date.toString());
  return annotation?.[1];
}

/** The IANA timezone to use: options.timezoneId, else the ZonedDateTime's own */
function getTimezoneId(date: unknown, options?: SpaOptions): string | undefined {
  if (options?.timezoneId) return options.timezoneId;
  if (isZonedDateTime(date)) return zonedTimeZoneId(date);
  return undefined;
}

/** A local calendar date and time in a fixed UTC offset (hours) */
function fixedOffsetDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  millisecond: number,
  timezone: number
): Date {
  return new Date(
    utcTimestamp(year, month, day, hour, minute, second, millisecond) -
      Math.round(timezone * 3600000)
  );
}

/** A local calendar date and time in the runtime's timezone */
function runtimeLocalDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  millisecond: number
): Date {
  const date = new Date(0);
  // setFullYear, unlike the Date constructor, keeps years 0-99 as they are
  date.setFullYear(year, month - 1, day);
  date.setHours(hour, minute, second, millisecond);
  return date;
}

/**
 * The instant a Temporal input stands for. Plain dates are read at noon, and
 * plain dates and times are placed in, by precedence: options.timezone,
 * options.timezoneId, the runtime's timezone (the same precedence as
 * SpaOptions). An unknown timezoneId gives an invalid Date, so the result is
 * null like for any other invalid input.
 */
function toDate(date: TemporalDateInput, options?: SpaOptions): Date {
  if (isDate(date)) return date;
  if (isInstant(date) || isZonedDateTime(date)) {
    return new Date(date.epochMilliseconds);
  }

  const plain = isPlainDateTime(date)
    ? date
    : (date as PlainDateShape).toPlainDateTime({ hour: 12 });

  if (options?.timezone !== undefined) {
    return fixedOffsetDate(
      plain.year, plain.month, plain.day,
      plain.hour, plain.minute, plain.second, plain.millisecond,
      options.timezone
    );
  }

  if (options?.timezoneId) {
    try {
      return new Date(plain.toZonedDateTime(options.timezoneId).epochMilliseconds);
    } catch {
      return new Date(NaN);
    }
  }

  return runtimeLocalDate(
    plain.year, plain.month, plain.day,
    plain.hour, plain.minute, plain.second, plain.millisecond
  );
}

/** Options for the Date API: a ZonedDateTime's own timezone applies unless options name one */
function mergeOptions(date: TemporalDateInput, options?: SpaOptions): SpaOptions | undefined {
  const timezoneId = getTimezoneId(date, options);

  if (!timezoneId || options?.timezoneId) {
    return options;
  }

  return { ...options, timezoneId };
}

function toInstant(temporal: TemporalConstructor, date: Date | null): TemporalInstant | null {
  if (!date) return null;
  return temporal.Instant.fromEpochMilliseconds(date.getTime());
}

function toTemporalTwilight(
  temporal: TemporalConstructor,
  twilight: TwilightTimes | null
): TemporalTwilightTimes | null {
  if (!twilight) return null;
  const instant = (date: Date | null) => toInstant(temporal, date);

  return {
    civilDawn: instant(twilight.civilDawn),
    civilDusk: instant(twilight.civilDusk),
    nauticalDawn: instant(twilight.nauticalDawn),
    nauticalDusk: instant(twilight.nauticalDusk),
    astronomicalDawn: instant(twilight.astronomicalDawn),
    astronomicalDusk: instant(twilight.astronomicalDusk),
    goldenHour: {
      morning: {
        start: instant(twilight.goldenHour.morning.start),
        end: instant(twilight.goldenHour.morning.end),
      },
      evening: {
        start: instant(twilight.goldenHour.evening.start),
        end: instant(twilight.goldenHour.evening.end),
      },
    },
    blueHour: {
      morning: {
        start: instant(twilight.blueHour.morning.start),
        end: instant(twilight.blueHour.morning.end),
      },
      evening: {
        start: instant(twilight.blueHour.evening.start),
        end: instant(twilight.blueHour.evening.end),
      },
    },
  };
}

type DateApi<T> = (latitude: number, longitude: number, date: Date, options?: SpaOptions) => T;

/** Check for Temporal first, so a null result never hides its absence */
function callDateApi<T>(
  api: DateApi<T>,
  latitude: number,
  longitude: number,
  date: TemporalDateInput,
  options: SpaOptions | undefined
): { temporal: TemporalConstructor; result: T } {
  const temporal = getNativeTemporal();
  return {
    temporal,
    result: api(latitude, longitude, toDate(date, options), mergeOptions(date, options)),
  };
}

/** Sunrise of the local day of `date`. See getSunrise in the main entry point. */
export function getSunrise(
  latitude: number,
  longitude: number,
  date: TemporalDateInput = new Date(),
  options?: SpaOptions
): TemporalInstant | null {
  const { temporal, result } = callDateApi(getDateSunrise, latitude, longitude, date, options);
  return toInstant(temporal, result);
}

/** Sunset of the local day of `date`. See getSunset in the main entry point. */
export function getSunset(
  latitude: number,
  longitude: number,
  date: TemporalDateInput = new Date(),
  options?: SpaOptions
): TemporalInstant | null {
  const { temporal, result } = callDateApi(getDateSunset, latitude, longitude, date, options);
  return toInstant(temporal, result);
}

/** Solar noon of the local day of `date`. See getSolarNoon in the main entry point. */
export function getSolarNoon(
  latitude: number,
  longitude: number,
  date: TemporalDateInput = new Date(),
  options?: SpaOptions
): TemporalInstant | null {
  const { temporal, result } = callDateApi(getDateSolarNoon, latitude, longitude, date, options);
  return toInstant(temporal, result);
}

/**
 * Solar position at the instant `date` stands for (a plain date is read at
 * noon). See getSolarPosition in the main entry point.
 */
export function getSolarPosition(
  latitude: number,
  longitude: number,
  date: TemporalDateInput = new Date(),
  options?: SpaOptions
): SolarPosition | null {
  // returns no Temporal values, so it works without Temporal for Date input
  return getDateSolarPosition(latitude, longitude, toDate(date, options), options);
}

/** Twilight, golden hour and blue hour of the local day of `date`. See getTwilight in the main entry point. */
export function getTwilight(
  latitude: number,
  longitude: number,
  date: TemporalDateInput = new Date(),
  options?: SpaOptions
): TemporalTwilightTimes | null {
  const { temporal, result } = callDateApi(getDateTwilight, latitude, longitude, date, options);
  return toTemporalTwilight(temporal, result);
}

/** All sun times of the local day of `date`. See getSunTimes in the main entry point. */
export function getSunTimes(
  latitude: number,
  longitude: number,
  date: TemporalDateInput = new Date(),
  options?: SpaOptions
): TemporalSunTimes {
  const { temporal, result } = callDateApi(getDateSunTimes, latitude, longitude, date, options);

  return {
    sunrise: toInstant(temporal, result.sunrise),
    sunset: toInstant(temporal, result.sunset),
    solarNoon: toInstant(temporal, result.solarNoon),
    twilight: toTemporalTwilight(temporal, result.twilight),
  };
}
