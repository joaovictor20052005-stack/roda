import { h, icone, corDe, api, eu, aviso, DE_FORA } from './base.js';
import { Sala } from './sala.js';

const desktop = window.rodaDesktop;
const tela = document.getElementById('tela');
let sala = null;

function ir(caminho, trocar) {
  history[trocar ? 'replaceState' : 'pushState'](null, '', caminho);
  mostrar();
}
addEventListener('popstate', mostrar);

const tentar = (f) => async (ev) => {
  ev?.preventDefault();
  try { await f(ev); } catch (e) { aviso(e.message, true); }
};

async function mostrar() {
  sala?.fechar();
  sala = null;
  const [, tipo, id] = location.pathname.split('/');
  if (!eu.nome) return pedirNome();
  try {
    const em = new URLSearchParams(location.search).get('em');
    if (tipo === 's' && /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(id)) sala = new Sala({ codigo: id, ir, servidor: DE_FORA.test(em ?? '') ? em : null });
    else if (tipo === 'g') sala = new Sala({ codigo: `g-${id}`, grupo: await api(`grupos/${id}`), ir });
    else if (tipo === 'convite') return await convite(id);
    else if (tipo) throw new Error('Este link não parece certo. Confira se ele veio inteiro.');
    else return await inicio();
    tela.replaceChildren(sala.raiz);
  } catch (e) {
    tela.replaceChildren(h('section', { classe: 'cartao' }, marca(), h('p', {}, e.message),
      h('button', { classe: 'principal', onclick: () => ir('/') }, 'Voltar ao início')));
  }
}

const marca = () => h('h1', { classe: 'marca' }, h('img', { src: '/icone.svg', alt: '' }), 'Roda');

function pedirNome() {
  const nome = h('input', { id: 'nome', required: true, maxLength: 40, autocomplete: 'given-name', placeholder: 'Ex.: João' });
  tela.replaceChildren(h('form', {
    classe: 'cartao', onsubmit: (ev) => { ev.preventDefault(); if (nome.value.trim()) { eu.nome = nome.value; mostrar(); } },
  }, h('img', { classe: 'simbolo', src: '/icone.svg', alt: '' }), h('h1', {}, 'Boas-vindas à Roda'), h('label', { htmlFor: 'nome' }, 'Como as pessoas vão ver você?'), nome,
  h('button', { classe: 'principal' }, 'Continuar')));
  nome.focus();
}

async function convite(codigo) {
  const g = await api(`convites/${encodeURIComponent(codigo)}`);
  tela.replaceChildren(h('section', { classe: 'cartao' }, h('img', { classe: 'simbolo', src: '/icone.svg', alt: '' }),
    h('p', {}, 'Você recebeu um convite para o grupo'), h('h1', {}, g.nome),
    h('button', {
      classe: 'principal',
      onclick: () => {
        sala = new Sala({ codigo: `g-${g.id}`, grupo: { ...g, convite: codigo, membros: [] }, ir });
        tela.replaceChildren(sala.raiz);
      },
    }, 'Entrar no grupo')));
}

// Um link colado pode ser de uma chamada deste computador ou da de outra pessoa.
function abrirLink(v) {
  let url = null;
  try { url = new URL(/^[a-z0-9-]+\.trycloudflare/.test(v) ? `https://${v}` : v); } catch { /* só o código */ }
  const m = /(?:^|\/s\/)([a-z]{3}-[a-z]{4}-[a-z]{3})\/?$/.exec(url ? url.pathname : v);
  const outro = url && /^\/((?:g|convite)\/[\w-]+)\/?$/.exec(url.pathname);
  if (!m && !outro) throw new Error('Não reconheci esse link. Confira se ele veio inteiro.');
  const deFora = url && url.origin !== location.origin && url.origin !== desktop?.linkAtual?.() && DE_FORA.test(url.hostname);
  if (!deFora) return ir(m ? `/s/${m[1]}` : `/${outro[1]}`);
  if (!desktop) { location.href = url.href; return; }
  if (m) return ir(`/s/${m[1]}?em=${url.hostname}`);
  desktop.abrirNoNavegador(url.href); // grupos de outra pessoa abrem no navegador
}

// Só no app instalado: avisa na tela inicial quando existe uma versão nova.
const novidade = h('div', { classe: 'novidade', role: 'status' });
let atualizacao = null;
function mostrarNovidade(e) {
  atualizacao = e;
  const versao = h('strong', {}, `Roda ${e?.versao}`);
  const botao = (texto, f) => h('button', { classe: 'principal', onclick: f }, texto);
  novidade.replaceChildren(...!e ? [] : [h('div', { classe: 'faixa' }, ...{
    tem: () => [h('p', {}, 'Tem versão nova: ', versao), botao('Atualizar', () => desktop.baixarAtualizacao())],
    baixando: () => [h('p', {}, 'Baixando ', versao, `… ${e.por}%`), h('progress', { max: 100, value: e.por, 'aria-label': 'Progresso da atualização' })],
    pronta: () => [h('p', {}, versao, ' está pronta. A Roda fecha e abre de novo em instantes.'), botao('Reiniciar e atualizar', () => desktop.instalarAtualizacao())],
    erro: () => [h('p', {}, 'Não consegui baixar a atualização. Confira sua internet.'), botao('Tentar de novo', () => desktop.baixarAtualizacao())],
  }[e.fase]())]);
}
desktop?.aoMudarAtualizacao?.((e) => {
  const acabou = atualizacao?.fase === 'baixando' && e?.fase === 'pronta';
  mostrarNovidade(e);
  if (acabou && !sala) desktop.instalarAtualizacao(); // no meio de uma chamada, espera a pessoa voltar ao início
});
desktop?.atualizacao?.().then((e) => { if (e) mostrarNovidade(e); });

const comecar = tentar(async () => ir(`/s/${(await api('salas', { metodo: 'POST' })).codigo}`));

async function inicio() {
  const [grupos, { podeCriar }] = await Promise.all([api('grupos'), api('config')]);
  const link = h('input', { id: 'link', placeholder: 'Digite um código ou link', 'aria-label': 'Código ou link da chamada' });
  const nomeGrupo = h('input', { id: 'grupo', maxLength: 60, required: true, placeholder: 'Nome do novo grupo', 'aria-label': 'Nome do novo grupo' });
  const hoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  tela.replaceChildren(h('div', { classe: 'inicio' },
    h('header', {}, marca(),
      h('form', {
        classe: 'pilula', onsubmit: tentar(() => abrirLink(link.value.trim())),
      }, icone('teclado'), link, h('button', {}, 'Entrar')),
      h('button', { classe: 'perfil', title: 'Trocar nome', onclick: pedirNome }, h('span', {}, eu.nome), h('span', { classe: `bolinha cor-${corDe(eu.nome)}`, 'aria-hidden': 'true' }, eu.nome[0].toUpperCase()))),
    novidade,
    h('section', { classe: 'chamar' },
      h('img', { src: '/roda.svg', alt: '' }),
      h('h2', {}, 'Chame a galera para a roda'),
      h('p', {}, 'Mande um link e converse. Se quiser, traga também a sua IA.'),
      podeCriar ? h('button', { classe: 'principal grande', onclick: comecar }, icone('cam'), 'Começar uma chamada')
        : h('p', {}, 'Para entrar em uma chamada, abra o link que você recebeu. Para criar a sua, use o app da Roda no computador.')),
    (podeCriar || grupos.length > 0) && h('section', { classe: 'grupos' },
      h('div', { classe: 'grupos-topo' }, h('h2', {}, 'Seus grupos'), h('span', {}, hoje)),
      grupos.length
        ? h('ul', {}, grupos.map((g) => h('li', {}, h('a', { href: `/g/${g.id}`, onclick: (ev) => { ev.preventDefault(); ir(`/g/${g.id}`); } },
          h('span', { classe: `bolinha cor-${corDe(g.nome)}`, 'aria-hidden': 'true' }, g.nome[0].toUpperCase()),
          h('strong', {}, g.nome), h('span', { classe: 'total' }, g.total === 1 ? '1 pessoa' : `${g.total} pessoas`)))))
        : h('p', { classe: 'vazio' }, 'Você ainda não tem grupos. Um grupo guarda a conversa e tem sempre a mesma sala.'),
      podeCriar && h('form', {
        classe: 'pilula', onsubmit: tentar(async () => ir(`/g/${(await api('grupos', { corpo: { nome: nomeGrupo.value } })).id}`)),
      }, icone('gente'), nomeGrupo, h('button', {}, 'Criar')))));
}

mostrar();
