/**
 * Physical self-checks over a grid of places, dates and timezones: the library's
 * own solar position must agree with the times it returns.
 */
import { describe, it, expect } from 'vitest';
import { getSunTimes, getSolarPosition, getSunrise, getSunset, getSolarNoon, getTwilight } from '../src/index';
import { geometricElevation } from './helpers';

const LATITUDES = [-89.5, -78.2, -66.6, -45, -12, 0, 23.4, 51.5, 64.1, 69.6, 78.2, 85, 89.5];
const DAYS = Array.from({ length: 24 }, (_, i) => {
  const month = String(Math.floor(i / 2) + 1).padStart(2, '0');
  return `2026-${month}-${i % 2 ? '16' : '01'}`;
});
// [longitude, timezone]: matching, far from the meridian, fractional, across the date line
const ZONES: [number, number][] = [
  [15, 1], [-74.006, -5], [139.65, 9], [77.2, 5.5], [85.3, 5.75], [-52.7, -3.5],
  [179.5, 12.75], [-179.5, -11], [-74.006, 7], [30, -10],
];

// Event altitude (geometric, sun's centre) for each time in getSunTimes
const ALTITUDES = {
  sunrise: -0.8333, sunset: -0.8333,
  civilDawn: -6, civilDusk: -6, nauticalDawn: -12, nauticalDusk: -12,
  astronomicalDawn: -18, astronomicalDusk: -18,
  goldenMorningEnd: 6, goldenEveningStart: 6, blueMorningStart: -4, blueEveningEnd: -4,
};

function allTimes(lat: number, lon: number, date: Date, timezone: number) {
  const times = getSunTimes(lat, lon, date, { timezone });
  const t = times.twilight!;
  return {
    times,
    events: {
      sunrise: times.sunrise, sunset: times.sunset,
      civilDawn: t.civilDawn, civilDusk: t.civilDusk,
      nauticalDawn: t.nauticalDawn, nauticalDusk: t.nauticalDusk,
      astronomicalDawn: t.astronomicalDawn, astronomicalDusk: t.astronomicalDusk,
      goldenMorningEnd: t.goldenHour.morning.end, goldenEveningStart: t.goldenHour.evening.start,
      blueMorningStart: t.blueHour.morning.start, blueEveningEnd: t.blueHour.evening.end,
    },
  };
}

describe('self-consistency', () => {
  // Each block covers all latitudes and days for one zone, so a failure names the zone
  for (const [lon, timezone] of ZONES) {
    it(`holds at longitude ${lon} in UTC${timezone >= 0 ? '+' : ''}${timezone}`, () => {
      for (const lat of LATITUDES) {
        for (const day of DAYS) {
          const date = new Date(`${day}T12:00:00Z`);
          const where = `${lat},${lon} tz ${timezone} on ${day}`;
          const { times, events } = allTimes(lat, lon, date, timezone);
          const noon = times.solarNoon!;
          expect(noon, where).not.toBeNull();

          // solar noon: the sun is on the meridian, at its highest
          const position = getSolarPosition(lat, lon, noon, { pressure: 0 })!;
          const hourAngle = ((position.hourAngle + 180) % 360) - 180;
          expect(Math.abs(hourAngle), `hour angle at noon ${where}`).toBeLessThan(0.01);
          if (Math.abs(lat) < 89) {
            const top = position.elevation;
            expect(geometricElevation(lat, lon, noon.getTime() - 600000), where).toBeLessThan(top);
            expect(geometricElevation(lat, lon, noon.getTime() + 600000), where).toBeLessThan(top);
          }

          // solar noon is on the requested local day (give or take the seconds a day
          // can lack a solar noon when the timezone is far from solar time)
          const requested = new Date(date.getTime() + timezone * 3600000);
          const dayStart = Date.UTC(requested.getUTCFullYear(), requested.getUTCMonth(), requested.getUTCDate());
          const localNoon = noon.getTime() + timezone * 3600000;
          expect(localNoon, `noon day ${where}`).toBeGreaterThan(dayStart - 60000);
          expect(localNoon, `noon day ${where}`).toBeLessThan(dayStart + 86400000 + 60000);

          // the sun is at the event's altitude at every returned time
          // (topocentric vs geocentric parallax is up to 0.0024°)
          for (const [name, time] of Object.entries(events)) {
            if (!time) continue;
            const altitude = ALTITUDES[name as keyof typeof ALTITUDES];
            expect(
              Math.abs(geometricElevation(lat, lon, time) - altitude),
              `${name} ${time.toISOString()} ${where}`
            ).toBeLessThan(0.005);
          }

          // morning events before noon, evening events after it, each in order,
          // and all within half a day of noon
          const order = [
            events.astronomicalDawn, events.nauticalDawn, events.civilDawn, events.blueMorningStart,
            events.sunrise, events.goldenMorningEnd, noon, events.goldenEveningStart, events.sunset,
            events.blueEveningEnd, events.civilDusk, events.nauticalDusk, events.astronomicalDusk,
          ].filter((time): time is Date => time !== null).map((time) => time.getTime());
          for (let i = 1; i < order.length; i++) {
            expect(order[i - 1], `order ${where}`).toBeLessThan(order[i]);
          }
          expect(order[order.length - 1] - order[0], where).toBeLessThanOrEqual(86400000);
        }
      }
    });
  }

  it('reports an event exactly when the sun crosses that altitude on that side of noon', () => {
    for (const lat of [-89.5, -78.2, -66.6, 64.1, 69.6, 78.2, 89.5]) {
      for (const day of DAYS) {
        const { times, events } = allTimes(lat, 15, new Date(`${day}T12:00:00Z`), 1);
        const noon = times.solarNoon!.getTime();
        const top = geometricElevation(lat, 15, noon);
        const before = geometricElevation(lat, 15, noon - 43200000);
        const after = geometricElevation(lat, 15, noon + 43200000);
        const where = `lat ${lat} on ${day}`;
        // margins keep grazing cases, where sampling cannot decide, out of this check
        for (const [name, time] of Object.entries(events)) {
          const altitude = ALTITUDES[name as keyof typeof ALTITUDES];
          const morning = /rise|Dawn|Morning/.test(name);
          const low = morning ? before : after;
          if (top > altitude + 0.01 && low < altitude - 0.01) {
            expect(time, `${name} ${where}`).not.toBeNull();
          } else if (top < altitude - 0.01 || low > altitude + 0.01) {
            expect(time, `${name} ${where}`).toBeNull();
          }
        }
      }
    }
  });

  it('gives the same answer for any time of the requested day', () => {
    for (const [lat, lon, timezone] of [[51.5, -0.13, 0], [69.6, 18.96, 1], [-33.87, 151.21, 11], [40.71, -74.0, -5]]) {
      const day = Date.UTC(2026, 2, 20) - timezone * 3600000;
      const reference = getSunTimes(lat, lon, new Date(day + 43200000), { timezone });
      for (const offset of [0, 1, 6 * 3600000, 86399999]) {
        expect(getSunTimes(lat, lon, new Date(day + offset), { timezone })).toEqual(reference);
      }
    }
  });

  it('agrees between the single-event functions and getSunTimes', () => {
    for (const [lon, timezone] of ZONES) {
      for (const lat of [-66.6, 0, 51.5, 78.2]) {
        const date = new Date('2026-04-16T12:00:00Z');
        const options = { timezone };
        const times = getSunTimes(lat, lon, date, options);
        expect(getSunrise(lat, lon, date, options)).toEqual(times.sunrise);
        expect(getSunset(lat, lon, date, options)).toEqual(times.sunset);
        expect(getSolarNoon(lat, lon, date, options)).toEqual(times.solarNoon);
        expect(getTwilight(lat, lon, date, options)).toEqual(times.twilight);
      }
    }
  });

  it('keeps a long day together across midnight in the evening (Reykjavik, June)', () => {
    // The sun sets after midnight: that sunset belongs to the day it follows.
    for (let d = 10; d <= 25; d++) {
      const date = new Date(Date.UTC(2024, 5, d, 12));
      const times = getSunTimes(64.1466, -21.9426, date, { timezone: 0 });
      expect(times.sunrise!.getTime()).toBeLessThan(times.solarNoon!.getTime());
      expect(times.solarNoon!.getTime()).toBeLessThan(times.sunset!.getTime());
      const dayLength = (times.sunset!.getTime() - times.sunrise!.getTime()) / 3600000;
      expect(dayLength).toBeGreaterThan(20);
      expect(dayLength).toBeLessThan(22);
    }
  });
});
