// Chamada só com navegadores e o desktop, sem IA de outro programa: vídeo, chat, grupo
// e uma pessoa trazendo a IA pela guia do navegador, sem instalar nada.
import assert from 'node:assert/strict';
import { entrar, foto, passo, preparar } from './apoio.mjs';

const r = await preparar({ argsNav: ['--auto-select-tab-capture-source-by-title=ChatGPT-teste'] });
const { joao } = r;
try {
  await joao.fill('#nome', 'João');
  await joao.click('text=Continuar');
  await joao.waitForSelector('text=Começar uma chamada');
  await foto(joao, 'v0-inicio');
  await joao.click('text=Começar uma chamada');
  await joao.waitForSelector('text=Entrar na chamada');
  await joao.waitForTimeout(700);
  await foto(joao, 'v0-espera');
  await entrar(joao);
  const caminho = new URL(joao.url()).pathname;
  const [ana, bia] = await Promise.all([r.pessoa('Ana', caminho), r.pessoa('Bia', caminho)]);
  await Promise.all([entrar(ana), entrar(bia)]);
  for (const p of [joao, ana, bia]) await p.waitForFunction(() => [...document.querySelectorAll('.bloco video')].filter((v) => v.videoWidth > 0 && v.currentTime > 0.3).length === 3);
  passo('três pessoas se veem');
  await ana.click('[aria-label="Chat"]');
  await ana.fill('[aria-label=Mensagem]', 'Alguém quer jogar RPG hoje?');
  await ana.click('[aria-label=Enviar]');
  await joao.waitForSelector('.msg-pessoa:has-text("jogar RPG hoje")', { state: 'attached' });
  await foto(joao, 'v1-chamada'); await foto(ana, 'v2-chat');
  passo('chat');
  for (const p of [joao, ana, bia]) await p.click('[aria-label="Desligar câmera"]');
  await joao.waitForFunction(() => document.querySelectorAll('.bloco.sem-video').length === 3);
  await joao.click('[aria-label="Pessoas"]');
  await foto(joao, 'v3-sem-camera');
  await joao.click('[aria-label="Fechar painel"]');
  for (const p of [joao, ana, bia]) await p.click('[aria-label="Ligar câmera"]');
  await joao.waitForFunction(() => document.querySelectorAll('.bloco.sem-video').length === 0);
  passo('desligar e ligar a câmera');

  const guia = await bia.context().newPage();
  await guia.goto(r.base);
  await guia.evaluate(() => { document.title = 'ChatGPT-teste'; setInterval(() => { document.body.style.background = `hsl(${Date.now() % 360} 80% 50%)`; }, 100); });
  await bia.bringToFront();
  await bia.click('[aria-label="IA"]');
  await bia.fill('#nome-ia', 'ChatGPT');
  await bia.click('button:has-text("Trazer minha IA")');
  await joao.waitForFunction(() => document.querySelector('.bloco-ia video')?.videoWidth > 0);
  await joao.click('[aria-label="IA"]');
  await joao.waitForSelector('text=ChatGPT é a IA de Bia');
  passo('Bia traz a IA direto do navegador');
  await bia.click('text=Tirar da chamada');
  await joao.waitForFunction(() => !document.querySelector('.bloco-ia'));
  passo('Bia tira a IA');

  await joao.click('[aria-label="Sair da chamada"]');
  await ana.waitForFunction(() => document.querySelectorAll('.bloco').length === 2);
  await joao.fill('#grupo', 'Mesa de sexta');
  await joao.click('button:has-text("Criar")');
  await joao.waitForSelector('.titulo:has-text("Mesa de sexta")');
  await joao.fill('[aria-label=Mensagem]', 'Bem-vindos!');
  await joao.click('[aria-label=Enviar]');
  const id = new URL(joao.url()).pathname.split('/')[2];
  const convite = await joao.evaluate(async (g) => (await (await fetch(`/api/grupos/${g}`, { headers: { authorization: `Bearer ${localStorage['roda.segredo']}`, 'x-nome': 'Jo' } })).json()).convite, id);
  await ana.goto(`${r.base}/convite/${convite}`);
  await ana.click('text=Entrar no grupo');
  await ana.click('button:has-text("Pedir para entrar")');
  assert.equal(await ana.locator('.msg').count(), 0);
  await joao.waitForSelector('.faixa:has-text("Ana")');
  await foto(joao, 'p1-pedido'); await foto(ana, 'p2-esperando');
  await joao.click('button:has-text("Aceitar")');
  await ana.waitForSelector('.msg:has-text("Bem-vindos!")');
  passo('grupo, convite e histórico');
  await joao.click('[aria-label="Pessoas"]');
  await joao.waitForSelector('.gente li:has-text("Ana")');
  await foto(joao, 'p3-pessoas');
  assert.equal(await ana.locator('.remover').count(), 0);
  joao.once('dialog', (d) => d.accept());
  await joao.click('[aria-label="Remover Ana"]');
  await ana.waitForSelector('.aviso:has-text("Você foi removido")');
  await ana.waitForSelector('.inicio');
  passo('João remove Ana');
} catch (e) {
  console.log('FALHOU', e.message);
  await foto(joao, 'falha').catch(() => {});
  process.exitCode = 1;
}
await r.fim();
process.exit();
