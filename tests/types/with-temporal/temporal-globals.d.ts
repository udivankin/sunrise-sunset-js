// A cut-down copy of how TypeScript's lib, @types/node and polyfills declare
// Temporal: classes in a global namespace, with a required timeZoneId. The
// library's declarations must not clash with it (TS2687, TS2717).
declare namespace Temporal {
  class Instant {
    private constructor();
    static fromEpochMilliseconds(epochMilliseconds: number): Instant;
    readonly epochMilliseconds: number;
    toZonedDateTimeISO(timeZone: string): ZonedDateTime;
    round(options: { smallestUnit: 'second' }): Instant;
    toString(): string;
  }
  class ZonedDateTime {
    private constructor();
    static from(item: string): ZonedDateTime;
    readonly epochMilliseconds: number;
    readonly timeZoneId: string;
    toInstant(): Instant;
    toPlainDate(): PlainDate;
    toString(): string;
  }
  class PlainDate {
    private constructor();
    static from(item: string): PlainDate;
    readonly year: number;
    readonly month: number;
    readonly day: number;
    toPlainDateTime(time?: { hour?: number }): PlainDateTime;
  }
  class PlainDateTime {
    private constructor();
    static from(item: string): PlainDateTime;
    readonly year: number;
    readonly month: number;
    readonly day: number;
    readonly hour: number;
    readonly minute: number;
    readonly second: number;
    readonly millisecond: number;
    toZonedDateTime(timeZone: string): ZonedDateTime;
  }
}
