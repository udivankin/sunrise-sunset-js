/**
 * Time conversion utilities for Solar Position Algorithm
 */
/**
 * Milliseconds since the epoch of a UTC calendar date and time.
 * Unlike Date.UTC, years 0 to 99 are not moved to 1900 to 1999.
 */
export declare function utcTimestamp(year: number, month: number, day: number, hour?: number, minute?: number, second?: number, millisecond?: number): number;
/**
 * Convert fractional hours to Date object
 * @param year - Local calendar year for the calculated sun time
 * @param month - Local calendar month for the calculated sun time
 * @param day - Local calendar day for the calculated sun time
 * @param fractionalHour - Hour as fractional value relative to the local calendar day
 * @param timezone - Timezone offset in hours (negative west of Greenwich)
 * @returns Date object representing the time
 */
export declare function fractionalHourToDate(year: number, month: number, day: number, fractionalHour: number, timezone: number): Date;
//# sourceMappingURL=time.d.ts.map