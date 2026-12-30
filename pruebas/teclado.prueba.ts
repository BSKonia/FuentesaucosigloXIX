/** Juega de verdad, con teclas, en un navegador. Necesita `npm run build`. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, type Page } from 'playwright';
import { preview } from 'vite';
test('teclado: andar, girar, parar, bajar, caminar, empujar y volver a subir', { timeout: 80000 }, async () => {
  const s = await preview({ preview: { port: 4199, host: '127.0.0.1' }, logLevel: 'error' });
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const p = await b.newPage({ viewport: { width: 480, height: 300 } }), fallos: string[] = []; p.on('pageerror', (e) => fallos.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') fallos.push(m.text()); });
    await p.goto(`${s.resolvedUrls!.local[0]}?calidad=ligera`); await p.waitForFunction('window.juego');
    // Sin gráfica va a un cuadro por segundo: aquí se prueban las teclas, no la imagen (esa se mira con herramientas/medir.ts fotos)
    await p.evaluate(`(()=>{const j=juego;j.R.shadowMap.enabled=false;j.R.setPixelRatio(.4);for(const o of j.escena.children)if(!o.isLight)o.visible=false;})()`);
    await p.click('#entrar', { timeout: 15000 }); await p.waitForTimeout(300);
    const e = (x: string): Promise<any> => p.evaluate(`(()=>{const j=juego,c=j.carro,a=j.arr;return ${x}})()`), hasta = (pg: Page, x: string): Promise<unknown> => pg.waitForFunction(`(()=>{const j=juego,c=j.carro,a=j.arr;return ${x}})()`, null, { timeout: 15000 });
    await p.keyboard.press('KeyW'); await hasta(p, 'c.v>1');
    const vol = await p.evaluate(`(async()=>{const s=juego.son(),n=s.ac.createAnalyser();n.fftSize=32768;s.sal.connect(n);await new Promise(r=>setTimeout(r,1500));const d=new Float32Array(32768);n.getFloatTimeDomainData(d);return Math.sqrt(d.reduce((a,b)=>a+b*b,0)/d.length)})()`) as number;
    console.log('   sonido en marcha, nivel eficaz:', vol.toFixed(4)); assert.ok(vol > .003 && vol < .7);
    const a0 = await e('c.a'); await p.keyboard.down('KeyD'); await hasta(p, `c.a<(${a0})-.15`); await p.keyboard.up('KeyD');
    await p.keyboard.press('Space'); await hasta(p, 'c.v===0');
    // Rótulo de la calle: sale solo y se quita con N
    assert.match(await p.textContent('#calle') ?? '', /Camino Viejo de Salamanca/); assert.ok(await p.isVisible('#calle')); await p.keyboard.press('KeyN'); await p.waitForFunction("document.getElementById('calle').hidden"); await p.keyboard.press('KeyN'); await p.waitForFunction("!document.getElementById('calle').hidden");
    await p.keyboard.press('KeyE'); await hasta(p, '!a.enCarro'); const x0 = await e('[a.x,a.y]');
    await p.keyboard.down('KeyW'); await hasta(p, `Math.hypot(a.x-(${x0[0]}),a.y-(${x0[1]}))>1`); await p.keyboard.up('KeyW');
    await e('([a.x,a.y]=c.punto(-2,0),a.a=c.a,1)'); assert.ok(await e('a.juntoARueda(c)'), 'detrás del carro se puede empujar');
    await e('([a.x,a.y]=c.punto(1.2,1.4),1)'); await p.keyboard.press('KeyE'); await hasta(p, 'a.enCarro'); assert.deepEqual(fallos, []);
  } finally { await b.close(); await s.close(); }
});
