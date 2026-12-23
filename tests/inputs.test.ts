/**
 * Input validation, options, timezones and calendar edge cases
 */
import { describe, it, expect, afterEach } from 'vitest';
import {
  getSunrise, getSunset, getSolarNoon, getSolarPosition, getTwilight, getSunTimes,
} from '../src/index';
import type { SpaOptions } from '../src/types';
import { createSpaData, validateInputs } from '../src/spa';
import { utcTimestamp, fractionalHourToDate } from '../src/utils/time';
import { msBetween } from './helpers';

const LONDON = [51.5074, -0.1278] as const;
const DATE = new Date('2026-03-20T12:00:00Z');

/** Every public function, for checking that all of them reject the same input */
function allResults(lat: number, lon: number, date: Date, options?: SpaOptions) {
  return {
    sunrise: getSunrise(lat, lon, date, options),
    sunset: getSunset(lat, lon, date, options),
    solarNoon: getSolarNoon(lat, lon, date, options),
    position: getSolarPosition(lat, lon, date, options),
    twilight: getTwilight(lat, lon, date, options),
    sunTimes: getSunTimes(lat, lon, date, options),
  };
}

function expectRejected(lat: number, lon: number, date: Date, options?: SpaOptions) {
  const what = JSON.stringify({ lat, lon, date: String(date), options });
  const results = allResults(lat, lon, date, options);
  expect(results.sunrise, what).toBeNull();
  expect(results.sunset, what).toBeNull();
  expect(results.solarNoon, what).toBeNull();
  expect(results.position, what).toBeNull();
  expect(results.twilight, what).toBeNull();
  expect(results.sunTimes, what).toEqual({ sunrise: null, sunset: null, solarNoon: null, twilight: null });
}

describe('invalid input', () => {
  it('rejects NaN and infinite coordinates', () => {
    for (const value of [NaN, Infinity, -Infinity]) {
      expectRejected(value, 0, DATE);
      expectRejected(0, value, DATE);
    }
  });

  it('rejects out-of-range coordinates and accepts the limits', () => {
    expectRejected(90.0001, 0, DATE);
    expectRejected(-90.0001, 0, DATE);
    expectRejected(0, 180.0001, DATE);
    expectRejected(0, -180.0001, DATE);
    for (const [lat, lon] of [[90, 180], [-90, -180], [0, 0]]) {
      expect(getSolarPosition(lat, lon, DATE), `${lat},${lon}`).not.toBeNull();
      expect(getSolarNoon(lat, lon, DATE), `${lat},${lon}`).not.toBeNull();
    }
  });

  it('rejects an invalid Date', () => {
    expectRejected(...LONDON, new Date('invalid'));
    expectRejected(...LONDON, new Date(NaN), { timezone: 0 });
    expectRejected(...LONDON, new Date(NaN), { timezoneId: 'UTC' });
  });

  it('rejects an unknown timezoneId instead of using the runtime timezone', () => {
    expectRejected(...LONDON, DATE, { timezoneId: 'America/NewYork' });
    expectRejected(...LONDON, DATE, { timezoneId: 'Not/AZone' });
  });

  it('rejects dates outside the years -2000 to 6000', () => {
    const at = (year: number) => {
      const date = new Date(0);
      date.setUTCFullYear(year, 5, 21);
      return date;
    };
    expectRejected(...LONDON, at(-2001), { timezone: 0 });
    expectRejected(...LONDON, at(6001), { timezone: 0 });
    expect(getSunrise(...LONDON, at(-2000), { timezone: 0 })).not.toBeNull();
    expect(getSunrise(...LONDON, at(6000), { timezone: 0 })).not.toBeNull();
  });

  // Each option: values that are rejected, and values at the edge that are accepted
  const optionCases: [keyof SpaOptions, number[], number[]][] = [
    ['timezone', [NaN, Infinity, 18.01, -18.01], [18, -18, 5.75]],
    ['elevation', [NaN, Infinity, -Infinity, -6500001], [-6500000, 8848, 1e9]],
    ['pressure', [NaN, Infinity, -1, 5000.1], [0, 5000]],
    ['temperature', [NaN, Infinity, -273, 6000.1], [-272.9, 6000]],
    ['deltaUt1', [NaN, Infinity, -1, 1], [-0.99, 0.99]],
    ['deltaT', [NaN, Infinity, 8000.1, -8000.1], [8000, -8000, 0]],
    ['slope', [NaN, Infinity, 360.1, -360.1], [360, -360]],
    ['azimuthRotation', [NaN, Infinity, 360.1, -360.1], [360, -360]],
    ['atmosphericRefraction', [NaN, Infinity, 5.1, -5.1], [5, -5, 0]],
  ];

  for (const [option, rejected, accepted] of optionCases) {
    it(`validates ${option}`, () => {
      for (const value of rejected) {
        expectRejected(...LONDON, DATE, { [option]: value });
      }
      for (const value of accepted) {
        expect(getSolarPosition(...LONDON, DATE, { [option]: value }), `${option} ${value}`).not.toBeNull();
        expect(getSolarNoon(...LONDON, DATE, { [option]: value }), `${option} ${value}`).not.toBeNull();
      }
    });
  }

  it('returns the NREL spa.c error codes', () => {
    const codes: [Partial<ReturnType<typeof createSpaData>>, number][] = [
      [{ year: NaN }, 1], [{ year: 6001 }, 1], [{ month: 13 }, 2], [{ month: NaN }, 2],
      [{ day: 0 }, 3], [{ hour: 25 }, 4], [{ minute: 60 }, 5], [{ second: 60 }, 6],
      [{ hour: 24, minute: 1 }, 5], [{ hour: 24, second: 1 }, 6], [{ deltaT: 8001 }, 7],
      [{ timezone: 19 }, 8], [{ longitude: 181 }, 9], [{ latitude: 91 }, 10],
      [{ elevation: -6500001 }, 11], [{ pressure: -1 }, 12], [{ temperature: -273 }, 13],
      [{ slope: 361 }, 14], [{ azimuthRotation: 361 }, 15], [{ atmosphericRefraction: 6 }, 16],
      [{ deltaUt1: 1 }, 17], [{ altitudes: [91] }, 18], [{ altitudes: [NaN] }, 18],
    ];
    for (const [fields, code] of codes) {
      const spa = Object.assign(createSpaData(), { year: 2026, month: 3, day: 20, hour: 12 }, fields);
      expect(validateInputs(spa), JSON.stringify(fields)).toBe(code);
    }
    const valid = Object.assign(createSpaData(), { year: 2026, month: 3, day: 20, hour: 24 });
    expect(validateInputs(valid)).toBe(0);
  });
});

describe('options', () => {
  const sunTimes = (options: SpaOptions) => getSunTimes(...LONDON, DATE, { timezone: 0, ...options });

  it('elevation, pressure, temperature, slope and azimuthRotation leave event times alone', () => {
    const base = sunTimes({});
    for (const options of [
      { elevation: 5364 }, { pressure: 500 }, { temperature: -10 }, { slope: 30 }, { azimuthRotation: 90 },
    ]) {
      expect(sunTimes(options), JSON.stringify(options)).toEqual(base);
    }
  });

  it('pressure and temperature change the refracted elevation', () => {
    const at = (options: SpaOptions) => getSolarPosition(...LONDON, new Date('2026-03-20T07:00:00Z'), options)!;
    const base = at({});
    expect(at({ pressure: 0 }).elevation).toBeLessThan(base.elevation);
    expect(at({ pressure: 500 }).elevation).toBeLessThan(base.elevation);
    expect(at({ temperature: -30 }).elevation).toBeGreaterThan(base.elevation);
    expect(at({ pressure: 0 }).azimuth).toBeCloseTo(base.azimuth, 10);
    // the zenith is the complement of the refracted elevation
    expect(base.zenith).toBeCloseTo(90 - base.elevation, 10);
  });

  it('elevation changes the position by the parallax only', () => {
    const date = new Date('2026-03-20T12:00:00Z');
    const sea = getSolarPosition(...LONDON, date, { pressure: 0 })!;
    const high = getSolarPosition(...LONDON, date, { pressure: 0, elevation: 8848 })!;
    expect(Math.abs(high.elevation - sea.elevation)).toBeGreaterThan(0);
    expect(Math.abs(high.elevation - sea.elevation)).toBeLessThan(1e-4);
  });

  it('slope and azimuthRotation set the surface for the incidence angle', () => {
    const date = new Date('2026-06-21T12:00:00Z');
    const flat = getSolarPosition(...LONDON, date)!;
    expect(flat.incidence).toBeCloseTo(flat.zenith, 10);
    // a surface tilted towards the sun by its zenith angle faces it squarely
    const facing = getSolarPosition(...LONDON, date, {
      slope: flat.zenith, azimuthRotation: flat.azimuth - 180,
    })!;
    expect(facing.incidence).toBeCloseTo(0, 4);
    // and turned away from it, at 180° minus that
    const away = getSolarPosition(...LONDON, date, {
      slope: 180 - flat.zenith, azimuthRotation: flat.azimuth,
    })!;
    expect(away.incidence).toBeCloseTo(180, 4);
  });

  it('gives an incidence angle for a surface that follows the sun all day', () => {
    // cos(incidence) is then exactly 1 (or -1), and rounding can push it just past that
    for (let minute = 0; minute < 1440; minute += 5) {
      const date = new Date(Date.UTC(2026, 5, 21, 0, minute));
      const { zenith, azimuth, azimuthAstro } = getSolarPosition(...LONDON, date)!;
      const facing = getSolarPosition(...LONDON, date, { slope: zenith, azimuthRotation: azimuthAstro })!;
      expect(facing.incidence, date.toISOString()).toBeCloseTo(0, 4);
      const away = getSolarPosition(...LONDON, date, { slope: 180 - zenith, azimuthRotation: azimuth })!;
      expect(away.incidence, date.toISOString()).toBeCloseTo(180, 4);
    }
  });

  it('atmosphericRefraction moves sunrise and sunset', () => {
    const base = sunTimes({});
    const more = sunTimes({ atmosphericRefraction: 1.5667 });
    expect(more.sunrise!.getTime()).toBeLessThan(base.sunrise!.getTime() - 60000);
    expect(more.sunset!.getTime()).toBeGreaterThan(base.sunset!.getTime() + 60000);
    expect(more.solarNoon).toEqual(base.solarNoon);
    expect(more.twilight!.civilDawn).toEqual(base.twilight!.civilDawn);
  });

  it('deltaT and deltaUt1 shift times by seconds', () => {
    const base = sunTimes({});
    const later = sunTimes({ deltaT: 67 + 120 });
    expect(msBetween(base.sunrise!, later.sunrise!)).toBeLessThan(1000);
    expect(msBetween(base.sunrise!, later.sunrise!)).toBeGreaterThan(0);

    const date = new Date('2026-03-20T12:00:00Z');
    const position = getSolarPosition(...LONDON, date)!;
    const shifted = getSolarPosition(...LONDON, date, { deltaUt1: 0.9 })!;
    const later09 = getSolarPosition(...LONDON, new Date(date.getTime() + 900))!;
    expect(shifted.azimuth).toBeCloseTo(later09.azimuth, 8);
  });
});

describe('timezones', () => {
  afterEach(() => {
    delete process.env.TZ;
  });

  it('gives the same instants for timezoneId and the matching fixed offset', () => {
    // dates without DST in that zone
    const cases = [
      ['Asia/Kolkata', 5.5, 28.61, 77.21, '2026-06-10'], ['Asia/Kathmandu', 5.75, 27.72, 85.32, '2026-06-10'],
      ['America/St_Johns', -3.5, 47.56, -52.71, '2026-01-10'], ['Pacific/Chatham', 12.75, -43.95, -176.56, '2026-06-10'],
      ['Australia/Adelaide', 9.5, -34.93, 138.6, '2026-06-10'], ['Pacific/Kiritimati', 14, 1.87, -157.4, '2026-06-10'],
      ['Pacific/Pago_Pago', -11, -14.28, -170.7, '2026-06-10'],
    ] as const;
    for (const [timezoneId, timezone, lat, lon, day] of cases) {
      const date = new Date(`${day}T00:00:00Z`);
      expect(getSunTimes(lat, lon, date, { timezoneId }), timezoneId).toEqual(
        getSunTimes(lat, lon, date, { timezone })
      );
    }
  });

  it('picks the local calendar day in fractional timezones', () => {
    // 00:15 on 3 May in UTC-5:30 is 05:45 UTC on 3 May; 23:50 on 2 May in UTC+5:45 is 18:05 UTC on 2 May
    const may3 = getSolarNoon(0, -82.5, new Date('2026-05-03T05:45:00Z'), { timezone: -5.5 })!;
    expect(new Date(may3.getTime() - 5.5 * 3600000).getUTCDate()).toBe(3);
    const may2 = getSolarNoon(27.72, 85.32, new Date('2026-05-02T18:05:00Z'), { timezone: 5.75 })!;
    expect(new Date(may2.getTime() + 5.75 * 3600000).getUTCDate()).toBe(2);
  });

  it('lets timezone take precedence over timezoneId', () => {
    const date = new Date('2026-05-03T12:00:00Z');
    expect(getSunTimes(35.68, 139.65, date, { timezone: 9, timezoneId: 'America/New_York' })).toEqual(
      getSunTimes(35.68, 139.65, date, { timezone: 9 })
    );
  });

  it('handles the days DST starts and ends', () => {
    const nyc = [40.7128, -74.006] as const;
    for (const [day, offsetBefore] of [['2026-03-08', -5], ['2026-11-01', -4]] as const) {
      // just after local midnight, before the switch at 02:00
      const date = new Date(Date.parse(`${day}T00:30:00Z`) - offsetBefore * 3600000);
      const times = getSunTimes(...nyc, date, { timezoneId: 'America/New_York' });
      const local = (d: Date) =>
        new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', dateStyle: 'short' }).format(d);
      expect(local(times.sunrise!), day).toBe(day);
      expect(local(times.solarNoon!), day).toBe(day);
      expect(local(times.sunset!), day).toBe(day);
      // same instants as the day's own offset, which is the offset after the switch
      // at solar noon (the library takes the offset at the given instant)
      const viaOffset = getSunTimes(...nyc, date, { timezone: offsetBefore });
      expect(msBetween(times.sunrise!, viaOffset.sunrise!)).toBeLessThan(5000);
    }
  });

  it('uses seconds of a historical runtime offset (LMT)', () => {
    process.env.TZ = 'Africa/Monrovia';
    // Monrovia was UTC-00:43:08 in 1910; getTimezoneOffset() rounds that to whole minutes
    const date = new Date('1910-03-15T12:00:00Z');
    expect(date.getTimezoneOffset()).not.toBe(0);
    expect(getSolarPosition(6.3, -10.8, date)).toEqual(getSolarPosition(6.3, -10.8, date, { timezone: 0 }));
    expect(getSunTimes(6.3, -10.8, date)).toEqual(
      getSunTimes(6.3, -10.8, date, { timezone: -(43 * 60 + 8) / 3600 })
    );
  });

  it('works in the runtime timezone when no timezone is given', () => {
    for (const tz of ['UTC', 'Asia/Tokyo', 'America/Los_Angeles', 'Asia/Kolkata']) {
      process.env.TZ = tz;
      const date = new Date('2026-07-01T12:00:00Z');
      expect(getSunTimes(...LONDON, date), tz).toEqual(
        getSunTimes(...LONDON, date, { timezone: -date.getTimezoneOffset() / 60 })
      );
    }
  });
});

describe('calendar', () => {
  it('keeps years 0 to 99 in their own century', () => {
    for (const iso of ['0050-06-21T12:00:00Z', '0001-01-01T12:00:00Z', '0099-12-31T12:00:00Z']) {
      const date = new Date(iso);
      for (const options of [{ timezone: 0 }, { timezoneId: 'UTC' }, { timezone: 5.5 }]) {
        const noon = getSolarNoon(...LONDON, date, options);
        expect(noon, `${iso} ${JSON.stringify(options)}`).not.toBeNull();
        expect(noon!.getUTCFullYear(), `${iso} ${JSON.stringify(options)}`).toBe(date.getUTCFullYear());
        expect(msBetween(noon!, date), iso).toBeLessThan(86400000);
      }
    }
  });

  it('handles years before 1 AD with a timezoneId', () => {
    const date = new Date('-000500-06-21T12:00:00Z');
    const viaId = getSunTimes(...LONDON, date, { timezoneId: 'UTC' });
    expect(viaId.sunrise).not.toBeNull();
    expect(viaId).toEqual(getSunTimes(...LONDON, date, { timezone: 0 }));
    expect(viaId.solarNoon!.getUTCFullYear()).toBe(-500);
  });

  it('reads early dates in the Gregorian calendar of Date', () => {
    // The June solstice stays near 21 June in the Gregorian calendar, so the
    // sunrise in 1500 is close to today's; in the Julian calendar it would be
    // ten days later in the season, several minutes off.
    const modern = getSunrise(...LONDON, new Date('2026-06-21T12:00:00Z'), { timezone: 0 })!;
    const old = getSunrise(...LONDON, new Date('1500-06-21T12:00:00Z'), { timezone: 0 })!;
    const timeOfDay = (d: Date) => d.getTime() - Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    expect(Math.abs(timeOfDay(modern) - timeOfDay(old))).toBeLessThan(120000);
  });

  it('handles 29 February', () => {
    const times = getSunTimes(...LONDON, new Date('2024-02-29T12:00:00Z'), { timezone: 0 });
    expect(times.sunrise!.toISOString().slice(0, 10)).toBe('2024-02-29');
    expect(times.sunset!.toISOString().slice(0, 10)).toBe('2024-02-29');
  });

  it('builds UTC timestamps for any year', () => {
    expect(utcTimestamp(2026, 3, 20, 12, 30, 15, 500)).toBe(Date.UTC(2026, 2, 20, 12, 30, 15, 500));
    expect(new Date(utcTimestamp(50, 6, 21)).toISOString()).toBe('0050-06-21T00:00:00.000Z');
    expect(new Date(utcTimestamp(-500, 1, 1)).toISOString()).toBe('-000500-01-01T00:00:00.000Z');
    expect(fractionalHourToDate(50, 6, 21, 25.5, 2).toISOString()).toBe('0050-06-21T23:30:00.000Z');
    expect(fractionalHourToDate(2026, 1, 1, -1, 0).toISOString()).toBe('2025-12-31T23:00:00.000Z');
    expect(Number.isNaN(fractionalHourToDate(2026, 1, 1, NaN, 0).getTime())).toBe(true);
  });
});
