// Cria o link da chamada: um endereço https temporário da Cloudflare que chega a este computador.
// Funciona só enquanto a Roda está aberta, e muda a cada vez.
import { spawn } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { Resolver, resolve4, resolveNs } from 'node:dns/promises';

// A Cloudflare entrega o endereço antes de ele existir na internet, e isso pode levar vários minutos.
// Quem abre cedo demais recebe "não existe", e o computador dessa pessoa guarda essa resposta.
// Por isso a pergunta vai direto aos servidores de nomes da Cloudflare, que não guardam nada.
async function perguntarSeExiste(host) {
  const nomes = await resolveNs('trycloudflare.com');
  const donos = new Resolver({ timeout: 3000, tries: 2 });
  donos.setServers((await Promise.all(nomes.map((n) => resolve4(n)))).flat());
  try { return (await donos.resolve4(host)).length > 0; } catch (e) {
    if (e.code === 'ENOTFOUND' || e.code === 'ENODATA') return false;
    throw e;
  }
}
const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function esperarExistir(host, parou) {
  for (let semResposta = 0; !parou();) {
    try {
      if (await perguntarSeExiste(host)) return;
      semResposta = 0;
    } catch {
      if (++semResposta >= 10) return; // esta rede não deixa conferir: segue sem a confirmação
    }
    await pausa(4000);
  }
}

export function criarTunel({ programa, configuracao, porta, aoMudar }) {
  let filho = null, atual = null, espera = null, fechando = false, tentativas = 0;

  function ligar() {
    if (espera) return espera;
    espera = new Promise((ok, erro) => {
      if (!existsSync(programa)) return erro(new Error('Falta o programa que cria o link. Instale a Roda de novo.'));
      writeFileSync(configuracao, '{}'); // ignora qualquer configuração da Cloudflare que a pessoa já tenha
      const p = spawn(programa, ['tunnel', '--config', configuracao, '--no-autoupdate', '--url', `http://127.0.0.1:${porta}`], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
      filho = p;
      let texto = '', endereco = null, registrado = false, acabou = false;
      let desistir = setTimeout(() => p.kill(), 45_000);
      p.stderr.on('data', async (d) => {
        if (registrado) return;
        texto = (texto + d).slice(-20_000);
        endereco ??= /https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/.exec(texto)?.[0];
        if (!endereco || !texto.includes('Registered tunnel connection')) return;
        registrado = true;
        clearTimeout(desistir);
        desistir = setTimeout(() => p.kill(), 20 * 60_000);
        await esperarExistir(new URL(endereco).host, () => acabou);
        if (acabou) return;
        clearTimeout(desistir);
        atual = endereco;
        tentativas = 0;
        ok(atual);
        aoMudar(atual);
      });
      p.on('error', () => {});
      p.on('close', () => {
        acabou = true;
        clearTimeout(desistir);
        const estava = atual;
        filho = atual = espera = null;
        erro(new Error(/status 429/.test(texto)
          ? 'O serviço gratuito de links recebeu pedidos demais. Espere alguns minutos e tente de novo.'
          : 'Não consegui criar o link. Confira sua internet e tente de novo.'));
        if (!estava || fechando) return;
        aoMudar(null);
        const tentar = () => { if (!fechando && !atual) ligar().catch(() => { if (++tentativas < 5) setTimeout(tentar, 5000 * tentativas); }); };
        setTimeout(tentar, 2000);
      });
    });
    espera.catch(() => { if (!filho) espera = null; });
    return espera;
  }
  return { ligar, atual: () => atual, fechar() { fechando = true; filho?.kill(); } };
}
