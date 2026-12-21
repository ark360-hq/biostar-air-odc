import type { PermissionState, PluginListenerHandle } from '@capacitor/core';
/**
 * Error codes carried on every rejected promise as `error.code`.
 */
export type BioStarAirErrorCode = 'NOT_INITIALISED' | 'INVALID_ARGUMENT' | 'ACTIVATE_FAILED' | 'TOKEN_CONSUMED' | 'TIMEOUT' | 'PERMISSION_DENIED' | 'BLUETOOTH_OFF' | 'SDK_ERROR' | 'UNSUPPORTED';
/**
 * The SDK's AuthError names. The order (and the numeric `errorPosition`) is the same in the
 * Android 1.0.24 and iOS 1.0.22 SDKs: UNKNOWN is 0, INVALID_CARD is 1, and so on.
 */
export type AuthErrorName = 'UNKNOWN' | 'INVALID_CARD' | 'REJECTED_BY_DEVICE' | 'TIMEOUT' | 'ACCESS_LEVEL_ERROR' | 'INVALID_PERIOD' | 'NO_INPUT_DEVICE_TNA' | 'NO_INPUT_MOBILE_TNA';
/** What stops the phone scanning for readers, if anything. */
export type ScanBlocker = 'none' | 'bluetoothOff' | 'bluetoothPermission' | 'locationPermission' | 'backgroundLocation' | 'batteryOptimisation';
export interface InitializeOptions {
    /** BioStar Air API host for the site, for example `https://sp-api.airfob.com`. `https://` is added when missing. */
    apiHost: string;
    /** The site's BioStar Air mobile SDK API key. Never logged. */
    apiKey: string;
    /** API version path segment. Default `v1`. */
    apiVersion?: string;
    /** Shown in the Android foreground-service notification and sent to BioStar Air. */
    appName: string;
    appVersion: string;
    /** Android only. Text of the foreground-service notification. Default "Access control active". */
    foregroundMessage?: string;
    /**
     * Android only. When true (the default) the plugin lets the SDK raise the
     * operating system prompt itself when it reports a missing Bluetooth, location, background location
     * or battery optimisation setting. Set false to handle prompts yourself through `sdkError`.
     */
    handleSdkPrompts?: boolean;
}
export interface InitializeResult {
    initialised: boolean;
}
export interface ActivateKeyOptions {
    /** The single-use mobile credential activation token issued by BioStar Air for this user. Never logged. */
    activateToken: string;
    /** How long to wait for the SDK's answer. Default 30000. */
    timeoutMs?: number;
}
export interface ActivateKeyResult {
    /** The SDK accepted the token and the key is on this phone. */
    status: 'ready';
}
export interface StartScanOptions {
    /** Keep scanning while the app is in the background. Default false. */
    background?: boolean;
    /** Open doors without a tap when the phone comes in range. Default false. */
    handsFree?: boolean;
    /** SDK reader sensitivity, 1 to 5, passed straight to the SDK. Default 3. */
    sensitivity?: number;
    /** Android only. Default true. */
    bluetooth?: boolean;
    /** Android only. Default true. */
    nfc?: boolean;
}
export interface OpenNearestOptions {
    /** The BioStar Air site ID the door belongs to. */
    siteId: number;
    /** How long to wait for the reader's answer. Default 15000. */
    timeoutMs?: number;
}
export interface AuthResult {
    outcome: 'accepted' | 'failed';
    /** Present when outcome is failed. */
    errorName?: AuthErrorName;
    /** The SDK's own numeric error code, present when outcome is failed. */
    errorCode?: number;
    /** The AuthError position (0 to 7), present when outcome is failed. */
    errorPosition?: number;
}
export interface NearbyReader {
    /** Reader serial number. Falls back to its Bluetooth address (Android) or peripheral UUID (iOS) when blank. */
    serial: string;
    /** Signal strength in dBm, a negative number; closer to zero is stronger. 0 means no reading. */
    rssi: number;
    /** When the reader was last sighted, in milliseconds since the epoch. */
    lastSeen: number;
}
export interface NearbyReadersResult {
    /** Readers sighted in the last 6 seconds. */
    count: number;
    /** Strongest signal among them, in dBm. 0 when none. */
    strongestRssi: number;
    /** Serial of the reader with the strongest signal. Empty when none. */
    nearestSerial: string;
    /** Strongest first. */
    readers: NearbyReader[];
}
export interface ScanAccessResult {
    blocker: ScanBlocker;
}
export interface RequestScanAccessOptions {
    blocker: ScanBlocker;
}
export interface SyncResult {
    /** false on Android: SDK 1.0.24 has no sync call and syncs by itself about once an hour. */
    supported: boolean;
}
export interface KeyStatusResult {
    /** True when the SDK holds at least one activated user (key) on this phone. */
    hasKey: boolean;
    /** Users the SDK holds locally, from its getUsers(). */
    userCount: number;
}
export interface AvailabilityResult {
    available: boolean;
}
export interface PermissionStatus {
    /** Android 12+: nearby devices (BLUETOOTH_SCAN and BLUETOOTH_CONNECT). iOS: Bluetooth. Granted on Android 11 and earlier. */
    bluetooth: PermissionState;
    /** Location while in use. Needed for Bluetooth scanning on Android 11 and earlier, and on iOS for beacon ranging. */
    location: PermissionState;
    /** Location all the time. Needed for background and hands-free scanning. */
    backgroundLocation: PermissionState;
    /** Android 13+: the foreground-service notification. Granted elsewhere. */
    notifications: PermissionState;
}
export type BioStarAirPermissionType = keyof PermissionStatus;
export interface BioStarAirPermissions {
    permissions: BioStarAirPermissionType[];
}
export interface UserStatusChangedEvent {
    /** The SDK's UserStatus name, for example USER_ACTIVATED, ACCESS_LEVEL_UPDATED, USER_REVOKED. */
    status: string;
}
export interface ReaderNearbyEvent {
    serial: string;
    rssi: number;
}
export interface SdkErrorEvent {
    /** The SDK's SpaceSDKError name, for example LOGIN_ERROR or BLUETOOTH_PERMISSION_REQUIRED. */
    code: string;
    message: string;
}
export interface BioStarAirPlugin {
    /** True on Android and iOS builds that include the plugin; false on the web and in previews. */
    isAvailable(): Promise<AvailabilityResult>;
    /** Initialise the SDK for a site. Call once per app start, after sign-in, before anything else. */
    initialize(options: InitializeOptions): Promise<InitializeResult>;
    /** Add the user's key to this phone. Resolves on the SDK's own answer. */
    activateKey(options: ActivateKeyOptions): Promise<ActivateKeyResult>;
    /** Start scanning for readers. Call again with new options to change them. */
    startScan(options?: StartScanOptions): Promise<void>;
    stopScan(): Promise<void>;
    /** Ask the nearest reader of a site to open, and wait for its answer. */
    openNearest(options: OpenNearestOptions): Promise<AuthResult>;
    /** Readers sighted in the last 6 seconds. */
    getNearbyReaders(): Promise<NearbyReadersResult>;
    /** What stops scanning, checked in order: Bluetooth off, Bluetooth permission, location permission. */
    checkScanAccess(): Promise<ScanAccessResult>;
    /** Raise the operating system's own prompt for a blocker. Resolves once the prompt is shown or answered. */
    requestScanAccess(options: RequestScanAccessOptions): Promise<void>;
    /** Ask the SDK to sync the user's access with BioStar Air now (iOS only). */
    sync(): Promise<SyncResult>;
    /** Whether the SDK already holds a key on this phone. Neither SDK can remove its local user. */
    getKeyStatus(): Promise<KeyStatusResult>;
    checkPermissions(): Promise<PermissionStatus>;
    requestPermissions(permissions?: BioStarAirPermissions): Promise<PermissionStatus>;
    /** Every answer from a reader, including hands-free opens the app did not ask for. */
    addListener(eventName: 'authResult', listenerFunc: (event: AuthResult) => void): Promise<PluginListenerHandle>;
    addListener(eventName: 'userStatusChanged', listenerFunc: (event: UserStatusChangedEvent) => void): Promise<PluginListenerHandle>;
    /** A reader sighting, at most once a second per reader. */
    addListener(eventName: 'readerNearby', listenerFunc: (event: ReaderNearbyEvent) => void): Promise<PluginListenerHandle>;
    addListener(eventName: 'sdkError', listenerFunc: (event: SdkErrorEvent) => void): Promise<PluginListenerHandle>;
    removeAllListeners(): Promise<void>;
}
