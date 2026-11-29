/// <reference lib="webworker" />
/**
 * Builds the terrain grid off the main thread: ~250k height samples would otherwise
 * freeze the page for most of a second. The elevation grids come with the request (a
 * worker has its own copy of every module); the arrays go back transferred, not copied.
 */
import type { Dem } from '../world/dem';
import { setDem, terrainHeight } from '../world/terrain';
import { buildTerrainArrays, type GridSpec } from './terrainGrid';

self.onmessage = (e: MessageEvent<{ spec: GridSpec; dem: Dem | null }>) => {
  if (e.data.dem) setDem(e.data.dem);
  const t = buildTerrainArrays(e.data.spec, terrainHeight);
  (self as DedicatedWorkerGlobalScope).postMessage(t, [t.positions.buffer, t.normals.buffer, t.index.buffer]);
};
