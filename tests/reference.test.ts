/**
 * Checks against independent reference data. Sources and licenses: tests/fixtures/README.md
 */
import { describe, it, expect } from 'vitest';
import { getSolarPosition, getSunrise, getSunset, getSolarNoon, getTwilight } from '../src/index';
import { createSpaData, spaCalculate } from '../src/spa';
import { SpaFunction } from '../src/types';
import { julianDay } from '../src/utils/date';
import { eventsInWindow, readFixture, HORIZON, elevationRate, msBetween, EventKind } from './helpers';

/** |actual - expected| < 1.5 * 10^-decimals, like numpy's assert_almost_equal used by pvlib */
function expectAlmost(actual: number, expected: number, decimals: number, what: string) {
  expect(Math.abs(actual - expected), `${what}: ${actual} vs ${expected}`).toBeLessThan(
    1.5 * 10 ** -decimals
  );
}

describe('NREL TP-560-34302 Appendix A.5 (Golden, CO, 2003-10-17 12:30:30 MST)', () => {
  const inputs = {
    latitude: 39.742476,
    longitude: -105.1786,
    elevation: 1830.14,
    pressure: 820,
    temperature: 11,
    deltaT: 67,
    deltaUt1: 0,
    slope: 30,
    azimuthRotation: -10,
    atmosphericRefraction: 0.5667,
  };
  const instant = new Date('2003-10-17T19:30:30Z');

  function run() {
    const spa = createSpaData();
    Object.assign(spa, inputs, {
      year: 2003, month: 10, day: 17, hour: 12, minute: 30, second: 30, timezone: -7,
      function: SpaFunction.SPA_ALL,
    });
    expect(spaCalculate(spa)).toBe(0);
    return spa;
  }

  it('matches every intermediate value (as listed by pvlib)', () => {
    const spa = run();
    const expected: [keyof typeof spa, number, number][] = [
      ['jd', 2452930.312847, 6],
      ['jc', 0.0379277986858, 6],
      ['jde', 2452930.313623, 5],
      ['jce', 0.037927819916852, 10],
      ['jme', 0.003792781991685, 10],
      ['l', 24.0182616917, 6],
      ['b', -0.0001011219, 6],
      ['r', 0.9965422974, 6],
      ['theta', 204.0182616917, 6],
      ['beta', 0.0001011219, 6],
      ['x0', 17185.861179, 5],
      ['x1', 1722.893218, 5],
      ['x2', 18234.075703, 5],
      ['x3', 18420.071012, 5],
      ['x4', 51.686951, 6],
      ['delPsi', -0.0039984, 6],
      ['delEpsilon', 0.00166657, 6],
      ['epsilon0', 84379.672625, 6],
      ['epsilon', 23.440465, 6],
      ['delTau', -0.005711, 6],
      ['lamda', 204.0085519281, 6],
      ['nu0', 318.515579, 3],
      ['nu', 318.51191, 5],
      ['alpha', 202.227408, 6],
      ['delta', -9.31434, 6],
      ['h', 11.10590, 4],
      ['xi', 0.002451, 6],
      ['delAlpha', -0.000369, 4],
      ['alphaPrime', 202.22704, 5],
      ['deltaPrime', -9.316179, 5],
      ['hPrime', 11.10627, 5],
      ['e0', 39.872046, 6],
      ['delE', 0.016332, 6],
      ['e', 39.888378, 6],
      ['zenith', 50.11162, 5],
      ['azimuthAstro', 14.340241, 5],
      ['azimuth', 194.340241, 5],
    ];
    for (const [key, value, decimals] of expected) {
      expectAlmost(spa[key] as number, value, decimals, key);
    }
    expect(spa.eot).toBeCloseTo(14.64, 2);
  });

  it('matches the zenith, azimuth and incidence printed by spa_tester.c', () => {
    const position = getSolarPosition(inputs.latitude, inputs.longitude, instant, inputs)!;
    expectAlmost(position.zenith, 50.111622, 6, 'zenith');
    expectAlmost(position.azimuth, 194.340241, 6, 'azimuth');
    expectAlmost(position.incidence, 25.187, 6, 'incidence');
    expectAlmost(position.rightAscension, 202.227408, 6, 'alpha');
    expectAlmost(position.declination, -9.31434, 6, 'delta');
    expectAlmost(position.hourAngle, 11.1059, 4, 'H');
  });

  it('matches the sunrise, transit and sunset', () => {
    const options = { ...inputs, timezone: -7 };
    // spa_tester.c prints 06:12:43 and 17:20:19 local time, with the seconds truncated
    const sunrise = getSunrise(inputs.latitude, inputs.longitude, instant, options)!;
    expect(msBetween(sunrise, '2003-10-17T13:12:43.5Z')).toBeLessThan(1500);
    // spa.c finds the events of the UT day, so its sunset (00:20:19 UT on the 17th) is
    // the one of the local evening before. This library gives that one for the 16th.
    const evening = new Date('2003-10-16T19:30:30Z');
    const sunset = getSunset(inputs.latitude, inputs.longitude, evening, options)!;
    expect(msBetween(sunset, '2003-10-17T00:20:19.5Z')).toBeLessThan(1500);
    // JPL DE440s (Skyfield) has it at 00:20:18.425 UT
    expect(msBetween(sunset, '2003-10-17T00:20:18.425Z')).toBeLessThan(1500);
    // JPL DE440s (Skyfield) transit
    const noon = getSolarNoon(inputs.latitude, inputs.longitude, instant, options)!;
    expect(msBetween(noon, '2003-10-17T18:46:04.990Z')).toBeLessThan(1000);
  });
});

describe('527 positions computed by NREL spa.c', () => {
  // delta_t 0, elevation 0, pressure 1000, temperature 10, refraction 0.5667
  const options = { deltaT: 0, elevation: 0, pressure: 1000, temperature: 10, atmosphericRefraction: 0.5667 };
  const rows = readFixture('spa_reference_testdata.csv');

  it('has all the rows', () => {
    expect(rows).toHaveLength(512);
  });

  // in UTC, in the runtime's timezone, and in one whose 1910 offset has seconds (-00:43:08)
  it.each([
    ['UTC', { timezone: 0 }],
    ['the runtime timezone', {}],
    ['a timezone with seconds in its offset', { timezoneId: 'Africa/Monrovia' }],
  ])('matches azimuth and zenith to 1e-6 degrees in %s', (_, zone) => {
    for (const [date, lat, lon, azimuth, zenith] of rows) {
      const position = getSolarPosition(Number(lat), Number(lon), new Date(date), { ...options, ...zone })!;
      const where = `${date} ${lat},${lon}`;
      expectAlmost(position.zenith, Number(zenith), 6, `zenith ${where}`);
      // the azimuth is undefined with the sun right overhead, so no case here has it there
      const diff = Math.abs(((position.azimuth - Number(azimuth) + 540) % 360) - 180);
      expect(diff, `azimuth ${where}`).toBeLessThan(1.5e-6);
    }
  });
});

describe('other published positions (solarpositioning SPATest)', () => {
  it('matches 2012-12-22 at 41°S and 3°S', () => {
    const options = { elevation: 100, pressure: 1000, temperature: 20, deltaT: 0 };
    const date = new Date('2012-12-22T12:00:00Z');
    // the published values are rounded; SPATest allows 1e-4
    const south = getSolarPosition(-41, 0, date, options)!;
    expect(Math.abs(south.azimuth - 359.08592)).toBeLessThan(1e-4);
    expect(Math.abs(south.zenith - 17.5658)).toBeLessThan(1e-4);
    const equator = getSolarPosition(-3, 0, date, options)!;
    expect(Math.abs(equator.azimuth - 180.790356)).toBeLessThan(1e-4);
    expect(Math.abs(equator.zenith - 20.4285)).toBeLessThan(1e-4);
  });

  it('matches the unrefracted position at Golden and in the year 6000', () => {
    const golden = getSolarPosition(39.742476, -105.1786, new Date('2003-10-17T19:30:30Z'), {
      elevation: 1830.14, deltaT: 67, pressure: 0,
    })!;
    expect(Math.abs(golden.azimuth - 194.34024)).toBeLessThan(1e-4);
    expect(Math.abs(golden.zenith - 50.1279)).toBeLessThan(1e-4);

    const future = getSolarPosition(45, 0, new Date('6000-06-21T12:00:00Z'), { deltaT: 0, pressure: 0 })!;
    expect(Math.abs(future.zenith - 22.139936713)).toBeLessThan(1e-6);
  });
});

describe('Julian day', () => {
  // Meeus, Astronomical Algorithms, ch. 7, as listed by pvlib (Julian calendar before 1582)
  const meeus: [[number, number, number, number, number, number], number][] = [
    [[2000, 1, 1, 12, 0, 0], 2451545.0],
    [[1999, 1, 1, 0, 0, 0], 2451179.5],
    [[1987, 1, 27, 0, 0, 0], 2446822.5],
    [[1987, 6, 19, 12, 0, 0], 2446966.0],
    [[1988, 1, 27, 0, 0, 0], 2447187.5],
    [[1988, 6, 19, 12, 0, 0], 2447332.0],
    [[1900, 1, 1, 0, 0, 0], 2415020.5],
    [[1600, 1, 1, 0, 0, 0], 2305447.5],
    [[1600, 12, 31, 0, 0, 0], 2305812.5],
    [[837, 4, 10, 7, 12, 0], 2026871.8],
    [[-123, 12, 31, 0, 0, 0], 1676496.5],
    [[-122, 1, 1, 0, 0, 0], 1676497.5],
    [[-1000, 7, 12, 12, 0, 0], 1356001.0],
    [[-1000, 2, 29, 0, 0, 0], 1355866.5],
    [[-1001, 8, 17, 21, 36, 0], 1355671.4],
    [[-4712, 1, 1, 12, 0, 0], 0.0],
  ];

  it('matches Meeus in the Julian/Gregorian calendar of spa.c', () => {
    for (const [[y, mo, d, h, mi, s], jd] of meeus) {
      expect(julianDay(y, mo, d, h, mi, s, 0, 0, false), `${y}-${mo}-${d}`).toBeCloseTo(jd, 6);
    }
  });

  it('reads dates in the proleptic Gregorian calendar of JavaScript Date by default', () => {
    for (let year = -2000; year <= 6000; year += 37) {
      for (const [month, day] of [[1, 1], [2, 29], [3, 1], [10, 10], [12, 31]]) {
        const date = new Date(0);
        date.setUTCFullYear(year, month - 1, day);
        date.setUTCHours(6, 0, 0, 0);
        const fromEpoch = date.getTime() / 86400000 + 2440587.5;
        const jd = julianDay(
          date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), 6, 0, 0, 0, 0
        );
        expect(jd, date.toISOString()).toBeCloseTo(fromEpoch, 8);
      }
    }
  });
});

describe('sunrise and sunset in pvlib', () => {
  const pvlib = { deltaT: 64, timezone: 0 };

  it('matches the synthetic cases to 1.5 s', () => {
    const cases = [
      [-35, '1996-07-05', '1996-07-05T07:08:15Z', '1996-07-05T17:01:04Z'],
      [-35, '2004-12-04', '2004-12-04T04:38:57Z', '2004-12-04T19:02:02Z'],
      [35, '1994-01-02', '1994-01-02T07:08:12Z', '1994-01-02T16:59:55Z'],
    ] as const;
    for (const [lat, day, rise, set] of cases) {
      const date = new Date(`${day}T12:00:00Z`);
      expect(msBetween(getSunrise(lat, 0, date, pvlib)!, rise), `${lat} ${day}`).toBeLessThan(1500);
      expect(msBetween(getSunset(lat, 0, date, pvlib)!, set), `${lat} ${day}`).toBeLessThan(1500);
    }
  });

  it('matches the USNO times of Golden (MST) and Beijing to 150 s', () => {
    const cases = [
      [39.0, -105.0, -7, ['2015-01-02 07:19 16:49', '2015-04-02 05:43 18:24', '2015-08-02 05:01 19:10', '2015-12-02 07:01 16:38']],
      [39.917, 116.383, 8, ['2015-01-02 07:36 17:00', '2015-04-02 05:58 18:39', '2015-08-02 05:13 19:28', '2015-12-02 07:17 16:50']],
    ] as const;
    for (const [lat, lon, timezone, days] of cases) {
      for (const row of days) {
        const [day, rise, set] = row.split(' ');
        const offset = `${timezone < 0 ? '-' : '+'}${String(Math.abs(timezone)).padStart(2, '0')}:00`;
        const date = new Date(`${day}T12:00:00${offset}`);
        const options = { deltaT: 64, timezone };
        expect(msBetween(getSunrise(lat, lon, date, options)!, `${day}T${rise}:00${offset}`), row).toBeLessThan(150000);
        expect(msBetween(getSunset(lat, lon, date, options)!, `${day}T${set}:00${offset}`), row).toBeLessThan(150000);
      }
    }
  });
});

describe('events from JPL DE440s (Skyfield)', () => {
  const rows = readFixture('jpl_events.csv', true);
  const options = { deltaT: 69.184 };

  it('has all the rows', () => {
    expect(rows).toHaveLength(56);
  });

  for (const [start, end, latText, lonText, horizonText, rises, sets, transits] of rows) {
    const lat = Number(latText);
    const lon = Number(lonText);
    const horizon = Number(horizonText) === -0.8333333333333334 ? HORIZON : Number(horizonText);

    it(`matches ${start.slice(0, 10)} at ${lat.toFixed(2)},${lon.toFixed(2)}, altitude ${horizon}`, () => {
      const window = [Date.parse(start), Date.parse(end)] as const;
      const check = (kind: EventKind, expectedText: string, toleranceFor: (time: number) => number) => {
        const expected = expectedText ? expectedText.split(';').map(Date.parse) : [];
        const actual = eventsInWindow(lat, lon, window[0], window[1], horizon, kind, options);
        expect(actual.map((t) => new Date(t).toISOString()), kind).toHaveLength(expected.length);
        expected.forEach((time, i) => {
          expect(Math.abs(actual[i] - time), `${kind} ${new Date(time).toISOString()}`).toBeLessThan(
            toleranceFor(time)
          );
        });
      };
      // SPA's 0.0003° plus the parallax this library leaves out of event times
      // (up to 0.0024°), turned into time at the sun's elevation rate, plus 1 s
      const eventTolerance = (time: number) =>
        1000 + (0.003 / Math.abs(elevationRate(lat, lon, time, options))) * 1000;

      check('rise', rises, eventTolerance);
      check('set', sets, eventTolerance);
      if (horizon === HORIZON) check('transit', transits, () => 1000);
    });
  }
});

describe('events from the US Naval Observatory tables', () => {
  // minute resolution; solarpositioning allows 90 s
  const options = { deltaT: 69.184 };
  const files = [
    ['usno_reference_testdata.csv', HORIZON, 144],
    ['usno_reference_testdata_extreme.csv', HORIZON, 72],
    ['usno_reference_testdata_civil.csv', -6, 144],
  ] as const;

  for (const [file, altitude, count] of files) {
    it(`matches ${file}`, () => {
      const rows = readFixture(file);
      expect(rows).toHaveLength(count);

      for (const [date, latText, lonText, type, rise, set] of rows) {
        const lat = Number(latText);
        const lon = Number(lonText);
        const day = date.slice(0, 10);
        const start = Date.parse(`${day}T00:00:00Z`);
        const where = `${file} ${day} ${lat},${lon}`;

        for (const [kind, expected] of [['rise', rise], ['set', set]] as const) {
          const actual = eventsInWindow(lat, lon, start, start + 86400000, altitude, kind, options);
          if (type !== 'NORMAL' || !expected) {
            expect(actual, `${where} ${kind}`).toHaveLength(0);
            continue;
          }
          expect(actual, `${where} ${kind}`).toHaveLength(1);
          expect(msBetween(actual[0], `${day}T${expected}:00Z`), `${where} ${kind}`).toBeLessThan(90000);
        }
      }
    });
  }
});

describe('twilight published by other libraries', () => {
  it('matches the London times from timeanddate.com used by astral (60 s)', () => {
    const rows = [
      // day, astronomical dawn, nautical dawn, civil dawn, sunrise, noon, sunset, civil dusk, nautical dusk
      ['2015-12-01', '05:41', '06:22', '07:04', '07:43', '11:49', '15:55', '16:34', '17:16'],
      ['2015-12-02', '05:42', '06:23', '07:05', '07:45', '11:49', '15:54', '16:34', '17:16'],
      ['2015-12-03', '05:44', '06:24', '07:06', '07:46', '11:50', '15:54', '16:33', '17:16'],
      ['2015-12-12', '05:52', '06:33', '07:16', '07:56', '11:54', '15:51', '16:31', '17:14'],
      ['2015-12-25', '06:01', '06:41', '07:25', '08:05', '12:00', '15:55', '16:36', '17:19'],
    ];
    for (const [day, astro, nautical, civil, rise, noon, set, civilDusk, nauticalDusk] of rows) {
      const date = new Date(`${day}T12:00:00Z`);
      const twilight = getTwilight(51.5, -0.1333333, date, { timezone: 0 })!;
      const expect60 = (actual: Date | null, hhmm: string) =>
        expect(msBetween(actual!, `${day}T${hhmm}:00Z`), `${day} ${hhmm}`).toBeLessThanOrEqual(60000);
      expect60(twilight.astronomicalDawn, astro);
      expect60(twilight.nauticalDawn, nautical);
      expect60(twilight.civilDawn, civil);
      expect60(getSunrise(51.5, -0.1333333, date, { timezone: 0 }), rise);
      expect60(getSolarNoon(51.5, -0.1333333, date, { timezone: 0 }), noon);
      expect60(getSunset(51.5, -0.1333333, date, { timezone: 0 }), set);
      expect60(twilight.civilDusk, civilDusk);
      expect60(twilight.nauticalDusk, nauticalDusk);
    }
  });

  it('reports astronomical twilight that does not happen (JPL Horizons, via suncalc)', () => {
    const london = getTwilight(51.5074, -0.1278, new Date('2026-05-22T12:00:00Z'), { timezone: 0 })!;
    expect(london.astronomicalDusk).toBeNull();
    expect(msBetween(london.astronomicalDawn!, '2026-05-22T00:18:06Z')).toBeLessThan(60000);

    const berlin = getTwilight(52.52, 13.405, new Date('2027-07-26T12:00:00Z'), { timezone: 0 })!;
    expect(berlin.astronomicalDawn).toBeNull();
    expect(msBetween(berlin.astronomicalDusk!, '2027-07-26T22:50:31Z')).toBeLessThan(60000);
  });
});
