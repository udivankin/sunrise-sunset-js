// Type-checked only (npm run test:types), never run.
// No Temporal types in this program: the structural fallbacks apply.
import { getSunrise, getSunTimes, type TemporalInstantLike } from '../../../dist/temporal.js';
import { getTwilight, type TwilightTimes } from '../../../dist/index.js';

const sunrise: TemporalInstantLike | null = getSunrise(51.5, -0.13, new Date());
const ms: number | undefined = sunrise?.epochMilliseconds;

// golden and blue hour are always objects; only their ends can be null
const twilight: TwilightTimes | null = getTwilight(51.5, -0.13);
const start: Date | null | undefined = twilight?.goldenHour.morning.start;
const noon: TemporalInstantLike | null = getSunTimes(0, 0).solarNoon;

// @ts-expect-error: Temporal does not exist in this program
type Missing = Temporal.Instant;

export { ms, start, noon };
export type { Missing };
