import type { AuthErrorName } from './definitions';
/** AuthError names by position, identical in the Android 1.0.24 and iOS 1.0.22 SDKs. */
export declare const AUTH_ERROR_NAMES: readonly AuthErrorName[];
/** The AuthError name for an SDK position; UNKNOWN when out of range. */
export declare function authErrorName(position: number): AuthErrorName;
