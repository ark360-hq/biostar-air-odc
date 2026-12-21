import { WebPlugin } from '@capacitor/core';
import type { ActivateKeyResult, AuthResult, AvailabilityResult, BioStarAirPlugin, InitializeResult, NearbyReadersResult, PermissionStatus, KeyStatusResult, ScanAccessResult, SyncResult } from './definitions';
/**
 * Browsers have no access to the SDK. Every call except isAvailable rejects with UNIMPLEMENTED,
 * so a browser preview or a PWA build fails loudly rather than pretending a door opened.
 */
export declare class BioStarAirWeb extends WebPlugin implements BioStarAirPlugin {
    isAvailable(): Promise<AvailabilityResult>;
    initialize(): Promise<InitializeResult>;
    activateKey(): Promise<ActivateKeyResult>;
    startScan(): Promise<void>;
    stopScan(): Promise<void>;
    openNearest(): Promise<AuthResult>;
    getNearbyReaders(): Promise<NearbyReadersResult>;
    checkScanAccess(): Promise<ScanAccessResult>;
    requestScanAccess(): Promise<void>;
    sync(): Promise<SyncResult>;
    getKeyStatus(): Promise<KeyStatusResult>;
    checkPermissions(): Promise<PermissionStatus>;
    requestPermissions(): Promise<PermissionStatus>;
}
