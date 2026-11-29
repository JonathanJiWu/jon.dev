/**
 * Real ground elevation, from compact grids built from the open Terrain Tiles dataset
 * (Mapzen / AWS Open Data: SRTM, NED, ETOPO1 and others). Each grid covers a rectangle
 * of the local plane (x east, z south, metres) at one cell size, with heights packed
 * into bytes: h = offset + step × byte, or h = offset + step × byte² for mountainous
 * regions ('sq': fine steps low down where the ground is flat, coarse ones on the peaks).
 * Water is flat, 8 m below its level, and land is smoothed, so the shoreline and the
 * contours read cleanly on a tactical map.
 *
 * The file holds several grids, finest first; sampling uses the finest one that covers
 * a point and blends into the next one near its edge, so there is no seam.
 */

export interface DemGrid {
  x0: number;
  z0: number;
  cell: number;
  nx: number;
  nz: number;
  step: number;
  offset: number;
  /** How bytes map to heights: linear (default) or square. */
  curve?: 'sq';
  data: Uint8Array;
}

export interface Dem {
  grids: DemGrid[];
}

/** Inflate zlib-wrapped bytes: DecompressionStream in browsers and workers, zlib in Node. */
export type Inflate = (bytes: Uint8Array) => Promise<Uint8Array> | Uint8Array;

export async function browserInflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Read a .dem container: 'DEM1', a count, then per grid a JSON header and a zlib payload. */
export async function parseDem(buffer: ArrayBuffer, inflate: Inflate): Promise<Dem> {
  const view = new DataView(buffer);
  const magic = String.fromCharCode(...new Uint8Array(buffer, 0, 4));
  if (magic !== 'DEM1') throw new Error('Not a DEM1 file');
  const count = view.getUint32(4, true);
  let at = 8;
  const grids: DemGrid[] = [];
  for (let i = 0; i < count; i++) {
    const hl = view.getUint32(at, true);
    const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, at + 4, hl))) as Omit<DemGrid, 'data'>;
    at += 4 + hl;
    const pl = view.getUint32(at, true);
    const data = await inflate(new Uint8Array(buffer, at + 4, pl));
    at += 4 + pl;
    if (data.length !== header.nx * header.nz) throw new Error('DEM grid size mismatch');
    grids.push({ ...header, data });
  }
  return { grids };
}

/** Bilinear height from one grid, or null outside it. */
export function sampleGrid(g: DemGrid, x: number, z: number): number | null {
  const fx = (x - g.x0) / g.cell;
  const fz = (z - g.z0) / g.cell;
  if (fx < 0 || fz < 0 || fx > g.nx - 1 || fz > g.nz - 1) return null;
  const i = Math.min(Math.floor(fx), g.nx - 2);
  const j = Math.min(Math.floor(fz), g.nz - 2);
  const u = fx - i;
  const v = fz - j;
  const d = g.data;
  const k = j * g.nx + i;
  let b00 = d[k]!;
  let b10 = d[k + 1]!;
  let b01 = d[k + g.nx]!;
  let b11 = d[k + g.nx + 1]!;
  if (g.curve === 'sq') {
    b00 *= b00;
    b10 *= b10;
    b01 *= b01;
    b11 *= b11;
  }
  const b = b00 * (1 - u) * (1 - v) + b10 * u * (1 - v) + b01 * (1 - u) * v + b11 * u * v;
  return g.offset + g.step * b;
}

/** How far inside a grid a point is, in metres from its nearest edge (negative outside). */
function inset(g: DemGrid, x: number, z: number): number {
  const x1 = g.x0 + (g.nx - 1) * g.cell;
  const z1 = g.z0 + (g.nz - 1) * g.cell;
  return Math.min(x - g.x0, x1 - x, z - g.z0, z1 - z);
}

const BLEND = 4000;

/** Ground height from the finest covering grid, blended into the coarser one near its edge; `outside` beyond them all. */
export function demHeight(dem: Dem, x: number, z: number, outside = -8): number {
  const gs = dem.grids;
  for (let i = 0; i < gs.length; i++) {
    const g = gs[i]!;
    const h = sampleGrid(g, x, z);
    if (h === null) continue;
    const e = inset(g, x, z);
    if (e >= BLEND || i === gs.length - 1) return h;
    for (let k = i + 1; k < gs.length; k++) {
      const c = sampleGrid(gs[k]!, x, z);
      if (c !== null) {
        const w = e / BLEND;
        return h * w + c * (1 - w);
      }
    }
    return h;
  }
  return outside;
}
