/**
 * Mathematical utility functions for Solar Position Algorithm
 */

import { PI } from '../constants';

/**
 * Convert degrees to radians
 */
export function deg2rad(degrees: number): number {
  return (PI / 180.0) * degrees;
}

/**
 * Convert radians to degrees
 */
export function rad2deg(radians: number): number {
  return (180.0 / PI) * radians;
}

/**
 * Limit degrees to 0-360 range
 */
export function limitDegrees(degrees: number): number {
  const limited = degrees / 360.0;
  return 360.0 * (limited - Math.floor(limited));
}

/**
 * Limit degrees to -180 to +180 range
 */
export function limitDegrees180pm(degrees: number): number {
  let limited = degrees / 360.0;
  // x - floor(x) is in [0, 1), so only the upper half needs moving down
  limited = 360.0 * (limited - Math.floor(limited));
  return limited > 180.0 ? limited - 360.0 : limited;
}

/**
 * Limit value to 0-1 range (fractional day)
 */
export function limitZero2one(value: number): number {
  return value - Math.floor(value);
}

/**
 * Calculate third-order polynomial: ((a*x + b)*x + c)*x + d
 */
export function thirdOrderPolynomial(
  a: number,
  b: number,
  c: number,
  d: number,
  x: number
): number {
  return ((a * x + b) * x + c) * x + d;
}

/**
 * Limit minutes to -20 to 20 range (for equation of time)
 */
export function limitMinutes(minutes: number): number {
  let limited = minutes;
  if (limited < -20.0) {
    limited += 1440.0;
  } else if (limited > 20.0) {
    limited -= 1440.0;
  }
  return limited;
}
