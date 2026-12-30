import type { Momento } from '../sim/campo.ts';
/** Cómo se ve cada cubierta en cada momento. Colores sencillos y provisionales. Orden: los códigos de sim/campo.ts. */
export interface Aspecto { suelo: number; mata: number; punta: number; alto: number; denso: number; arbusto?: number; surco?: number }
const f = (suelo: number, mata = 0, punta = mata, alto = 0, denso = 0, surco = 0, arbusto = 0): Aspecto => ({ suelo, mata, punta, alto, denso, surco, arbusto });
const comun = { solar: f(0x8d857a), vereda: f(0xa89778, 0x8f9560, 0xa3a56c, .14, .12), era: f(0xb3a67f, 0x9aa060, 0xb5b070, .1, .4), agua: f(0x4e6a44, 0x4f7a3c, 0x6d9a4c, .75, .9), camino: f(0x9c907c) };
const orden = (o: Record<string, Aspecto>): Aspecto[] => ['solar', 'trigo', 'cebada', 'garbanzo', 'vina', 'barbecho', 'linde', 'vereda', 'prado', 'huerta', 'era', 'agua', 'rastrojo', 'gavillas', 'pisado', 'camino'].map((k) => o[k] ?? o.trigo);
//                       suelo     mata      punta    alto densidad surco arbusto
export const ASPECTO: Record<Momento, Aspecto[]> = {
  '1808-mayo': orden({ ...comun,
    trigo: f(0x646d41, 0x566e38, 0x8c9d58, .62, 1), cebada: f(0x7a824f, 0x6b8145, 0xaab274, .72, 1), garbanzo: f(0x8f7655, 0x6f8c4c, 0x8ba462, .1, .12, .55, .16), vina: f(0x96795a, 0x8a9a55, 0x8a9a55, .12, .1, .45, .5),
    barbecho: f(0x86694c, 0x7f8a4e, 0x9aa05a, .16, .1, 1), linde: f(0x727548, 0x667c40, 0x9aa662, .42, 1), prado: f(0x66753f, 0x5f7a3c, 0x8ca055, .3, 1), huerta: f(0x74744a, 0x597f42, 0x7f9f58, .12, .2, .7, .2), rastrojo: f(0xb79d66), gavillas: f(0xb79d66), pisado: f(0xa58f5e) }),
  '1812-junio': orden({ ...comun,
    trigo: f(0xb99a45, 0xa8923f, 0xd9b758, 1.12, 1), cebada: f(0xd0b970, 0xc4ab62, 0xe9d594, .84, 1), garbanzo: f(0x7f8248, 0x5f8f42, 0x86ad55, .16, .12, .5, .36), vina: f(0xa08765, 0x9a9a5c, 0x9a9a5c, .15, .1, .4, .95),
    barbecho: f(0x9c8261, 0xa39a5e, 0xb9ab6c, .22, .14, .9), linde: f(0x8f9550, 0x7e934a, 0xbcb068, .52, 1), prado: f(0x688a42, 0x64903f, 0x9cb257, .4, 1), huerta: f(0x5f7a3d, 0x4b8a39, 0x70a549, .12, .2, .6, .34),
    rastrojo: f(0xcdb277, 0xd0b468, 0xdfc683, .17, 1, .5), gavillas: f(0xcdb277, 0xd0b468, 0xdfc683, .17, 1, .5), pisado: f(0xb79d5f, 0xbf9f50, 0xd3b768, .2, 1) }),
  '1812-julio': orden({ ...comun,
    trigo: f(0xd0a650, 0xc09a48, 0xe8c36a, 1.08, .95), cebada: f(0xd8bd78, 0xc9ad66, 0xe9d28f, .8, .9), garbanzo: f(0xa28f55, 0xa39a50, 0xb9a75a, .12, .1, .5, .34), vina: f(0xa98e69, 0xa79a62, 0xa79a62, .12, .08, .4, 1.05),
    barbecho: f(0xa88d69, 0xb3a064, 0xc4b076, .2, .1, .85), linde: f(0xb09f5f, 0xa89c58, 0xcdb873, .46, .9), prado: f(0x8c9450, 0x83954a, 0xb3b066, .28, 1), huerta: f(0x6a7a40, 0x55893a, 0x7aa54b, .12, .2, .6, .4),
    rastrojo: f(0xd0b47c, 0xd3b568, 0xe0c686, .16, 1, .5), gavillas: f(0xd0b47c, 0xd3b568, 0xe0c686, .16, 1, .5), pisado: f(0xb99a5e, 0xbd9a4e, 0xceaf63, .24, 1) }),
};
/** Cuánta amapola hay en las lindes. */
export const AMAPOLA: Record<Momento, number> = { '1808-mayo': .16, '1812-junio': .1, '1812-julio': .012 };
