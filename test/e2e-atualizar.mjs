// Instala uma "Roda Teste" velha, clica em Atualizar e confere se a nova entrou. Não mexe na Roda instalada.
// Uso: node test/e2e-atualizar.mjs <pasta da versão velha> <pasta da versão nova>
// As pastas vêm de montar.mjs com RODA_TESTE_ENDERECO=http://127.0.0.1:47555, RODA_TESTE_VERSAO e RODA_TESTE_SAIDA.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createReadStream, existsSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { _electron } from 'playwright-core';
import { foto, passo } from './apoio.mjs';

const [velha, nova] = process.argv.slice(2).map((p) => resolve(p));
const pasta = join(mkdtempSync(join(tmpdir(), 'roda-atualiza-')), 'app'), exe = join(pasta, 'Roda Teste.exe');
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const ate = async (f, s, o) => { for (const fim = Date.now() + s * 1000; Date.now() < fim; await pausa(500)) if (await f()) return; throw new Error(o); };
const versao = () => { try { return /"version":\s*"([\d.]+)"/.exec(readFileSync(join(pasta, 'resources', 'app.asar'), 'latin1').match(/"name":\s*"roda-teste"[^}]*/)?.[0])?.[1]; } catch { return null; } };
const aberta = () => execFileSync('tasklist', ['/FI', 'IMAGENAME eq Roda Teste.exe', '/NH'], { encoding: 'utf8' }).includes('Roda Teste.exe');

const site = createServer((q, r) => {
  const f = join(nova, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!f.startsWith(nova) || !existsSync(f)) return r.writeHead(404).end();
  const m = /bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? ''), total = statSync(f).size;
  const [de, a] = m ? [+m[1], m[2] ? +m[2] : total - 1] : [0, total - 1];
  r.writeHead(m ? 206 : 200, { 'Content-Length': a - de + 1, ...(m && { 'Content-Range': `bytes ${de}-${a}/${total}` }) });
  createReadStream(f, { start: de, end: a }).pipe(r);
}).listen(47555, '127.0.0.1');

try {
  spawnSync(join(velha, 'Instalar-Roda.exe'), ['/S', `/D=${pasta}`], { windowsVerbatimArguments: true });
  await ate(() => existsSync(exe) && existsSync(join(pasta, 'Uninstall Roda Teste.exe')), 60, 'não instalou');
  const antes = versao();
  passo(`versão ${antes} instalada`);
  const env = { ...process.env, RODA_PORTA: '47300' }; delete env.ELECTRON_RUN_AS_NODE; delete env.RODA_SERVIDOR;
  const a = await _electron.launch({ executablePath: exe, args: ['--use-fake-device-for-media-stream', '--mute-audio'], env });
  const p = await a.firstWindow(); p.setDefaultTimeout(20_000);
  await p.fill('#nome', 'João'); await p.click('text=Continuar');
  await p.waitForSelector('.novidade:has-text("Tem versão nova")');
  await foto(p, 'a1-novidade');
  passo('o aviso apareceu na tela inicial');
  await p.click('text=Começar uma chamada');
  await p.waitForSelector('button:has-text("Entrar na chamada")');
  assert.equal(await p.locator('.novidade').count(), 0);
  passo('na chamada o aviso não aparece');
  await p.goto(new URL('/', p.url()).href);
  const t1 = Date.now();
  await p.click('.novidade button:has-text("Atualizar")');
  await ate(() => versao() && versao() !== antes, 240, 'a versão não mudou');
  await ate(aberta, 120, 'a Roda não abriu de novo');
  console.log('reabriu em', Math.round((Date.now() - t1) / 1000), 's depois do clique');
  passo(`atualizou para ${versao()} e abriu de novo sozinha`);
} finally {
  await pausa(3000);
  spawnSync('taskkill', ['/F', '/T', '/IM', 'Roda Teste.exe']);
  await pausa(1500);
  if (existsSync(join(pasta, 'Uninstall Roda Teste.exe'))) spawnSync(join(pasta, 'Uninstall Roda Teste.exe'), ['/S']);
  site.close(); site.closeAllConnections();
}
process.exit(process.exitCode ?? 0);
