// Type-checked only (npm run test:types), never run.
import {
  getSunrise,
  getSunTimes,
  getSolarPosition,
  type SpaOptions,
  type SolarPosition,
} from '../../../dist/temporal.js';

const options: SpaOptions = { timezoneId: 'Europe/Oslo' };

// With global Temporal types, results are the real Temporal.Instant
const sunrise: Temporal.Instant | null = getSunrise(69.65, 18.96, Temporal.PlainDate.from('2026-03-20'), options);
sunrise?.round({ smallestUnit: 'second' });

getSunrise(0, 0, Temporal.ZonedDateTime.from('2026-03-20T12:00[Europe/Oslo]'));
getSunrise(0, 0, Temporal.PlainDateTime.from('2026-03-20T12:00'));
getSunrise(0, 0, Temporal.Instant.fromEpochMilliseconds(0));
getSunrise(0, 0, new Date());

const evening: Temporal.Instant | null = getSunTimes(0, 0).twilight!.goldenHour.evening.start;
const position: SolarPosition | null = getSolarPosition(0, 0, Temporal.PlainDate.from('2026-03-20'));

// @ts-expect-error: a string is not a date input
getSunrise(0, 0, '2026-03-20');

export { evening, position };
