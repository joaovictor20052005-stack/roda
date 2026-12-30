// João traz uma IA que está em outro programa. Ana e Bia precisam ver e ouvir, sem eco.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { entrar, escolherNoMenu, foto, nivel, passo, preparar, raiz } from './apoio.mjs';

const env = { ...process.env, RODA_PERFIL: mkdtempSync(join(tmpdir(), 'ia-falsa-')) };
delete env.ELECTRON_RUN_AS_NODE;
const falsa = spawn(join(raiz, 'desktop/node_modules/electron/dist/electron.exe'), [join(raiz, 'test/ia-falsa.cjs')], { env });
const aberta = new Promise((ok) => falsa.stdout.on('data', (d) => String(d).includes('pronta') && ok()));
const r = await preparar();
const { joao } = r;
// A "voz" da Ana é um tom de 700 Hz, fácil de reconhecer se voltar como eco.
const vozDaAna = `{ const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (c) => { const s = await g(c); if (!c.audio) return s;
    const x = new AudioContext(), o = x.createOscillator(), v = x.createGain(), d = x.createMediaStreamDestination();
    v.gain.value = .1; o.frequency.value = 700; o.connect(v).connect(d); o.start(); return new MediaStream([...s.getVideoTracks(), ...d.stream.getAudioTracks()]); }; }`;
const vermelho = (p) => p.waitForFunction(() => {
  const v = document.querySelector('.bloco-ia video');
  if (!v?.videoWidth) return false;
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const x = c.getContext('2d'); x.drawImage(v, v.videoWidth / 2, v.videoHeight / 2, 1, 1, 0, 0, 1, 1);
  const [a, b, d] = x.getImageData(0, 0, 1, 1).data;
  return a > 180 && b < 80 && d < 80;
});
try {
  await joao.fill('#nome', 'João');
  await joao.click('text=Continuar');
  await joao.click('text=Começar uma chamada');
  await entrar(joao);
  await joao.click('[aria-label="Desligar microfone"]');
  const caminho = new URL(joao.url()).pathname;
  const [ana, bia] = await Promise.all([r.pessoa('Ana', caminho, { antes: vozDaAna }), r.pessoa('Bia', caminho, { viewport: { width: 390, height: 844 } })]);
  await entrar(ana);
  await joao.click('[aria-label="IA"]');
  await foto(joao, 'n1-trazer');

  await escolherNoMenu(r.desktop, null);
  await joao.click('button:has-text("Trazer minha IA")');
  await joao.waitForTimeout(800);
  assert.equal(await joao.locator('.bloco-ia').count(), 0);
  passo('desistir de escolher não quebra nada');

  await aberta;
  await escolherNoMenu(r.desktop, 'Claude - teste');
  await joao.click('button:has-text("Trazer minha IA")');
  await vermelho(ana);
  const opcoes = await r.desktop.evaluate(() => global.opcoes);
  assert.match(opcoes[1], /claude|chatgpt|gemini/i, 'janelas de IA vêm primeiro');
  passo('Ana vê a janela da IA');
  await entrar(bia); // chegou depois
  await vermelho(bia);
  passo('quem entra depois também vê');

  // Ruído de fundo nessa mesma frequência, com a Ana muda: é com ele que o eco se compara.
  await ana.click('[aria-label="Desligar microfone"]');
  await ana.waitForTimeout(800);
  const fundo = await nivel(ana, 4, 700);
  await ana.click('[aria-label="Ligar microfone"]');
  await ana.waitForTimeout(800);
  const [tom, eco, voz] = await Promise.all([nivel(ana, 4, 2000), nivel(ana, 4, 700), nivel(joao, 0, 700)]);
  console.log({ fundo, tomDaIa: tom, ecoDaAna: eco, anaChegaNoJoao: voz });
  assert(tom > -75 && voz > -75, 'o som não chegou');
  assert(eco < fundo + 6 && eco < voz - 25, 'a voz da Ana voltou como eco');
  passo('o som da IA chega e a voz da chamada não volta');

  await ana.click('[aria-label="IA"]');
  assert.equal(await ana.locator('.painel-ia button, .painel-ia input').count(), 0);
  passo('só João tem os comandos');
  await foto(ana, 'n2-ana'); await foto(bia, 'n3-celular');

  // levar a conversa para a IA
  await joao.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.copiado = t; }; });
  await bia.click('[aria-label="Chat"]');
  await bia.fill('[aria-label=Mensagem]', 'Eu acendo a lanterna');
  await bia.click('[aria-label=Enviar]');
  await joao.waitForSelector('.msg:has-text("lanterna")', { state: 'attached' });
  await joao.click('text=Só as novidades');
  await joao.waitForSelector('.aviso:has-text("Ctrl+V")');
  assert.match(await joao.evaluate(() => window.copiado), /Na chamada: João, (Ana, Bia|Bia, Ana)\.[\s\S]*Bia: Eu acendo a lanterna/);
  await joao.click('text=Só as novidades');
  await joao.waitForSelector('.aviso:has-text("Nada novo")');
  passo('novidades do chat copiadas uma vez só');
  await foto(joao, 'n4-dono');

  r.derrubar();
  await ana.waitForSelector('.aviso:has-text("Conexão de volta")');
  await ana.waitForSelector('.bloco-ia');
  await vermelho(ana);
  passo('depois de uma queda a IA volta');

  await joao.locator('label:has-text("Transmitir o som") input').uncheck();
  await ana.waitForTimeout(600);
  assert(await nivel(ana, 4, 2000) < tom - 25);
  passo('dá para cortar o som da IA');

  falsa.kill();
  await ana.waitForFunction(() => !document.querySelector('.bloco-ia'), null, { timeout: 15000 });
  passo('fechar a janela da IA tira ela da chamada');
} catch (e) {
  console.log('FALHOU', e.message);
  await foto(joao, 'falha-ia').catch(() => {});
  process.exitCode = 1;
}
falsa.kill();
await r.fim();
process.exit();
