// Pequenas ferramentas de tela e identidade. Todo texto entra como texto, nunca como HTML.
export function h(tag, props = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'classe') el.className = v;
    else if (k in el) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...filhos.flat(9).filter((f) => f != null && f !== false));
  return el;
}

const NS = 'http://www.w3.org/2000/svg';
const DESENHOS = {
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3',
  cam: 'M3 7h11v10H3zM14 11l7-4v10l-7-4',
  tela: 'M3 4h18v12H3zM9 21h6M12 16v5M12 13V7M9 10l3-3 3 3',
  chat: 'M4 4h16v12H9l-5 4z',
  sair: 'M12 9c-1.6 0-3.1.2-4.6.7v3.1c0 .4-.2.7-.5.9-1 .5-1.9 1.1-2.7 1.9-.4.4-1 .4-1.4 0L.3 13.1c-.4-.4-.4-1 0-1.4C3.3 8.8 7.5 7 12 7s8.7 1.8 11.7 4.7c.4.4.4 1 0 1.4l-2.5 2.5c-.4.4-1 .4-1.4 0-.8-.7-1.7-1.4-2.7-1.9-.3-.2-.5-.5-.5-.9V9.700C15.100 9.200 13.600 9 12 9z',
  gente: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6M18 14.500c2.200.8 3.500 2.600 3.500 5.500',
  ia: 'M12 3l2.200 6.800L21 12l-6.800 2.200L12 21l-2.200-6.800L3 12l6.800-2.200z',
  fechar: 'M6 6l12 12M18 6L6 18',
  enviar: 'M4 4l17 8-17 8 3-8zM7 12h7',
  teclado: 'M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M7 14h10',
  voltar: 'M19 12H5M11 6l-6 6 6 6',
  som: 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12',
  ouvido: 'M7 9a5 5 0 0 1 10 0c0 4-4 4-4 8a3 3 0 0 1-6 0M10 9a2 2 0 0 1 4 0c0 2-2 2-2 4',
  copiar: 'M9 9h11v11H9zM5 15H4V4h11v1',
};
export function icone(nome, desligado) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('icone', `icone-${nome}`);
  for (const d of [DESENHOS[nome], desligado && 'M4 3l16 18'].filter(Boolean)) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  return svg;
}

// Cada pessoa tem sempre a mesma cor.
export const corDe = (nome) => [...nome].reduce((s, c) => (s * 31 + c.codePointAt(0)) >>> 0, 7) % 6;

export function aviso(texto, erro) {
  const el = h('div', { classe: `aviso${erro ? ' erro' : ''}` }, texto);
  document.getElementById('avisos').append(el);
  setTimeout(() => el.remove(), 6000);
}

export async function copiar(texto, mensagem = 'Link copiado. É só colar e mandar.') {
  try { await navigator.clipboard.writeText(texto); aviso(mensagem); return true; }
  catch { aviso('Não consegui copiar. Clique na página e tente de novo.', true); return false; }
}

const guardar = (k, v) => localStorage.setItem(`roda.${k}`, v);
const ler = (k) => localStorage.getItem(`roda.${k}`);
export const eu = {
  get nome() { return ler('nome') ?? ''; },
  set nome(v) { guardar('nome', v.trim().slice(0, 40)); },
  get segredo() {
    let s = ler('segredo');
    if (!s) {
      s = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
      guardar('segredo', s);
    }
    return s;
  },
};

// Cada computador que hospeda recebe um segredo diferente: um não consegue se passar pela pessoa em outro.
export async function segredoPara(servidor) {
  if (!servidor) return eu.segredo;
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${eu.segredo}|${servidor}`));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export const DE_FORA = /^[a-z0-9-]+\.trycloudflare\.com$/;

export async function api(caminho, { corpo, metodo = corpo ? 'POST' : 'GET' } = {}) {
  let r;
  try {
    r = await fetch(`/api/${caminho}`, {
      method: metodo,
      headers: {
        'Content-Type': 'application/json',
        ...(eu.nome && { Authorization: `Bearer ${eu.segredo}`, 'X-Nome': encodeURIComponent(eu.nome) }),
      },
      body: corpo && JSON.stringify(corpo),
    });
  } catch { throw new Error('Sem conexão com o servidor. Tente de novo.'); }
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(dados.erro ?? 'Algo deu errado. Tente de novo.');
  return dados;
}
