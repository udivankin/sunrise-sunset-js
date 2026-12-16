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
/**
 * Calculate sun hour angle at rise/set for a given altitude
 * @param latitude - Observer latitude in degrees
 * @param deltaZero - Geocentric declination in degrees
 * @param h0Prime - Altitude of the event in degrees (negative below the horizon)
 * @returns Hour angle in degrees (0-180), or INVALID_VALUE if the sun does not
 *   reach that altitude at this declination
 */
export declare function sunHourAngleAtRiseSet(latitude: number, deltaZero: number, h0Prime: number): number;
/**
 * Calculate approximate sun transit time
 * @param alphaZero - Right ascension at 0h TT of the day, in degrees
 * @param longitude - Observer longitude in degrees
 * @param nu - Greenwich sidereal time at 0h UT of the day, in degrees
 * @returns Approximate transit time as day fraction (not wrapped)
 */
export declare function approxSunTransitTime(alphaZero: number, longitude: number, nu: number): number;
/**
 * Interpolate alpha or delta from the three-day table (A.2.10)
 * @param ad - Array of [yesterday, today, tomorrow] values
 * @param n - Day fraction from 0h TT of today
 * @returns Interpolated value
 */
export declare function rtsAlphaDeltaPrime(ad: number[], n: number): number;
/**
 * Calculate sun altitude for RTS (A.2.13)
 * @param latitude - Observer latitude in degrees
 * @param deltaPrime - Declination in degrees
 * @param hPrime - Local hour angle in degrees
 * @returns Sun altitude in degrees
 */
export declare function rtsSunAltitude(latitude: number, deltaPrime: number, hPrime: number): number;
/**
 * Calculate equation of time (A.1)
 * @param m - Sun mean longitude in degrees
 * @param alpha - Geocentric right ascension in degrees
 * @param delPsi - Nutation in longitude in degrees
 * @param epsilon - True obliquity in degrees
 * @returns Equation of time in minutes
 */
export declare function equationOfTime(m: number, alpha: number, delPsi: number, epsilon: number): number;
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
export declare function sunAt(ctx: RtsContext, m: number): SunAt;
/**
 * Find the sun transit (upper culmination) on the RTS day.
 * @returns Day fraction from local midnight. It lies in [0, 1) unless the day
 *   has no transit at all, which can happen within a few seconds of midnight;
 *   it is then the transit closest to the day.
 */
export declare function findSunTransit(ctx: RtsContext): number;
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
export declare function findRiseAndSet(ctx: RtsContext, transit: number, altitude: number): {
    rise: number | null;
    set: number | null;
};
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
    custom: {
        rise: number;
        set: number;
    }[];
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
export declare function createRtsContext(jdMidnight: number, latitude: number, longitude: number, deltaT: number, calculateRaDec: (jd: number, deltaT: number) => {
    alpha: number;
    delta: number;
    nu: number;
}): RtsContext;
/**
 * Calculate sun rise/transit/set times, and rise/set for extra altitudes.
 *
 * @param ctx - RTS context for the requested local day
 * @param atmosphericRefraction - Refraction at the horizon, in degrees
 * @param altitudes - Extra event altitudes in degrees (twilight etc.)
 */
export declare function calculateSunRiseTransitSet(ctx: RtsContext, atmosphericRefraction: number, altitudes?: number[]): RtsResult;
export {};
//# sourceMappingURL=rts.d.ts.map