/// <reference lib="webworker" />
/**
 * Builds the terrain grid off the main thread: ~300k height samples would otherwise
 * freeze the page for most of a second. A worker has its own copy of every module, so the
 * request says which region and brings its elevation grids; the arrays go back
 * transferred, not copied.
 */
import { REGIONS } from '../world/regions';
import { setRegion, terrainHeight } from '../world/terrain';
import type { TerrainJob } from './terrainMesh';
import { buildTerrainArrays } from './terrainGrid';

self.onmessage = (e: MessageEvent<TerrainJob>) => {
  setRegion(REGIONS[e.data.region], e.data.dem);
  const t = buildTerrainArrays(e.data.spec, terrainHeight);
  (self as DedicatedWorkerGlobalScope).postMessage(t, [t.positions.buffer, t.normals.buffer, t.index.buffer]);
};
