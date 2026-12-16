/**
 * Time conversion utilities for Solar Position Algorithm
 */


/**
 * Milliseconds since the epoch of a UTC calendar date and time.
 * Unlike Date.UTC, years 0 to 99 are not moved to 1900 to 1999.
 */
export function utcTimestamp(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  millisecond = 0
): number {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, millisecond);
  return date.getTime();
}

/**
 * Convert fractional hours to Date object
 * @param year - Local calendar year for the calculated sun time
 * @param month - Local calendar month for the calculated sun time
 * @param day - Local calendar day for the calculated sun time
 * @param fractionalHour - Hour as fractional value relative to the local calendar day
 * @param timezone - Timezone offset in hours (negative west of Greenwich)
 * @returns Date object representing the time
 */
export function fractionalHourToDate(
  year: number,
  month: number,
  day: number,
  fractionalHour: number,
  timezone: number
): Date {
  if (!Number.isFinite(fractionalHour)) {
    return new Date(NaN);
  }

  const localMidnightUtc = utcTimestamp(year, month, day);
  const utcMilliseconds = Math.round((fractionalHour - timezone) * 3600000);

  return new Date(localMidnightUtc + utcMilliseconds);
}
