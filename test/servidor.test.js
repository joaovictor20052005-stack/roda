import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { once } from 'node:events';
import WebSocket from 'ws';
import { criarServidor } from '../server/index.js';

let s, base;
before(async () => { s = criarServidor({ arquivo: ':memory:' }); s.http.listen(0, '127.0.0.1'); await once(s.http, 'listening'); base = `127.0.0.1:${s.http.address().port}`; });
after(() => s.fechar());

const segredo = (n) => String(n).repeat(32);
const codigos = new Map();
// A primeira pessoa de cada apelido cria a chamada e aceita quem pedir.
async function pessoa(nome, apelido, n, chamada = true, extra = {}) {
  let sala = apelido;
  if (!apelido.startsWith('g-')) {
    if (!codigos.has(apelido)) codigos.set(apelido, (await (await api('salas', n, nome, {})).json()).codigo);
    sala = codigos.get(apelido);
  }
  const ws = new WebSocket(`ws://${base}/ws`, { origin: `http://${base}` });
  const todas = [];
  const esperando = [];
  ws.on('message', (b) => { const d = JSON.parse(b); todas.push(d); for (const e of [...esperando]) if (e.f(d)) { esperando.splice(esperando.indexOf(e), 1); e.ok(d); } });
  const p = {
    ws, todas, mandar: (d) => ws.send(JSON.stringify(d)),
    receber: (f) => { const ja = todas.find(f); return ja ? Promise.resolve(ja) : new Promise((ok, no) => { esperando.push({ f, ok }); setTimeout(() => no(new Error(`${nome}: não chegou ${f}`)), 3000).unref(); }); },
    // uma ida e volta: tudo que foi mandado antes já foi tratado
    async sincronizar() { const x = Math.random().toString(36); p.mandar({ t: 'chat', texto: x }); await p.receber((d) => d.t === 'chat' && d.msg.texto === x); },
  };
  await once(ws, 'open');
  ws.on('message', (b) => {
    const d = JSON.parse(b);
    if (d.t === 'pedidos' && !extra.manual) for (const x of d.pedidos) p.mandar({ t: 'aceitar', id: x.id });
    if (d.t === 'porta' && !extra.parado) p.mandar({ t: 'pedir' });
  });
  ws.on('close', (c) => { p.codigo = c; });
  p.mandar({ t: 'ola', nome, sala, segredo: segredo(n), convite: extra.convite });
  if (extra.parado) return p;
  p.id = (await p.receber((d) => d.t === 'bem-vindo')).eu;
  if (chamada) { p.mandar({ t: 'entrar' }); await p.receber((d) => d.t === 'entrou'); }
  return p;
}
const api = (caminho, n, nome, corpo, method = corpo ? 'POST' : 'GET') => fetch(`http://${base}/api/${caminho}`, {
  method, body: corpo && JSON.stringify(corpo), headers: { 'content-type': 'application/json', authorization: `Bearer ${segredo(n)}`, 'x-nome': encodeURIComponent(nome) },
});

test('chat e sinais de vídeo chegam só na sala certa', async () => {
  const a = await pessoa('Ana', 'aaa-aaaa-aaa', 1), b = await pessoa('Beto', 'aaa-aaaa-aaa', 2), c = await pessoa('Caio', 'bbb-bbbb-bbb', 3);
  a.mandar({ t: 'chat', texto: 'oi' });
  await b.receber((d) => d.t === 'chat' && d.msg.texto === 'oi');
  a.mandar({ t: 'rtc', para: b.id, dados: { x: 1 } });
  assert.equal((await b.receber((d) => d.t === 'rtc')).de, a.id);
  a.mandar({ t: 'rtc', para: c.id, dados: { x: 1 } });
  await a.sincronizar(); await c.sincronizar();
  assert(!c.todas.some((d) => d.t === 'rtc' || d.msg?.texto === 'oi'));
});

test('só a pessoa dona manda na IA', async () => {
  const dono = await pessoa('Dono', 'ccc-cccc-ccc', 1), outro = await pessoa('Outro', 'ccc-cccc-ccc', 2);
  dono.mandar({ t: 'ia-entrar', nome: 'Nina' });
  await outro.receber((d) => d.ia?.nome === 'Nina');
  outro.mandar({ t: 'ia-ouvir', ligado: true });
  await outro.receber((d) => d.t === 'erro');
  outro.mandar({ t: 'ia-sair' });
  outro.mandar({ t: 'ia-entrar', nome: 'Falsa' });
  await outro.sincronizar(); await dono.sincronizar();
  assert(!dono.todas.some((d) => d.ia?.ouvindo || d.ia?.nome === 'Falsa' || (d.t === 'ia' && !d.ia)));
  dono.ws.close();
  await outro.receber((d) => d.t === 'ia' && d.ia === null);
});

test('a fala só aparece de quem permitiu, e a permissão pode ser retirada', async () => {
  const dono = await pessoa('Dono', 'ddd-dddd-ddd', 1), b = await pessoa('Bia', 'ddd-dddd-ddd', 2);
  dono.mandar({ t: 'ia-entrar', nome: 'Nina' });
  dono.mandar({ t: 'ia-ouvir', ligado: true });
  await b.receber((d) => d.ia?.ouvindo);
  const ouvir = async (texto) => { for (const p of [b, dono]) p.mandar({ t: 'ouviu', membro: b.id, texto }); await dono.sincronizar(); await b.sincronizar(); };
  await ouvir('antes');
  b.mandar({ t: 'escuta', permitir: true }); await b.sincronizar();
  await ouvir('durante');
  b.mandar({ t: 'escuta', permitir: false }); await b.sincronizar();
  await ouvir('depois');
  assert.deepEqual(b.todas.filter((d) => d.t === 'ouviu').map((d) => d.texto), ['durante']);
  dono.mandar({ t: 'ia-ouvir', ligado: false }); dono.mandar({ t: 'ia-ouvir', ligado: true }); await dono.sincronizar();
  assert.equal(dono.todas.filter((d) => d.t === 'membros').at(-1).membros.find((m) => m.id === b.id).escuta, null);
});

test('grupo: só membros entram, convite funciona e a conversa fica guardada', async () => {
  const { id } = await (await api('grupos', 1, 'João', { nome: 'Mesa' })).json();
  assert.equal((await api(`grupos/${id}`, 2, 'Bia')).status, 403);
  const fora = new WebSocket(`ws://${base}/ws`);
  await once(fora, 'open');
  fora.send(JSON.stringify({ t: 'ola', nome: 'Bia', sala: `g-${id}`, segredo: segredo(2) }));
  assert.equal((await once(fora, 'close'))[0], 4003);
  const { convite } = await (await api(`grupos/${id}`, 1, 'João')).json();
  assert.equal((await (await api(`convites/${convite}`, 2, 'Bia')).json()).nome, 'Mesa');
  const j = await pessoa('João', `g-${id}`, 1, false);
  j.mandar({ t: 'chat', texto: 'guardada' }); await j.sincronizar();
  (await pessoa('Bia', `g-${id}`, 2, false, { convite })).ws.close();
  j.ws.close(); await once(j.ws, 'close');
  const b = await pessoa('Bia', `g-${id}`, 2, false); // já é do grupo: não pede de novo  const b = await pessoa('Bia', `g-${id}`, 2, false);
  assert.equal(b.todas[0].chat[0].texto, 'guardada');
  await api(`grupos/${id}/sair`, 2, 'Bia', {});
  await once(b.ws, 'close');
  assert.equal((await api(`grupos/${id}`, 2, 'Bia')).status, 403);
});

test('pedidos malformados e de outros sites não derrubam o servidor', async () => {
  for (const d of ['x', 'null', '[]', '{"t":"ola","nome":"a","segredo":["' + segredo(1) + '"],"sala":["aaa-aaaa-aaa"]}', '{"t":"constructor"}']) {
    const ws = new WebSocket(`ws://${base}/ws`); await once(ws, 'open'); ws.send(d); ws.close(); await once(ws, 'close');
  }
  const ruim = await pessoa('R', 'eee-eeee-eee', 5);
  ruim.mandar({ t: 'ia-entrar', nome: 7 });
  for (const d of [{ t: 'ouviu' }, { t: 'ouviu', membro: ruim.id, texto: 5 }, { t: 'rtc' }, { t: 'chat', texto: {} }]) ruim.mandar(d);
  await ruim.sincronizar();
  const site = new WebSocket(`ws://${base}/ws`, { origin: 'https://outro.site' });
  await assert.rejects(once(site, 'open'));
});

test('a nona pessoa é avisada que a chamada está cheia', async () => {
  for (let i = 1; i <= 8; i++) await pessoa(`P${i}`, 'fff-ffff-fff', i);
  const nove = await pessoa('P9', 'fff-ffff-fff', 9, false);
  nove.mandar({ t: 'entrar' });
  await nove.receber((d) => d.t === 'cheia');
});

test('só entra quem o anfitrião aceita, e quem é removido precisa pedir de novo', async () => {
  const dono = await pessoa('Dono', 'ggg-gggg-ggg', 1, true, { manual: true });
  dono.mandar({ t: 'chat', texto: 'segredo da sala' }); await dono.sincronizar();
  const pedir = async () => {
    const p = await pessoa('Eva', 'ggg-gggg-ggg', 2, false, { parado: true });
    await p.receber((d) => d.t === 'porta');
    const antes = dono.todas.length;
    p.mandar({ t: 'pedir' });
    await dono.receber((d) => d.t === 'pedidos' && dono.todas.indexOf(d) >= antes && d.pedidos.length);
    return { p, id: dono.todas.findLast((d) => d.t === 'pedidos').pedidos[0].id };
  };
  const { p: eva, id } = await pedir();
  // Do lado de fora: não vê nada e não consegue se aceitar nem mandar mensagem.
  eva.mandar({ t: 'aceitar', id }); eva.mandar({ t: 'chat', texto: 'invasão' }); eva.mandar({ t: 'entrar' });
  await dono.sincronizar();
  assert.deepEqual(eva.todas.map((d) => d.t), ['porta']);
  assert(!dono.todas.some((d) => d.msg?.texto === 'invasão'));
  dono.mandar({ t: 'aceitar', id });
  const eu = (await eva.receber((d) => d.t === 'bem-vindo')).eu;
  // Convidado não manda na sala.
  const donoId = dono.id;
  eva.mandar({ t: 'remover', id: donoId }); await eva.sincronizar();
  assert.equal(dono.codigo, undefined);
  dono.mandar({ t: 'remover', id: eu });
  await dono.receber((d) => d.t === 'saiu' && d.id === eu);
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(eva.codigo, 4006);
  for (let i = 0; i < 3; i++) {
    const { p, id: x } = await pedir();
    dono.mandar({ t: 'recusar', id: x });
    await once(p.ws, 'close');
    assert.equal(p.codigo, 4005);
  }
  const chata = await pessoa('Eva', 'ggg-gggg-ggg', 2, false, { parado: true });
  await once(chata.ws, 'close');
  assert.equal(chata.codigo, 4005);
});

test('quem chega pelo link não cria nada no computador do anfitrião', async () => {
  const casa = criarServidor({ arquivo: ':memory:', emCasa: true });
  casa.http.listen(0, '127.0.0.1'); await once(casa.http, 'listening');
  const url = `http://127.0.0.1:${casa.http.address().port}/api/`;
  const cab = { authorization: `Bearer ${segredo(1)}`, 'x-nome': 'Ana', 'content-type': 'application/json' };
  const criar = (extra) => fetch(url + 'salas', { method: 'POST', headers: { ...cab, ...extra } }).then((r) => r.status);
  assert.equal(await criar({}), 200);
  assert.equal(await criar({ 'cf-connecting-ip': '1.2.3.4' }), 403);
  assert.equal((await (await fetch(url + 'config', { headers: { 'cf-connecting-ip': '1.2.3.4' } })).json()).podeCriar, false);
  await casa.fechar();
});

test('chamada que não existe não abre', async () => {
  const p = await pessoa('X', 'g-0123456789abcdef', 1, false, { parado: true });
  await once(p.ws, 'close');
  assert.equal(p.codigo, 4004);
});
