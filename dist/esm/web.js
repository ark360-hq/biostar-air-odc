import { WebPlugin } from '@capacitor/core';
/**
 * Browsers have no access to the SDK. Every call except isAvailable rejects with UNIMPLEMENTED,
 * so a browser preview or a PWA build fails loudly rather than pretending a door opened.
 */
export class BioStarAirWeb extends WebPlugin {
    async isAvailable() {
        return { available: false };
    }
    async initialize() {
        throw this.unimplemented('BioStar Air needs an Android or iOS build.');
    }
    async activateKey() {
        throw this.unimplemented('BioStar Air needs an Android or iOS build.');
    }
    async startScan() {
        throw this.unimplemented('BioStar Air needs an Android or iOS build.');
    }
    async stopScan() {
        throw this.unimplemented('BioStar Air needs an Android or iOS build.');
    }
    async openNearest() {
        throw this.unimplemented('BioStar Air needs an Android or iOS build.');
    }
    async getNearbyReaders() {
        throw this.unimplemented('BioStar Air needs an Android or iOS build.');
    }
    async checkScanAccess() {
        throw this.unimplemented('BioStar Air needs an Android or iOS build.');
    }
    async requestScanAccess() {
        throw this.unimplemented('BioStar Air needs an Android or iOS build.');
    }
    async sync() {
        throw this.unimplemented('BioStar Air needs an Android or iOS build.');
    }
    async getKeyStatus() {
        throw this.unimplemented('BioStar Air needs an Android or iOS build.');
    }
    async checkPermissions() {
        throw this.unimplemented('BioStar Air needs an Android or iOS build.');
    }
    async requestPermissions() {
        throw this.unimplemented('BioStar Air needs an Android or iOS build.');
    }
}
//# sourceMappingURL=web.js.map