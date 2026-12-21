import { registerPlugin } from '@capacitor/core';

import type { BioStarAirPlugin } from './definitions';

const BioStarAir = registerPlugin<BioStarAirPlugin>('BioStarAir', {
  web: () => import('./web').then((m) => new m.BioStarAirWeb()),
});

export * from './definitions';
export * from './status';
export { BioStarAir };
