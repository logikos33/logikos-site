// Confere a página publicada em navegador com tamanho de celular. Uso: node conferir.mjs <arquivo do código> [url]
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, devices, webkit } from '@playwright/test';

const codigo = readFileSync(process.argv[2], 'utf8').trim();
const url = process.argv[3] ?? 'https://www.logikosvision.com.br/medicao';
const daVisita = /id="exportar"|localStorage\.setItem/; // marcas da página reservada

for (const c of ['', '/', '?x=1', '/pagina.html', '/index.html', '/worker.js', '/sw.js']) {
  const r = await fetch(url + c);
  const t = await r.text();
  assert.ok(!daVisita.test(t) && !r.headers.get('x-medicao'), `vazou em ${c}`);
  console.log(`sem código ${c || '(página)'}: ${r.status}, nada da página`);
}
const errado = await fetch(url, { method: 'POST', body: new URLSearchParams({ codigo: 'ERRADO' }), redirect: 'manual' });
assert.equal(errado.status, 401);
assert.ok(!errado.headers.get('set-cookie') && !daVisita.test(await errado.text()));
console.log('código errado: 401, sem cookie');

const num = (i) => `#form input[inputmode=decimal] >> nth=${i}`;

async function navegador(nome, motor, aparelho) {
  const perfil = mkdtempSync(join(tmpdir(), 'medicao-'));
  const abrir = (extra = {}) => motor.launchPersistentContext(perfil, { ...devices[aparelho], acceptDownloads: true, ...extra });
  try {
    let ctx = await abrir();
    let pg = await ctx.newPage();
    const fora = [];
    ctx.on('request', (r) => new URL(r.url()).origin !== new URL(url).origin && !/^(blob|data):/.test(r.url()) && fora.push(r.url()));
    await pg.goto(url);
    await pg.fill('[name=codigo]', codigo.toLowerCase());
    await pg.click('button[type=submit]');
    await pg.getByText('Pronta para abrir sem internet.').waitFor({ timeout: 20000 });
    await pg.click('#form .fila button >> nth=0');
    await pg.fill(num(0), '30');
    await pg.fill(num(1), '22,5');
    await pg.fill('#form input.txt >> nth=0', 'Teste de conferência');
    await pg.getByText('Guardado neste aparelho').waitFor();
    await ctx.close();

    // Sem rede de verdade: navegador novo, mesmo perfil, saída para uma porta morta, e sem o cookie do código.
    ctx = await abrir({ proxy: { server: 'http://127.0.0.1:9' } });
    await ctx.clearCookies();
    const sonda = await ctx.newPage();
    await assert.rejects(sonda.goto(new URL('/robots.txt', url).href), 'a rede deveria estar cortada');
    pg = await ctx.newPage();
    await pg.goto(url);
    for (let i = 0; i < 2; i++) {
      assert.equal(await pg.inputValue(num(0)), '30');
      assert.equal(await pg.inputValue(num(1)), '22,5');
      await pg.reload();
    }
    await pg.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: undefined })); // baixa em vez de abrir o menu do sistema
    const [baixa] = await Promise.all([pg.waitForEvent('download'), pg.click('#exportar')]);
    const j = Object.values(JSON.parse(readFileSync(await baixa.path(), 'utf8')).teares[0]);
    for (const v of [30, 22.5, 'Teste de conferência']) assert.ok(j.includes(v), `faltou ${v} no arquivo`);
    await ctx.close();

    // Rede de volta, cookie apagado: a tela do código não pode tomar o lugar da cópia.
    ctx = await abrir();
    pg = await ctx.newPage();
    for (let i = 0; i < 2; i++) {
      await pg.goto(url);
      await pg.waitForLoadState('networkidle');
      assert.equal(await pg.inputValue(num(0)), '30');
    }
    await ctx.close();
    assert.deepEqual(fora, []);
    console.log(`${nome}: entrou, preencheu, fechou, sem rede abriu e recarregou, exportou; nenhum pedido a outro site`);
  } finally {
    rmSync(perfil, { recursive: true, force: true });
  }
}
const r = await Promise.allSettled([
  navegador('Chrome (Pixel 7)', chromium, 'Pixel 7'),
  navegador('WebKit (iPhone 14)', webkit, 'iPhone 14'),
]);
for (const x of r) if (x.status === 'rejected') console.error(x.reason);
process.exitCode = r.some((x) => x.status === 'rejected') ? 1 : 0;
