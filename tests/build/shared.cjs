// Checks shared by the ESM and CJS build tests: run the bundles, not just import them.
const assert = require('node:assert');

const near = (actual, expected, ms, what) =>
  assert.ok(Math.abs(actual.getTime() - Date.parse(expected)) < ms, `${what}: ${actual?.toISOString()} vs ${expected}`);

function checkMain(lib) {
  for (const name of ['getSunrise', 'getSunset', 'getSolarNoon', 'getSolarPosition', 'getTwilight', 'getSunTimes']) {
    assert.strictEqual(typeof lib[name], 'function', name);
  }
  // NREL TP-560-34302 Appendix A.5
  const options = { elevation: 1830.14, pressure: 820, temperature: 11, deltaT: 67, slope: 30, azimuthRotation: -10, timezone: -7 };
  const golden = new Date('2003-10-17T19:30:30Z');
  const position = lib.getSolarPosition(39.742476, -105.1786, golden, options);
  assert.ok(Math.abs(position.zenith - 50.111622) < 1.5e-6, `zenith ${position.zenith}`);
  assert.ok(Math.abs(position.azimuth - 194.340241) < 1.5e-6, `azimuth ${position.azimuth}`);
  assert.ok(Math.abs(position.incidence - 25.187) < 1.5e-6, `incidence ${position.incidence}`);
  near(lib.getSunrise(39.742476, -105.1786, golden, options), '2003-10-17T13:12:43.5Z', 1500, 'sunrise');
  near(lib.getSolarNoon(39.742476, -105.1786, golden, options), '2003-10-17T18:46:04.99Z', 1000, 'noon');

  const times = lib.getSunTimes(51.5074, -0.1278, new Date('2026-12-21T12:00:00Z'), { timezone: 0 });
  near(times.sunset, '2026-12-21T15:53:25Z', 1500, 'sunset');
  near(lib.getSunset(51.5074, -0.1278, new Date('2026-12-21T12:00:00Z'), { timezone: 0 }), '2026-12-21T15:53:25Z', 1500, 'getSunset');
  const twilight = lib.getTwilight(51.5074, -0.1278, new Date('2026-12-21T12:00:00Z'), { timezone: 0 });
  assert.deepStrictEqual(twilight, times.twilight);
  assert.ok(twilight.astronomicalDawn < twilight.civilDawn && twilight.civilDusk < twilight.astronomicalDusk);

  // polar night and invalid input
  assert.strictEqual(lib.getSunrise(78.22, 15.63, new Date('2026-12-21T12:00:00Z'), { timezone: 0 }), null);
  assert.strictEqual(lib.getSolarPosition(NaN, 0), null);
  assert.strictEqual(lib.getSunrise(51.5, 0, new Date('invalid')), null);
  assert.strictEqual(lib.getSunrise(51.5, 0, new Date(), { timezoneId: 'Not/AZone' }), null);
}

function checkTemporal(lib, main) {
  for (const name of ['getSunrise', 'getSunset', 'getSolarNoon', 'getSolarPosition', 'getTwilight', 'getSunTimes']) {
    assert.strictEqual(typeof lib[name], 'function', name);
  }
  const date = new Date('2026-05-03T12:00:00Z');
  const original = globalThis.Temporal;
  try {
    globalThis.Temporal = undefined;
    assert.throws(() => lib.getSunrise(40, -70, date), /Temporal is not available/);
    assert.deepStrictEqual(lib.getSolarPosition(40, -70, date), main.getSolarPosition(40, -70, date));

    globalThis.Temporal = { Instant: { fromEpochMilliseconds: (ms) => ({ epochMilliseconds: ms }) } };
    const times = lib.getSunTimes(40, -70, date, { timezone: -4 });
    const expected = main.getSunTimes(40, -70, date, { timezone: -4 });
    assert.strictEqual(times.sunrise.epochMilliseconds, expected.sunrise.getTime());
    assert.strictEqual(times.twilight.goldenHour.evening.end.epochMilliseconds, expected.sunset.getTime());
    assert.strictEqual(lib.getSunset(40, -70, date, { timezone: -4 }).epochMilliseconds, expected.sunset.getTime());
    // a plain date in a fractional timezone stays on its day
    const plain = { year: 2026, month: 5, day: 3, hour: 0, minute: 15, second: 0, millisecond: 0, toZonedDateTime() { throw new Error('unused'); } };
    const noon = lib.getSolarNoon(0, -82.5, plain, { timezone: -5.5 });
    assert.strictEqual(new Date(noon.epochMilliseconds - 5.5 * 3600000).getUTCDate(), 3);
  } finally {
    globalThis.Temporal = original;
  }
}

module.exports = { checkMain, checkTemporal };
