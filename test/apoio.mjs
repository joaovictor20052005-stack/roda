import { _electron, chromium } from 'playwright-core';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarServidor } from '../server/index.js';

export const raiz = fileURLToPath(new URL('..', import.meta.url));
export const pasta = process.env.RODA_FOTOS || mkdtempSync(join(tmpdir(), 'roda-fotos-'));
mkdirSync(pasta, { recursive: true });
const fala = join(raiz, 'test', 'fala.wav');

export async function preparar({ argsNav = [], perfil = mkdtempSync(join(tmpdir(), 'roda-')) } = {}) {
  const servidor = criarServidor({ arquivo: ':memory:' });
  const linhas = new Set();
  servidor.http.on("upgrade", (_r, s) => linhas.add(s));
  servidor.http.listen(0, '127.0.0.1');
  await once(servidor.http, 'listening');
  const base = `http://localhost:${servidor.http.address().port}`;
  mkdirSync(perfil, { recursive: true });
  const env = { ...process.env, RODA_PERFIL: perfil, RODA_SERVIDOR: base };
  delete env.ELECTRON_RUN_AS_NODE;
  const desktop = await _electron.launch({
    executablePath: join(raiz, 'desktop/node_modules/electron/dist/electron.exe'),
    args: ['--use-fake-device-for-media-stream', join(raiz, 'desktop')], env,
  });
  desktop.process().stderr.on('data', (d) => /error/i.test(d) && console.log('[desktop]', String(d).slice(0, 300)));
  const nav = await chromium.launch({
    channel: 'chrome',
    args: ['--mute-audio', ...argsNav, '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', ...(existsSync(fala) ? [`--use-file-for-fake-audio-capture=${fala}`] : [])],
  }).catch(() => chromium.launch({ channel: 'msedge', args: ['--mute-audio', ...argsNav, '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', ...(existsSync(fala) ? [`--use-file-for-fake-audio-capture=${fala}`] : [])] }));
  const vigiar = (p, nome) => {
    p.setDefaultTimeout(8_000);
    p.on('pageerror', (e) => { console.log(`[${nome}] ERRO`, e.message); process.exitCode = 1; });
    p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(`[${nome}]`, m.text().slice(0, 250)));
    return p;
  };
  const joao = vigiar(await desktop.firstWindow(), 'João');
  anfitriao = joao;
  return {
    base, desktop, joao, perfil,
    derrubar() { for (const s of linhas) s.destroy(); linhas.clear(); },
    async pessoa(nome, caminho, opcoes) {
      const p = vigiar(await (await nav.newContext({ viewport: { width: 1280, height: 800 }, ...opcoes })).newPage(), nome);
      if (opcoes?.antes) await p.addInitScript(opcoes.antes);
      await p.goto(base + caminho);
      await p.fill('#nome', nome);
      await p.click('text=Continuar');
      return p;
    },
    async fim() { await Promise.allSettled([desktop.close(), nav.close()]); await servidor.fechar(); },
  };
}

let anfitriao;
// João criou a chamada: os outros pedem e João aceita.
export const entrar = async (p) => {
  if (p === anfitriao) await p.click('button:has-text("Entrar na chamada")');
  else {
    const nome = await p.evaluate(() => localStorage['roda.nome']);
    await p.click('button:has-text("Pedir para entrar")');
    await anfitriao.click(`.faixa:has-text("${nome}") button:has-text("Aceitar")`);
  }
  await p.waitForSelector('.sala.dentro');
};

export const foto = (p, nome) => p.screenshot({ path: join(pasta, `${nome}.png`) });
export function passo(texto) { console.log(`ok  ${texto}`); }
// O menu de escolher a janela é do Windows, fora do alcance do teste: escolhe por ele.
export const escolherNoMenu = (desktop, nome) => desktop.evaluate(({ Menu }, n) => {
  Menu.prototype.popup = function popup({ callback }) {
    global.opcoes = this.items.map((i) => i.label);
    if (n) this.items.find((i) => i.enabled && i.label.includes(n)).click();
    callback();
  };
}, nome);
// Volume de uma frequência no som que chegou de alguém. canal 0 = voz, 4 = IA.
export const nivel = (p, canal, hz) => p.evaluate(async ([c, f]) => {
  const el = document.querySelector(`#sons audio[data-canal="${c}"]`);
  if (!el) return null;
  const ctx = new AudioContext();
  const a = ctx.createAnalyser();
  a.fftSize = 8192;
  ctx.createMediaStreamSource(el.srcObject).connect(a);
  const d = new Float32Array(a.frequencyBinCount);
  let m = -200;
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 100));
    a.getFloatFrequencyData(d);
    const k = Math.round(f / (ctx.sampleRate / 8192));
    m = Math.max(m, ...d.slice(k - 3, k + 4));
  }
  await ctx.close();
  return Math.round(m);
}, [canal, hz]);
