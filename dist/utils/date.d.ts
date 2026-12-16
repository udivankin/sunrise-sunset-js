/**
 * Date and Julian day calculation utilities for Solar Position Algorithm
 */
export interface DateTimeComponents {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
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
export declare function julianDay(year: number, month: number, day: number, hour: number, minute: number, second: number, deltaUt1: number, timezone: number, prolepticGregorian?: boolean): number;
/**
 * Calculate Julian Century from Julian Day
 * @param jd - Julian Day
 * @returns Julian Century
 */
export declare function julianCentury(jd: number): number;
/**
 * Calculate Julian Ephemeris Day
 * @param jd - Julian Day
 * @param deltaT - Difference between earth rotation time and terrestrial time (seconds)
 * @returns Julian Ephemeris Day
 */
export declare function julianEphemerisDay(jd: number, deltaT: number): number;
/**
 * Calculate Julian Ephemeris Century
 * @param jde - Julian Ephemeris Day
 * @returns Julian Ephemeris Century
 */
export declare function julianEphemerisCentury(jde: number): number;
/**
 * Calculate Julian Ephemeris Millennium
 * @param jce - Julian Ephemeris Century
 * @returns Julian Ephemeris Millennium
 */
export declare function julianEphemerisMillennium(jce: number): number;
/**
 * Extract date components from a JavaScript Date object
 * Returns components in the runtime's local time
 */
export declare function extractLocalDateComponents(date: Date): DateTimeComponents & {
    timezone: number;
};
/**
 * Extract date components from a JavaScript Date object
 * Interprets the instant in a fixed UTC offset
 */
export declare function extractFixedOffsetDateComponents(date: Date, timezone: number): DateTimeComponents;
/**
 * Extract date components from a JavaScript Date object
 * Interprets the instant in the provided IANA timezone
 */
export declare function extractTimeZoneDateComponents(date: Date, timezoneId: string): DateTimeComponents;
/**
 * Resolve the calendar date/time context used by SPA calculations.
 * Explicit numeric offsets take precedence over timezone IDs.
 */
export declare function resolveDateTimeComponents(date: Date, timezone?: number, timezoneId?: string): DateTimeComponents & {
    timezone: number;
};
//# sourceMappingURL=date.d.ts.map