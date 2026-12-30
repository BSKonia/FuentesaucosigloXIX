/** Saca las medidas de las casas del tramo para herramientas/tramo/casas.py: node herramientas/tramo/planos.ts salida.json */
import { writeFileSync } from 'node:fs';
import { planos, TAPIAS_FINAS, villa } from '../../mundo/villa.ts';
import { mapa } from '../../pruebas/comun.ts';
villa(mapa, new Proxy({}, { get: () => ({ value: null }) }) as never); writeFileSync(process.argv[2], JSON.stringify([...planos, ...TAPIAS_FINAS.map((i) => ({ ic: 1000 + i, p: mapa.villa.tapias[i], z: mapa.villa.tapias[i].map((q) => mapa.altura(q[0], q[1])) }))]));
