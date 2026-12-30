// Pela internet de verdade: João hospeda no próprio app, Ana entra pelo navegador e Beto pelo app dele.
// Uso: node test/e2e-link.mjs [caminho do Roda.exe]
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron, chromium } from 'playwright-core';
import { foto, passo, raiz } from './apoio.mjs';

const exe = process.argv[2];
const abrir = async (porta) => {
  const env = { ...process.env, RODA_PERFIL: mkdtempSync(join(tmpdir(), 'roda-link-')), RODA_PORTA: String(porta) };
  delete env.ELECTRON_RUN_AS_NODE; delete env.RODA_SERVIDOR;
  const a = await _electron.launch({
    executablePath: exe ?? join(raiz, 'desktop/node_modules/electron/dist/electron.exe'),
    args: ['--use-fake-device-for-media-stream', '--mute-audio', ...(exe ? [] : [join(raiz, 'desktop')])], env,
  });
  const p = await a.firstWindow();
  p.setDefaultTimeout(15_000);
  p.on('console', (m) => m.type() === 'error' && console.log('[app]', m.text().slice(0, 200)));
  return { a, p };
};
const imagens = (p, n) => p.waitForFunction((k) => [...document.querySelectorAll('.bloco video')].filter((v) => v.videoWidth > 0 && v.currentTime > 0.3).length === k, n);
const args = ['--mute-audio', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'];
const [joao, beto, nav] = await Promise.all([abrir(47210), abrir(47240), chromium.launch({ channel: 'chrome', args }).catch(() => chromium.launch({ channel: 'msedge', args }))]);
try {
  for (const [x, nome] of [[joao, 'João'], [beto, 'Beto']]) { await x.p.fill('#nome', nome); await x.p.click('text=Continuar'); }
  await joao.p.click('text=Começar uma chamada');
  await joao.p.click('button:has-text("Entrar na chamada")');
  await joao.p.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.copiado = t; }; });
  const t0 = Date.now();
  await joao.p.waitForSelector('[aria-label="Copiar link"][title="Copiar link"]', { timeout: 20 * 60_000 });
  await joao.p.click('[aria-label="Copiar link"]');
  const link = await joao.p.evaluate(() => window.copiado);
  assert.match(link, /^https:\/\/[a-z0-9-]+\.trycloudflare\.com\/s\/[a-z-]+$/);
  passo(`link próprio criado em ${Math.round((Date.now() - t0) / 1000)} s`);

  const ana = await (await nav.newContext()).newPage();
  ana.setDefaultTimeout(15_000);
  let abriu = false;
  for (let i = 0; i < 8 && !abriu; i++) { abriu = await ana.goto(link, { timeout: 8000 }).then((r) => r.ok(), () => false); if (!abriu) await ana.waitForTimeout(2000); }
  assert(abriu, 'o link não abriu');
  await ana.fill('#nome', 'Ana'); await ana.click('text=Continuar');
  await ana.click('button:has-text("Pedir para entrar")');
  await joao.p.click('.faixa:has-text("Ana") button:has-text("Aceitar")');
  await imagens(ana, 2);
  passo('Ana entrou pelo navegador, pela internet');

  await beto.p.fill('#link', link);
  await beto.p.click('.pilula button:has-text("Entrar")');
  await beto.p.click('button:has-text("Pedir para entrar")');
  await joao.p.click('.faixa:has-text("Beto") button:has-text("Aceitar")');
  await Promise.all([imagens(beto.p, 3), imagens(joao.p, 3), imagens(ana, 3)]);
  passo('Beto entrou colando o link no app dele');
  await foto(joao.p, 'l1-joao');

  assert.equal(await ana.evaluate(async () => (await fetch('/api/salas', { method: 'POST', headers: { authorization: `Bearer ${localStorage['roda.segredo']}`, 'x-nome': 'Ana' } })).status), 403);
  const outra = await (await nav.newContext()).newPage();
  await outra.goto(new URL('/', link).href); await outra.fill('#nome', 'Zé'); await outra.click('text=Continuar');
  await outra.waitForSelector('text=abra o link que você recebeu');
  assert.equal(await outra.locator('text=Começar uma chamada').count(), 0);
  passo('quem chega pelo link não cria nada no computador do João');

  await joao.p.click('[aria-label="Pessoas"]');
  joao.p.once('dialog', (d) => d.accept());
  await joao.p.click('[aria-label="Remover Beto"]');
  await beto.p.waitForSelector('.aviso:has-text("removido")');
  await imagens(joao.p, 2);
  passo('João removeu Beto');

  await joao.a.close();
  await ana.waitForTimeout(2500);
  const r = await fetch(link).catch(() => null);
  assert(!r?.ok, 'o link continua vivo');
  passo('com a Roda fechada, o link morre');
} catch (e) {
  console.log('FALHOU', e.message);
  await foto(joao.p, 'falha-link').catch(() => {});
  process.exitCode = 1;
}
await Promise.allSettled([joao.a.close(), beto.a.close(), nav.close()]);
process.exit();
