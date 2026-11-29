/**
 * Tests run in Node: load Boston's elevation grids from disk once, as the page does over
 * the network, so the simulation is tested on the terrain it flies over. Tests of other
 * regions switch with useRegion() (see test-dem.ts).
 */
import { useRegion } from './test-dem';

await useRegion('BOS');
