/**
 * Solar Position Algorithm (SPA) Type Definitions
 * Based on NREL's Solar Position Algorithm for Solar Radiation Applications
 */
/**
 * Output calculation modes
 */
export declare enum SpaFunction {
    /** Calculate only zenith and azimuth */
    SPA_ZA = 0,
    /** Calculate zenith, azimuth, and incidence angle */
    SPA_ZA_INC = 1,
    /** Calculate zenith, azimuth, and rise/transit/set */
    SPA_ZA_RTS = 2,
    /** Calculate all output values */
    SPA_ALL = 3,
    /** Calculate only rise/transit/set (skips the position at the input time) */
    SPA_RTS = 4
}
/**
 * Julian Day offset enumeration for RTS calculations
 */
export declare enum JDSign {
    JD_MINUS = 0,
    JD_ZERO = 1,
    JD_PLUS = 2,
    JD_COUNT = 3
}
/**
 * Optional parameters for SPA calculations
 */
export interface SpaOptions {
    /** Observer elevation in meters (default: 0). Only affects getSolarPosition (parallax). */
    elevation?: number;
    /** Annual average local pressure in millibars (default: 1013). Only affects getSolarPosition. */
    pressure?: number;
    /** Annual average local temperature in Celsius (default: 15). Only affects getSolarPosition. */
    temperature?: number;
    /** Fractional second difference between UTC and UT (default: 0) */
    deltaUt1?: number;
    /** Difference between earth rotation time and terrestrial time in seconds (default: 67) */
    deltaT?: number;
    /** Surface slope in degrees, -360 to 360 (default: 0). Used for the surface incidence angle only. */
    slope?: number;
    /** Surface azimuth rotation in degrees, -360 to 360 (default: 0). Used for the surface incidence angle only. */
    azimuthRotation?: number;
    /** Atmospheric refraction at sunrise/sunset in degrees (default: 0.5667). Moves sunrise and sunset. */
    atmosphericRefraction?: number;
    /** Timezone offset in hours from UTC (e.g., -5 for EST). Takes precedence over timezoneId. */
    timezone?: number;
    /**
     * IANA Timezone ID (e.g., 'America/New_York'). Used to resolve the correct local date and UTC
     * offset when timezone is omitted. An unknown ID makes the result null, like any other invalid input.
     */
    timezoneId?: string;
}
/**
 * Twilight calculation results
 */
export interface TwilightTimes {
    /** Civil twilight begins (sun 6° below horizon) */
    civilDawn: Date | null;
    /** Civil twilight ends (sun 6° below horizon) */
    civilDusk: Date | null;
    /** Nautical twilight begins (sun 12° below horizon) */
    nauticalDawn: Date | null;
    /** Nautical twilight ends (sun 12° below horizon) */
    nauticalDusk: Date | null;
    /** Astronomical twilight begins (sun 18° below horizon) */
    astronomicalDawn: Date | null;
    /** Astronomical twilight ends (sun 18° below horizon) */
    astronomicalDusk: Date | null;
    /**
     * Golden hour: between the horizon (sunrise/sunset) and the sun 6° above it.
     * Morning: start = sunrise, end = sun at +6°. Evening: start = sun at +6°, end = sunset.
     * When the sun crosses only one of the two altitudes that day (e.g. it never
     * climbs to +6° in a high-latitude winter), the other end is null.
     */
    goldenHour: {
        morning: {
            start: Date | null;
            end: Date | null;
        };
        evening: {
            start: Date | null;
            end: Date | null;
        };
    };
    /**
     * Blue hour: between the sun 4° below the horizon and the horizon (sunrise/sunset).
     * Morning: start = sun at -4°, end = sunrise. Evening: start = sunset, end = sun at -4°.
     * Either end is null when the sun does not cross that altitude that day.
     */
    blueHour: {
        morning: {
            start: Date | null;
            end: Date | null;
        };
        evening: {
            start: Date | null;
            end: Date | null;
        };
    };
}
/**
 * Solar position output
 */
export interface SolarPosition {
    /** Topocentric zenith angle in degrees */
    zenith: number;
    /** Topocentric azimuth angle (eastward from north) in degrees */
    azimuth: number;
    /** Topocentric azimuth angle (westward from south) in degrees - for astronomers */
    azimuthAstro: number;
    /** Topocentric elevation angle in degrees */
    elevation: number;
    /** Geocentric right ascension in degrees */
    rightAscension: number;
    /** Geocentric declination in degrees */
    declination: number;
    /** Observer (geocentric) local hour angle in degrees, 0-360 westward from the meridian */
    hourAngle: number;
    /** Surface incidence angle in degrees, for the surface given by the slope and azimuthRotation options */
    incidence: number;
}
/**
 * Complete SPA data structure containing all input, intermediate, and output values
 */
export interface SpaData {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
    deltaUt1: number;
    deltaT: number;
    timezone: number;
    longitude: number;
    latitude: number;
    elevation: number;
    pressure: number;
    temperature: number;
    slope: number;
    azimuthRotation: number;
    atmosphericRefraction: number;
    timezoneId: string;
    function: SpaFunction;
    /** Extra event altitudes in degrees for rise/set (twilight etc.) */
    altitudes: number[];
    jd: number;
    jc: number;
    jde: number;
    jce: number;
    jme: number;
    l: number;
    b: number;
    r: number;
    theta: number;
    beta: number;
    x0: number;
    x1: number;
    x2: number;
    x3: number;
    x4: number;
    delPsi: number;
    delEpsilon: number;
    epsilon0: number;
    epsilon: number;
    delTau: number;
    lamda: number;
    nu0: number;
    nu: number;
    alpha: number;
    delta: number;
    h: number;
    xi: number;
    delAlpha: number;
    deltaPrime: number;
    alphaPrime: number;
    hPrime: number;
    e0: number;
    delE: number;
    e: number;
    eot: number;
    srha: number;
    ssha: number;
    sta: number;
    zenith: number;
    azimuthAstro: number;
    azimuth: number;
    incidence: number;
    suntransit: number;
    sunrise: number;
    sunset: number;
    /** Rise/set for each entry of altitudes [fractional hour, INVALID_VALUE if none] */
    customRiseSet: {
        rise: number;
        set: number;
    }[];
}
/**
 * Parallax calculation result
 */
export interface ParallaxResult {
    deltaAlpha: number;
    deltaPrime: number;
}
//# sourceMappingURL=types.d.ts.map