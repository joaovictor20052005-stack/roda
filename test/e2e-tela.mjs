// João mostra a tela pelo desktop; Ana precisa receber a imagem.
import { entrar, passo, preparar } from './apoio.mjs';

const r = await preparar();
const { joao } = r;
try {
  await joao.fill('#nome', 'João');
  await joao.click('text=Continuar');
  await joao.click('text=Começar uma chamada');
  await entrar(joao);
  const ana = await r.pessoa('Ana', new URL(joao.url()).pathname);
  await entrar(ana);
  // O menu é do Windows, fora do alcance do teste: escolhe a primeira opção por ele.
  const menu = (escolher) => r.desktop.evaluate(({ Menu }, sim) => {
    Menu.prototype.popup = function popup({ callback }) { if (sim) this.items.find((i) => i.enabled).click(); callback(); };
  }, escolher);
  await menu(false);
  await joao.click('[aria-label="Mostrar a tela"]');
  await joao.waitForTimeout(1000);
  await joao.waitForSelector('[aria-label="Mostrar a tela"]');
  passo('desistir de escolher não quebra nada');
  await menu(true);
  await joao.click('[aria-label="Mostrar a tela"]');
  await ana.waitForFunction(() => document.querySelector('.bloco-tela video')?.videoWidth > 300);
  passo('Ana vê a tela de João');
  await joao.click('[aria-label="Parar de mostrar a tela"]');
  await ana.waitForFunction(() => !document.querySelector('.bloco-tela'));
  passo('parar de mostrar funciona');
} catch (e) { console.log('FALHOU', e.message); process.exitCode = 1; }
await r.fim();
process.exit();
