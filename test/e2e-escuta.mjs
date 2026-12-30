// Ana permite e Bia não: só a fala da Ana pode virar texto. Na primeira vez baixa o modelo de voz.
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { entrar, escolherNoMenu, foto, passo, preparar } from './apoio.mjs';

const r = await preparar({ perfil: join(tmpdir(), 'roda-escuta') });
const { joao } = r;
try {
  if (await joao.locator('#nome').count().catch(() => 0) || await joao.waitForSelector('#nome', { timeout: 5000 }).catch(() => 0)) {
    await joao.fill('#nome', 'João');
    await joao.click('text=Continuar');
  }
  await joao.click('text=Começar uma chamada');
  await entrar(joao);
  await joao.click('[aria-label="Desligar microfone"]');
  const caminho = new URL(joao.url()).pathname;
  const [ana, bia] = await Promise.all([r.pessoa('Ana', caminho), r.pessoa('Bia', caminho)]);
  await Promise.all([entrar(ana), entrar(bia)]);
  await joao.click('[aria-label="IA"]');
  await r.desktop.evaluate(({ BrowserWindow }) => { new BrowserWindow({ width: 400, height: 300, title: 'IA de teste' }); });
  await escolherNoMenu(r.desktop, 'IA de teste');
  await joao.click('button:has-text("Trazer minha IA")');
  await joao.locator('label:has-text("Ouvir a conversa") input').click();
  await ana.waitForSelector('text=Claude pode ouvir você?');
  await foto(ana, '8-permissao');
  await bia.click('button:has-text("Não permitir")');
  await ana.click('button:has-text("Permitir") >> nth=0');
  const inicio = Date.now();
  await Promise.race([
    ana.waitForSelector('.msg-ouviu', { state: 'attached', timeout: Number(process.env.ESPERA) || 480_000 }),
    joao.waitForSelector('.aviso.erro', { timeout: 480_000 }).then(async (a) => { throw new Error(await a.innerText()); }),
  ]);
  const textos = await ana.locator('.msg-ouviu').allTextContents();
  console.log(`primeira fala em ${Math.round((Date.now() - inicio) / 1000)} s:`, textos);
  assert(textos.some((t) => /futebol|parque|amigos/i.test(t)), 'a transcrição não bate com o que foi falado');
  passo('a fala da Ana virou texto');
  await ana.waitForTimeout(8000);
  assert.equal(await joao.locator('.msg-ouviu:has-text("Bia falou")').count(), 0);
  passo('a fala da Bia não foi usada');
  await joao.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.copiado = t; }; });
  await joao.click('button:has-text("O que falaram")');
  await joao.waitForFunction(() => /Ana: .*(futebol|parque|amigos)/i.test(window.copiado));
  passo('a transcrição pode ser levada para a IA');
  await foto(joao, '9-escuta');
} catch (e) {
  console.log('FALHOU', e.message);
  await foto(joao, 'falha-escuta').catch(() => {});
  process.exitCode = 1;
}
await r.fim();
process.exit();
