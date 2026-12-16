import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  getSunrise,
  getSunset,
  getSolarNoon,
  getSolarPosition,
  getTwilight,
  getSunTimes,
  TemporalDateInput,
} from '../src/temporal';
import * as DateApi from '../src/index';

/*
 * A small Temporal stand-in, enough for this library: ISO calendar, IANA
 * timezones through Intl. The same tests also run against native Temporal
 * when the runtime has it (see vitest.config.js).
 */

function offsetMs(epoch: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', era: 'short',
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(new Date(epoch));
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  const era = parts.find((p) => p.type === 'era')!.value;
  const wall = new Date(0);
  wall.setUTCFullYear(era === 'BC' ? 1 - get('year') : get('year'), get('month') - 1, get('day'));
  wall.setUTCHours(get('hour'), get('minute'), get('second'), new Date(epoch).getUTCMilliseconds());
  return wall.getTime() - epoch;
}

class MockInstant {
  constructor(readonly epochMilliseconds: number) {}
  static fromEpochMilliseconds(ms: number) {
    return new MockInstant(ms);
  }
  toZonedDateTimeISO(timeZone: string) {
    return new MockZonedDateTime(this.epochMilliseconds, timeZone);
  }
  toString() {
    return new Date(this.epochMilliseconds).toISOString();
  }
}

class MockZonedDateTime {
  constructor(readonly epochMilliseconds: number, readonly timeZoneId: string) {
    offsetMs(0, timeZoneId); // throws a RangeError for an unknown zone, like Temporal
  }
  static from(text: string) {
    const [, wall, zone] = /^(.*)\[(.*)\]$/.exec(text)!;
    return MockPlainDateTime.from(wall).toZonedDateTime(zone);
  }
  toInstant() {
    return new MockInstant(this.epochMilliseconds);
  }
  toPlainDate() {
    const wall = new Date(this.epochMilliseconds + offsetMs(this.epochMilliseconds, this.timeZoneId));
    return new MockPlainDate(wall.getUTCFullYear(), wall.getUTCMonth() + 1, wall.getUTCDate());
  }
  toString() {
    return `${new Date(this.epochMilliseconds).toISOString()}[${this.timeZoneId}]`;
  }
}

class MockPlainDateTime {
  constructor(
    readonly year: number, readonly month: number, readonly day: number,
    readonly hour = 0, readonly minute = 0, readonly second = 0, readonly millisecond = 0
  ) {}
  static from(text: string) {
    const [date, time = '00:00'] = text.split('T');
    const [y, mo, d] = date.match(/^([+-]?\d+)-(\d+)-(\d+)$/)!.slice(1).map(Number);
    const [h, mi, s = 0] = time.split(':').map(Number);
    return new MockPlainDateTime(y, mo, d, h, mi, s);
  }
  toZonedDateTime(timeZone: string) {
    const wall = new Date(0);
    wall.setUTCFullYear(this.year, this.month - 1, this.day);
    wall.setUTCHours(this.hour, this.minute, this.second, this.millisecond);
    let epoch = wall.getTime() - offsetMs(wall.getTime(), timeZone);
    epoch = wall.getTime() - offsetMs(epoch, timeZone);
    return new MockZonedDateTime(epoch, timeZone);
  }
}

class MockPlainDate {
  constructor(readonly year: number, readonly month: number, readonly day: number) {}
  static from(text: string) {
    const p = MockPlainDateTime.from(text);
    return new MockPlainDate(p.year, p.month, p.day);
  }
  toPlainDateTime(time: { hour?: number } = {}) {
    return new MockPlainDateTime(this.year, this.month, this.day, time.hour ?? 0);
  }
}

const mockTemporal = {
  Instant: MockInstant,
  ZonedDateTime: MockZonedDateTime,
  PlainDateTime: MockPlainDateTime,
  PlainDate: MockPlainDate,
};

const nativeTemporal = (globalThis as unknown as { Temporal?: typeof mockTemporal }).Temporal;

interface TemporalImpl {
  Instant: { fromEpochMilliseconds(ms: number): unknown };
  ZonedDateTime: { from(text: string): unknown };
  PlainDateTime: { from(text: string): unknown };
  PlainDate: { from(text: string): unknown };
}

const implementations: [string, TemporalImpl | undefined][] = [
  ['a Temporal mock', mockTemporal],
  ['native Temporal', nativeTemporal],
];

const ms = (instant: unknown) =>
  instant === null ? null : (instant as { epochMilliseconds: number }).epochMilliseconds;
const asInput = (value: unknown) => value as TemporalDateInput;

describe.each(implementations)('Temporal API with %s', (_, impl) => {
  const T = impl!;

  beforeEach(() => {
    (globalThis as unknown as { Temporal?: unknown }).Temporal = T;
  });

  afterEach(() => {
    (globalThis as unknown as { Temporal?: unknown }).Temporal = nativeTemporal;
    delete process.env.TZ;
  });

  it.skipIf(!impl)('runs', () => {
    expect(T).toBeDefined();
  });

  if (!impl) return;

  it('returns the Date API results as Temporal.Instant for every function', () => {
    const date = new Date('2026-05-03T12:00:00Z');
    const options = { timezone: -4 };
    const instant = getSunrise(40, -70, date, options);
    expect(instant).toBeInstanceOf(T.Instant as unknown as new () => unknown);
    expect(ms(instant)).toBe(DateApi.getSunrise(40, -70, date, options)!.getTime());
    expect(ms(getSunset(40, -70, date, options))).toBe(DateApi.getSunset(40, -70, date, options)!.getTime());
    expect(ms(getSolarNoon(40, -70, date, options))).toBe(DateApi.getSolarNoon(40, -70, date, options)!.getTime());
    expect(getSolarPosition(40, -70, date, options)).toEqual(DateApi.getSolarPosition(40, -70, date, options));

    const twilight = getTwilight(40, -70, date, options)!;
    const expected = DateApi.getTwilight(40, -70, date, options)!;
    expect(ms(twilight.civilDawn)).toBe(expected.civilDawn!.getTime());
    expect(ms(twilight.astronomicalDusk)).toBe(expected.astronomicalDusk!.getTime());
    expect(ms(twilight.goldenHour.evening.start)).toBe(expected.goldenHour.evening.start!.getTime());
    expect(ms(twilight.blueHour.morning.end)).toBe(expected.blueHour.morning.end!.getTime());

    const times = getSunTimes(40, -70, date, options);
    expect(ms(times.solarNoon)).toBe(expected && DateApi.getSolarNoon(40, -70, date, options)!.getTime());
    expect(ms(times.twilight!.nauticalDawn)).toBe(expected.nauticalDawn!.getTime());
  });

  it('accepts Temporal.Instant', () => {
    const instant = T.Instant.fromEpochMilliseconds(Date.parse('2026-05-03T12:00:00Z'));
    expect(ms(getSunrise(40, -70, asInput(instant), { timezone: -4 }))).toBe(
      DateApi.getSunrise(40, -70, new Date('2026-05-03T12:00:00Z'), { timezone: -4 })!.getTime()
    );
  });

  it('accepts Temporal.ZonedDateTime and uses its timezone', () => {
    // 05:00 UTC on 3 May is noon in Ho Chi Minh City, still 2 May in New York
    const zoned = T.ZonedDateTime.from('2026-05-03T12:00[Asia/Ho_Chi_Minh]');
    const expected = DateApi.getSunTimes(16, 108, new Date('2026-05-03T05:00:00Z'), { timezoneId: 'Asia/Ho_Chi_Minh' });
    const times = getSunTimes(16, 108, asInput(zoned));
    expect(ms(times.sunrise)).toBe(expected.sunrise!.getTime());
    expect(ms(times.sunset)).toBe(expected.sunset!.getTime());
    // options.timezoneId still wins
    const utc = getSunrise(16, 108, asInput(zoned), { timezoneId: 'UTC' });
    expect(ms(utc)).toBe(DateApi.getSunrise(16, 108, new Date('2026-05-03T05:00:00Z'), { timezoneId: 'UTC' })!.getTime());
  });

  it('reads a PlainDate at noon in options.timezoneId', () => {
    const date = T.PlainDate.from('2026-05-03');
    const sunrise = getSunrise(40.7128, -74.006, asInput(date), { timezoneId: 'America/New_York' });
    expect(ms(sunrise)).toBe(
      DateApi.getSunrise(40.7128, -74.006, new Date('2026-05-03T16:00:00Z'), { timezoneId: 'America/New_York' })!.getTime()
    );
  });

  it('lets options.timezone take precedence over options.timezoneId', () => {
    // Noon in UTC+9 on 3 May; read in New York first, it used to land on 4 May
    const date = T.PlainDate.from('2026-05-03');
    const sunrise = getSunrise(35.68, 139.65, asInput(date), { timezone: 9, timezoneId: 'America/New_York' });
    const expected = DateApi.getSunrise(35.68, 139.65, new Date('2026-05-03T03:00:00Z'), { timezone: 9 })!;
    expect(ms(sunrise)).toBe(expected.getTime());
    expect(new Date(expected.getTime() + 9 * 3600000).getUTCDate()).toBe(3);
  });

  it('keeps a PlainDateTime on its day in fractional timezones', () => {
    // 00:15 on 3 May in UTC-5:30; truncating the offset used to move it to 2 May
    const date = T.PlainDateTime.from('2026-05-03T00:15:00');
    const noon = getSolarNoon(0, -82.5, asInput(date), { timezone: -5.5 })!;
    expect(new Date(ms(noon)! - 5.5 * 3600000).getUTCDate()).toBe(3);
    const position = getSolarPosition(0, -82.5, asInput(date), { timezone: -5.5 })!;
    expect(position).toEqual(DateApi.getSolarPosition(0, -82.5, new Date('2026-05-03T05:45:00Z')));
  });

  it('reads plain dates in the runtime timezone without options, years 0 to 99 included', () => {
    process.env.TZ = 'Asia/Tokyo';
    const noon = getSolarNoon(35.68, 139.65, asInput(T.PlainDate.from('2026-05-03')))!;
    expect(ms(noon)).toBe(DateApi.getSolarNoon(35.68, 139.65, new Date('2026-05-03T03:00:00Z'))!.getTime());

    process.env.TZ = 'UTC';
    const early = getSolarNoon(51.5, 0, asInput(T.PlainDate.from('0050-06-21')))!;
    expect(new Date(ms(early)!).getUTCFullYear()).toBe(50);
  });

  it('returns null for an unknown timezoneId instead of throwing', () => {
    const date = T.PlainDate.from('2026-05-03');
    expect(getSunrise(40, -70, asInput(date), { timezoneId: 'America/NewYork' })).toBeNull();
    expect(getSunrise(40, -70, new Date(), { timezoneId: 'America/NewYork' })).toBeNull();
    expect(getSunTimes(40, -70, asInput(date), { timezoneId: 'Not/AZone' })).toEqual({
      sunrise: null, sunset: null, solarNoon: null, twilight: null,
    });
  });

  it('returns solar noon and twilight during polar night', () => {
    const date = new Date('2026-12-21T12:00:00Z');
    const times = getSunTimes(69.6496, 18.956, date, { timezone: 0 });
    expect(times.sunrise).toBeNull();
    expect(times.sunset).toBeNull();
    expect(ms(times.solarNoon)).toBe(DateApi.getSolarNoon(69.6496, 18.956, date, { timezone: 0 })!.getTime());
    expect(times.twilight!.civilDawn).not.toBeNull();
    expect(times.twilight!.goldenHour.morning.start).toBeNull();
  });
});

describe('Temporal API without Temporal', () => {
  const original = (globalThis as unknown as { Temporal?: unknown }).Temporal;
  beforeEach(() => {
    (globalThis as unknown as { Temporal?: unknown }).Temporal = undefined;
  });
  afterEach(() => {
    (globalThis as unknown as { Temporal?: unknown }).Temporal = original;
  });

  it('throws, even when every result would be null', () => {
    const date = new Date('2026-05-03T12:00:00Z');
    const polarNight = new Date('2026-12-21T12:00:00Z');
    expect(() => getSunrise(40, -70, date)).toThrow(/Temporal is not available/);
    expect(() => getSunrise(78.2, 15.6, polarNight)).toThrow(/Temporal is not available/);
    expect(() => getSunset(78.2, 15.6, polarNight)).toThrow(/Temporal is not available/);
    expect(() => getSolarNoon(NaN, 0, date)).toThrow(/Temporal is not available/);
    expect(() => getTwilight(40, -70, date)).toThrow(/Temporal is not available/);
    expect(() => getSunTimes(40, -70, date)).toThrow(/Temporal is not available/);
  });

  it('still gives the solar position for a Date', () => {
    const date = new Date('2026-05-03T12:00:00Z');
    expect(getSolarPosition(40, -70, date)).toEqual(DateApi.getSolarPosition(40, -70, date));
  });
});
