import { readFileSync } from 'node:fs';
import { Mapa, type DatosRelieve, type DatosVilla } from '../sim/mapa.ts';
const lee = (f: string): Buffer => readFileSync(new URL(`../publico/mapa/${f}`, import.meta.url));
const i16 = (f: string): Int16Array => { const b = lee(f); return new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
export const mapa = new Mapa(JSON.parse(lee('relieve.json').toString()) as DatosRelieve, i16('zona4.bin'), i16('fino1.bin'), i16('lejos200.bin'), JSON.parse(lee('villa.json').toString()) as DatosVilla);
export const idx = (id: string): number => mapa.villa.calles.findIndex((c) => c.id === id);

import { gunzipSync } from 'node:zlib';
import { Campo, type DatosCampo, type Momento } from '../sim/campo.ts';
const crudo = gunzipSync(lee('campo.gzb')), tabla = JSON.parse(lee('campo.json').toString()) as DatosCampo;
export const campo = (m: Momento): Campo => new Campo(tabla, new Uint8Array(crudo).buffer, m);
export const nuevoMapa = (): Mapa => new Mapa(mapa.rel, i16('zona4.bin'), i16('fino1.bin'), i16('lejos200.bin'), mapa.villa);
