import { WebPlugin } from '@capacitor/core';

import type {
  ActivateKeyResult,
  AuthResult,
  AvailabilityResult,
  BioStarAirPlugin,
  InitializeResult,
  NearbyReadersResult,
  PermissionStatus,
  KeyStatusResult,
  ScanAccessResult,
  SyncResult,
} from './definitions';

/**
 * Browsers have no access to the SDK. Every call except isAvailable rejects with UNIMPLEMENTED,
 * so a browser preview or a PWA build fails loudly rather than pretending a door opened.
 */
export class BioStarAirWeb extends WebPlugin implements BioStarAirPlugin {
  async isAvailable(): Promise<AvailabilityResult> {
    return { available: false };
  }

  async initialize(): Promise<InitializeResult> {
    throw this.unimplemented('BioStar Air needs an Android or iOS build.');
  }

  async activateKey(): Promise<ActivateKeyResult> {
    throw this.unimplemented('BioStar Air needs an Android or iOS build.');
  }

  async startScan(): Promise<void> {
    throw this.unimplemented('BioStar Air needs an Android or iOS build.');
  }

  async stopScan(): Promise<void> {
    throw this.unimplemented('BioStar Air needs an Android or iOS build.');
  }

  async openNearest(): Promise<AuthResult> {
    throw this.unimplemented('BioStar Air needs an Android or iOS build.');
  }

  async getNearbyReaders(): Promise<NearbyReadersResult> {
    throw this.unimplemented('BioStar Air needs an Android or iOS build.');
  }

  async checkScanAccess(): Promise<ScanAccessResult> {
    throw this.unimplemented('BioStar Air needs an Android or iOS build.');
  }

  async requestScanAccess(): Promise<void> {
    throw this.unimplemented('BioStar Air needs an Android or iOS build.');
  }

  async sync(): Promise<SyncResult> {
    throw this.unimplemented('BioStar Air needs an Android or iOS build.');
  }

  async getKeyStatus(): Promise<KeyStatusResult> {
    throw this.unimplemented('BioStar Air needs an Android or iOS build.');
  }

  async checkPermissions(): Promise<PermissionStatus> {
    throw this.unimplemented('BioStar Air needs an Android or iOS build.');
  }

  async requestPermissions(): Promise<PermissionStatus> {
    throw this.unimplemented('BioStar Air needs an Android or iOS build.');
  }
}
