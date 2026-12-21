var capacitorBioStarAir = (function (exports, core) {
    'use strict';

    /** AuthError names by position, identical in the Android 1.0.24 and iOS 1.0.22 SDKs. */
    const AUTH_ERROR_NAMES = [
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
    function authErrorName(position) {
        var _a;
        return (_a = AUTH_ERROR_NAMES[position]) !== null && _a !== void 0 ? _a : 'UNKNOWN';
    }

    const BioStarAir = core.registerPlugin('BioStarAir', {
        web: () => Promise.resolve().then(function () { return web; }).then((m) => new m.BioStarAirWeb()),
    });

    /**
     * Browsers have no access to the SDK. Every call except isAvailable rejects with UNIMPLEMENTED,
     * so a browser preview or a PWA build fails loudly rather than pretending a door opened.
     */
    class BioStarAirWeb extends core.WebPlugin {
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

    var web = /*#__PURE__*/Object.freeze({
        __proto__: null,
        BioStarAirWeb: BioStarAirWeb
    });

    exports.AUTH_ERROR_NAMES = AUTH_ERROR_NAMES;
    exports.BioStarAir = BioStarAir;
    exports.authErrorName = authErrorName;

    return exports;

})({}, capacitorExports);
//# sourceMappingURL=plugin.js.map
