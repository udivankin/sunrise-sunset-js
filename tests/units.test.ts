/**
 * Unit tests for the rise/transit/set solver and the math helpers
 */
import { describe, it, expect } from 'vitest';
import {
  findRiseAndSet,
  findSunTransit,
  rtsAlphaDeltaPrime,
  sunAt,
  sunHourAngleAtRiseSet,
  RtsContext,
} from '../src/calculations/rts';
import { limitDegrees, limitDegrees180pm, limitMinutes, limitZero2one } from '../src/utils/math';
import { getSunTimes, getSolarPosition } from '../src/index';

describe('math helpers', () => {
  it('wraps angles and day fractions', () => {
    expect(limitDegrees(-30)).toBeCloseTo(330, 12);
    expect(limitDegrees(725)).toBeCloseTo(5, 12);
    expect(limitDegrees180pm(190)).toBeCloseTo(-170, 12);
    expect(limitDegrees180pm(-190)).toBeCloseTo(170, 12);
    expect(limitDegrees180pm(180)).toBeCloseTo(180, 12);
    expect(limitZero2one(-0.25)).toBeCloseTo(0.75, 12);
    expect(limitZero2one(1.25)).toBeCloseTo(0.25, 12);
  });

  it('wraps the equation of time into -20 to 20 minutes', () => {
    expect(limitMinutes(-1430)).toBeCloseTo(10, 12);
    expect(limitMinutes(1430)).toBeCloseTo(-10, 12);
    expect(limitMinutes(15)).toBe(15);
  });

  it('interpolates right ascension across 360°', () => {
    // RA moves about 0.92° a day when it passes 0° at the March equinox
    expect(rtsAlphaDeltaPrime([359.08, 0, 0.92], 0.5)).toBeCloseTo(0.46, 6);
    expect(rtsAlphaDeltaPrime([358.5, 359.42, 0.34], 0.5)).toBeCloseTo(359.88, 6);
  });

  it('reports no hour angle for an altitude the sun never reaches', () => {
    expect(sunHourAngleAtRiseSet(89, 23, -0.8333)).toBe(-99999);
    expect(sunHourAngleAtRiseSet(0, 0, -0.8333)).toBeCloseTo(90.8333, 3);
  });
});

describe('rise and set solver', () => {
  // A synthetic sun near the pole whose declination climbs fast (1.6° a day; steps
  // of 2° or more would be read as a right ascension wrapping around 360°): at transit
  // it never gets down to the horizon, but half a day earlier it was below it.
  const climbing: RtsContext = {
    alpha: [0, 0, 0], delta: [-1.9, -0.3, 1.3], nu: 180, latitude: 89, longitude: 0, deltaT: 0,
  };

  it('finds a rise that the declination at transit alone would miss', () => {
    const transit = findSunTransit(climbing);
    expect(Math.abs(sunAt(climbing, transit).hourAngle)).toBeLessThan(1e-6);
    const top = sunAt(climbing, transit);
    expect(sunHourAngleAtRiseSet(89, top.declination, -0.8333)).toBe(-99999);

    const { rise, set } = findRiseAndSet(climbing, transit, -0.8333);
    expect(rise).not.toBeNull();
    expect(rise!).toBeLessThan(transit);
    expect(sunAt(climbing, rise!).altitude).toBeCloseTo(-0.8333, 6);
    // by the next lower culmination it is above the horizon for good
    expect(set).toBeNull();
  });

  it('finds no event when the sun never reaches the altitude', () => {
    const transit = findSunTransit(climbing);
    expect(findRiseAndSet(climbing, transit, 30)).toEqual({ rise: null, set: null });
    expect(findRiseAndSet(climbing, transit, -60)).toEqual({ rise: null, set: null });
  });

  it('keeps solar noon with its sunrise and sunset near local midnight', () => {
    // New York read in UTC+7: solar noon is at about local midnight
    const times = getSunTimes(40.7128, -74.006, new Date('2026-01-02T12:00:00Z'), { timezone: 7 });
    expect(times.sunrise!.getTime()).toBeLessThan(times.solarNoon!.getTime());
    expect(times.solarNoon!.getTime()).toBeLessThan(times.sunset!.getTime());
    expect(times.sunset!.getTime() - times.sunrise!.getTime()).toBeLessThan(12 * 3600000);
    const position = getSolarPosition(40.7128, -74.006, times.solarNoon!)!;
    expect(Math.abs(((position.hourAngle + 180) % 360) - 180)).toBeLessThan(0.001);
    // and twilight is around that same solar noon
    const noon = times.solarNoon!.getTime();
    expect(Math.abs(times.twilight!.civilDawn!.getTime() - noon)).toBeLessThan(12 * 3600000);
    expect(Math.abs(times.twilight!.civilDusk!.getTime() - noon)).toBeLessThan(12 * 3600000);
  });

  it('never returns a sunrise after the sunset near the polar circle edges', () => {
    // 85°N on 8 October: the sun stays below the horizon (it used to give a sunrise
    // two hours after the sunset); Longyearbyen on 15 February: the first sunrise
    // (it used to give none)
    const dark = getSunTimes(85, 0, new Date('2026-10-08T12:00:00Z'), { timezone: 0 });
    expect(dark.sunrise).toBeNull();
    expect(dark.sunset).toBeNull();

    const first = getSunTimes(78.2232, 15.6267, new Date('2026-02-15T12:00:00Z'), { timezone: 0 });
    expect(first.sunrise).not.toBeNull();
    expect(first.sunrise!.getTime()).toBeLessThan(first.sunset!.getTime());
  });
});
