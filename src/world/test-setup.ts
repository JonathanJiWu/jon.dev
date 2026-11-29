/**
 * Tests run in Node: load Boston's elevation grids from disk once, as the page does over
 * the network, so the simulation is tested on the terrain it flies over.
 */
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { parseDem } from './dem';
import { setDem } from './terrain';

const file = readFileSync(new URL('../../public/data/bos.dem', import.meta.url));
const buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
setDem(await parseDem(buffer, (bytes) => new Uint8Array(inflateSync(bytes))));
