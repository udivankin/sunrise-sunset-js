/**
 * Temporal API for sun times: accepts Temporal dates and returns
 * Temporal.Instant values. Needs a runtime with native Temporal.
 *
 * @module sunrise-sunset-js/temporal
 */
import { SpaOptions, SolarPosition } from './types';
export type { SpaOptions, SolarPosition } from './types';
/** The global Temporal namespace's type, or undefined when there is none */
type GlobalTemporal = typeof globalThis extends {
    Temporal: infer T;
} ? T : undefined;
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
    [K in Name]: {
        prototype: infer T;
    };
} ? T : Fallback;
/** Temporal.Instant, or TemporalInstantLike when the program has no Temporal types */
export type TemporalInstant = GlobalTemporalType<'Instant', TemporalInstantLike>;
/** Temporal.ZonedDateTime, or TemporalZonedDateTimeLike when the program has no Temporal types */
export type TemporalZonedDateTime = GlobalTemporalType<'ZonedDateTime', TemporalZonedDateTimeLike>;
/** Temporal.PlainDate, or TemporalPlainDateLike when the program has no Temporal types */
export type TemporalPlainDate = GlobalTemporalType<'PlainDate', TemporalPlainDateLike>;
/** Temporal.PlainDateTime, or TemporalPlainDateTimeLike when the program has no Temporal types */
export type TemporalPlainDateTime = GlobalTemporalType<'PlainDateTime', TemporalPlainDateTimeLike>;
export type TemporalDateInput = Date | TemporalInstant | TemporalZonedDateTime | TemporalPlainDate | TemporalPlainDateTime;
export type TemporalTwilightTimes = {
    civilDawn: TemporalInstant | null;
    civilDusk: TemporalInstant | null;
    nauticalDawn: TemporalInstant | null;
    nauticalDusk: TemporalInstant | null;
    astronomicalDawn: TemporalInstant | null;
    astronomicalDusk: TemporalInstant | null;
    /** See TwilightTimes.goldenHour */
    goldenHour: {
        morning: {
            start: TemporalInstant | null;
            end: TemporalInstant | null;
        };
        evening: {
            start: TemporalInstant | null;
            end: TemporalInstant | null;
        };
    };
    /** See TwilightTimes.blueHour */
    blueHour: {
        morning: {
            start: TemporalInstant | null;
            end: TemporalInstant | null;
        };
        evening: {
            start: TemporalInstant | null;
            end: TemporalInstant | null;
        };
    };
};
export type TemporalSunTimes = {
    sunrise: TemporalInstant | null;
    sunset: TemporalInstant | null;
    solarNoon: TemporalInstant | null;
    twilight: TemporalTwilightTimes | null;
};
/** Sunrise of the local day of `date`. See getSunrise in the main entry point. */
export declare function getSunrise(latitude: number, longitude: number, date?: TemporalDateInput, options?: SpaOptions): TemporalInstant | null;
/** Sunset of the local day of `date`. See getSunset in the main entry point. */
export declare function getSunset(latitude: number, longitude: number, date?: TemporalDateInput, options?: SpaOptions): TemporalInstant | null;
/** Solar noon of the local day of `date`. See getSolarNoon in the main entry point. */
export declare function getSolarNoon(latitude: number, longitude: number, date?: TemporalDateInput, options?: SpaOptions): TemporalInstant | null;
/**
 * Solar position at the instant `date` stands for (a plain date is read at
 * noon). See getSolarPosition in the main entry point.
 */
export declare function getSolarPosition(latitude: number, longitude: number, date?: TemporalDateInput, options?: SpaOptions): SolarPosition | null;
/** Twilight, golden hour and blue hour of the local day of `date`. See getTwilight in the main entry point. */
export declare function getTwilight(latitude: number, longitude: number, date?: TemporalDateInput, options?: SpaOptions): TemporalTwilightTimes | null;
/** All sun times of the local day of `date`. See getSunTimes in the main entry point. */
export declare function getSunTimes(latitude: number, longitude: number, date?: TemporalDateInput, options?: SpaOptions): TemporalSunTimes;
//# sourceMappingURL=temporal.d.ts.map