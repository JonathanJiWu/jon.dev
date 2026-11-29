/**
 * For tests (Node): read a region's elevation file from public/data, as the page fetches
 * it, and make that region the active one.
 */
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { type Dem, parseDem } from './dem';
import { REGIONS, type RegionId } from './regions';
import { setRegion } from './terrain';

export async function readDem(file: string): Promise<Dem> {
  const bytes = readFileSync(new URL(`../../public/data/${file}`, import.meta.url));
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return parseDem(buffer, (b) => new Uint8Array(inflateSync(b)));
}

export async function useRegion(id: RegionId): Promise<void> {
  const def = REGIONS[id];
  setRegion(def, await readDem(def.dem));
}
