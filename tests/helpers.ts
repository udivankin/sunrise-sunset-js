import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getSunTimes, getSolarPosition } from '../src/index';
import type { SpaOptions } from '../src/types';

/** Rows of a fixture CSV, without comments and the header */
export function readFixture(name: string, header = false): string[][] {
  const path = fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
  const rows = readFileSync(path, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => line.split(','));
  return header ? rows.slice(1) : rows;
}

export type EventKind = 'rise' | 'set' | 'transit';

/** Altitudes this library has events for, in degrees */
export const HORIZON = -0.8333;

const DAY = 86400000;

/**
 * All of this library's events at an altitude that fall in [start, end), in time order,
 * the way an almanac lists them.
 *
 * The library's events belong to local days: a solar noon on that day, and the rise
 * and set around it. The days around the window are searched too, since a rise or set
 * can fall on the day before or after. The timezone defaults to the one closest to
 * local solar time, so that every solar noon is near the middle of a local day.
 */
export function eventsInWindow(
  lat: number,
  lon: number,
  start: number,
  end: number,
  altitude: number,
  kind: EventKind,
  options: SpaOptions = {}
): number[] {
  const found = new Set<number>();
  const timezone = options.timezone ?? Math.round(lon / 15);
  const firstDay = Math.floor(start / DAY) * DAY - 2 * DAY;

  for (let day = firstDay; day < end + DAY; day += DAY) {
    const localNoon = new Date(day + DAY / 2 - timezone * 3600000);
    const times = getSunTimes(lat, lon, localNoon, { ...options, timezone });
    let time: Date | null = null;

    if (kind === 'transit') {
      time = times.solarNoon;
    } else if (altitude === HORIZON) {
      time = kind === 'rise' ? times.sunrise : times.sunset;
    } else {
      const t = times.twilight!;
      const dawn = { [-6]: t.civilDawn, [-12]: t.nauticalDawn, [-18]: t.astronomicalDawn };
      const dusk = { [-6]: t.civilDusk, [-12]: t.nauticalDusk, [-18]: t.astronomicalDusk };
      time = (kind === 'rise' ? dawn : dusk)[altitude as -6 | -12 | -18];
    }

    if (time && time.getTime() >= start && time.getTime() < end) {
      found.add(time.getTime());
    }
  }

  // two days can, rarely, both report a transit within a few seconds of midnight
  const sorted = [...found].sort((a, b) => a - b);
  return sorted.filter((t, i) => i === 0 || t - sorted[i - 1] > 60000);
}

/** Geometric (unrefracted) topocentric elevation of the sun's centre, in degrees */
export function geometricElevation(
  lat: number,
  lon: number,
  time: Date | number,
  options: SpaOptions = {}
): number {
  return getSolarPosition(lat, lon, new Date(time), { ...options, pressure: 0 })!.elevation;
}

/** How fast the elevation changes at a time, in degrees per second */
export function elevationRate(lat: number, lon: number, time: number, options: SpaOptions = {}): number {
  const step = 30000;
  return (
    (geometricElevation(lat, lon, time + step, options) - geometricElevation(lat, lon, time - step, options)) /
    ((2 * step) / 1000)
  );
}

/** Milliseconds between two times */
export const msBetween = (a: Date | number, b: Date | number): number =>
  Math.abs(new Date(a).getTime() - new Date(b).getTime());
