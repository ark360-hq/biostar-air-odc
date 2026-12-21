import type { AuthErrorName } from './definitions';

/** AuthError names by position, identical in the Android 1.0.24 and iOS 1.0.22 SDKs. */
export const AUTH_ERROR_NAMES: readonly AuthErrorName[] = [
  'UNKNOWN',
  'INVALID_CARD',
  'REJECTED_BY_DEVICE',
  'TIMEOUT',
  'ACCESS_LEVEL_ERROR',
  'INVALID_PERIOD',
  'NO_INPUT_DEVICE_TNA',
  'NO_INPUT_MOBILE_TNA',
];

/** The AuthError name for an SDK position; UNKNOWN when out of range. */
export function authErrorName(position: number): AuthErrorName {
  return AUTH_ERROR_NAMES[position] ?? 'UNKNOWN';
}
