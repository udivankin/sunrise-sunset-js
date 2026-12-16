/**
 * Date and Julian day calculation utilities for Solar Position Algorithm
 */

import { utcTimestamp } from './time';

export interface DateTimeComponents {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const timeZoneDateTimeFormatters = new Map<string, Intl.DateTimeFormat>();

function getTimeZoneDateTimeFormatter(timezoneId: string): Intl.DateTimeFormat {
  let formatter = timeZoneDateTimeFormatters.get(timezoneId);

  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezoneId,
      // the era tells years before 1 AD apart (en-US prints "501 BC" for year -500)
      era: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    timeZoneDateTimeFormatters.set(timezoneId, formatter);
  }

  return formatter;
}

function parseDateTimeComponents(
  date: Date,
  formatter: Intl.DateTimeFormat
): DateTimeComponents {
  const values = new Map<string, string>();

  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      values.set(part.type, part.value);
    }
  }

  const read = (type: string) => parseInt(values.get(type) ?? 'NaN', 10);
  const year = read('year');

  return {
    // astronomical year numbering: 1 BC is year 0, 2 BC is year -1
    year: values.get('era') === 'BC' ? 1 - year : year,
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
    minute: read('minute'),
    second: read('second') + date.getUTCMilliseconds() / 1000,
  };
}

function getOffsetHoursFromComponents(
  date: Date,
  components: DateTimeComponents
): number {
  const wholeSeconds = Math.floor(components.second);
  const milliseconds = Math.round((components.second - wholeSeconds) * 1000);
  const zonedTimestamp = utcTimestamp(
    components.year,
    components.month,
    components.day,
    components.hour,
    components.minute,
    wholeSeconds,
    milliseconds
  );

  return (zonedTimestamp - date.getTime()) / 3600000;
}

/**
 * Calculate Julian Day from calendar date and time
 *
 * The date is read in the proleptic Gregorian calendar, the calendar of
 * JavaScript Date and Temporal (ISO 8601), for every year. NREL spa.c switches
 * to the Julian calendar before 15 October 1582, which would put the dates of
 * a JavaScript Date 10 or more days off there; pass prolepticGregorian =
 * false for that behaviour.
 *
 * @param year - Astronomical year (1 BC is 0)
 * @param month - Month (1-12)
 * @param day - Day of month (1-31)
 * @param hour - Hour (0-24)
 * @param minute - Minute (0-59)
 * @param second - Second (0-59.999...)
 * @param deltaUt1 - Fractional second difference between UTC and UT
 * @param timezone - Timezone offset in hours (negative west of Greenwich)
 * @param prolepticGregorian - true (default): Gregorian calendar for every
 *   year, as JavaScript Date. false: Julian calendar before 15 October 1582,
 *   as NREL spa.c and Meeus.
 * @returns Julian Day number
 */
export function julianDay(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  deltaUt1: number,
  timezone: number,
  prolepticGregorian = true
): number {
  let y = year;
  let m = month;

  const dayDecimal =
    day + (hour - timezone + (minute + (second + deltaUt1) / 60.0) / 60.0) / 24.0;

  if (m < 3) {
    m += 12;
    y--;
  }

  let jd =
    Math.floor(365.25 * (y + 4716.0)) +
    Math.floor(30.6001 * (m + 1)) +
    dayDecimal -
    1524.5;

  if (prolepticGregorian || jd > 2299160.0) {
    const a = Math.floor(y / 100);
    jd += 2 - a + Math.floor(a / 4);
  }

  return jd;
}

/**
 * Calculate Julian Century from Julian Day
 * @param jd - Julian Day
 * @returns Julian Century
 */
export function julianCentury(jd: number): number {
  return (jd - 2451545.0) / 36525.0;
}

/**
 * Calculate Julian Ephemeris Day
 * @param jd - Julian Day
 * @param deltaT - Difference between earth rotation time and terrestrial time (seconds)
 * @returns Julian Ephemeris Day
 */
export function julianEphemerisDay(jd: number, deltaT: number): number {
  return jd + deltaT / 86400.0;
}

/**
 * Calculate Julian Ephemeris Century
 * @param jde - Julian Ephemeris Day
 * @returns Julian Ephemeris Century
 */
export function julianEphemerisCentury(jde: number): number {
  return (jde - 2451545.0) / 36525.0;
}

/**
 * Calculate Julian Ephemeris Millennium
 * @param jce - Julian Ephemeris Century
 * @returns Julian Ephemeris Millennium
 */
export function julianEphemerisMillennium(jce: number): number {
  return jce / 10.0;
}

/**
 * Extract date components from a JavaScript Date object
 * Returns components in the runtime's local time
 */
export function extractLocalDateComponents(date: Date): DateTimeComponents & { timezone: number } {
  const components = {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
    hour: date.getHours(),
    minute: date.getMinutes(),
    second: date.getSeconds() + date.getMilliseconds() / 1000,
  };

  // Not -getTimezoneOffset() / 60: that is in whole minutes, and historical
  // offsets such as Amsterdam's +00:19:32 in 1910 have seconds.
  return { ...components, timezone: getOffsetHoursFromComponents(date, components) };
}

/**
 * Extract date components from a JavaScript Date object
 * Interprets the instant in a fixed UTC offset
 */
export function extractFixedOffsetDateComponents(
  date: Date,
  timezone: number
): DateTimeComponents {
  const shifted = new Date(date.getTime() + timezone * 3600000);

  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds() + shifted.getUTCMilliseconds() / 1000,
  };
}

/**
 * Extract date components from a JavaScript Date object
 * Interprets the instant in the provided IANA timezone
 */
export function extractTimeZoneDateComponents(
  date: Date,
  timezoneId: string
): DateTimeComponents {
  return parseDateTimeComponents(date, getTimeZoneDateTimeFormatter(timezoneId));
}

/**
 * Resolve the calendar date/time context used by SPA calculations.
 * Explicit numeric offsets take precedence over timezone IDs.
 */
export function resolveDateTimeComponents(
  date: Date,
  timezone?: number,
  timezoneId?: string
): DateTimeComponents & { timezone: number } {
  if (timezone !== undefined) {
    return {
      ...extractFixedOffsetDateComponents(date, timezone),
      timezone,
    };
  }

  if (timezoneId) {
    try {
      const components = extractTimeZoneDateComponents(date, timezoneId);
      return {
        ...components,
        timezone: getOffsetHoursFromComponents(date, components),
      };
    } catch {
      // An unknown IANA timezone ID is an invalid input: NaN fails validation,
      // so the caller gets null instead of a time in the runtime's timezone.
      return {
        year: NaN, month: NaN, day: NaN, hour: NaN, minute: NaN, second: NaN, timezone: NaN,
      };
    }
  }

  return extractLocalDateComponents(date);
}
