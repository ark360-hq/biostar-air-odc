import { registerPlugin } from '@capacitor/core';
const BioStarAir = registerPlugin('BioStarAir', {
    web: () => import('./web').then((m) => new m.BioStarAirWeb()),
});
export * from './definitions';
export * from './status';
export { BioStarAir };
//# sourceMappingURL=index.js.map