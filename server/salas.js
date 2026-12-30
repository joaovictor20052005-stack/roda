import { randomUUID } from 'node:crypto';
import { idDoUsuario } from './db.js';

const LIMITE_NA_CHAMADA = 8; // cada pessoa manda vídeo direto para todas as outras
const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export function criarSalas(db) {
  const salas = new Map();
  const portas = new Map(); // quem já foi aceito ou recusado em cada sala, mesmo que ela esvazie

  const enviar = (m, msg) => m.ws.readyState === 1 && m.ws.send(JSON.stringify(msg));
  const todos = (sala, msg, exceto) => {
    const s = JSON.stringify(msg);
    for (const m of sala.membros.values()) if (m !== exceto && m.ws.readyState === 1) m.ws.send(s);
  };
  const publico = (m) => ({
    id: m.id, nome: m.nome, naChamada: m.naChamada, mic: m.mic, cam: m.cam, tela: m.tela, escuta: m.escuta, anfitriao: m.anfitriao,
  });
  const iaPublica = (sala) => sala.ia && {
    dono: sala.ia.dono, nome: sala.ia.nome, ouvindo: sala.ia.ouvindo,
  };
  const avisarIa = (sala) => todos(sala, { t: 'ia', ia: iaPublica(sala) });

  function guardarNoChat(sala, msg) {
    if (sala.grupo) db.guardarMensagem(sala.grupo, msg);
    else {
      sala.chat.push(msg);
      if (sala.chat.length > 200) sala.chat.shift();
    }
    todos(sala, { t: 'chat', msg });
  }

  function tirarIa(sala) {
    if (!sala.ia) return;
    sala.ia = null;
    for (const m of sala.membros.values()) m.escuta = null;
    avisarIa(sala);
  }

  const anfitrioes = (sala) => [...sala.membros.values()].filter((m) => m.anfitriao);
  const pedidos = (sala) => [...sala.porta.values()].filter((c) => c.pediu).map((c) => ({ id: c.id, nome: c.nome }));
  const avisarPedidos = (sala) => { for (const m of anfitrioes(sala)) enviar(m, { t: 'pedidos', pedidos: pedidos(sala) }); };
  const soAnfitriao = (f) => (sala, m, d) => m.anfitriao && f(sala, m, d);

  function receber(sala, { id, ws, usuario, nome }) {
    const membro = { id, ws, usuario, nome, anfitriao: usuario === sala.dono, naChamada: false, mic: false, cam: false, tela: false, escuta: null };
    sala.membros.set(id, membro);
    enviar(membro, {
      t: 'bem-vindo', eu: id, membros: [...sala.membros.values()].map(publico),
      chat: sala.grupo ? db.mensagens(sala.grupo) : sala.chat, ia: iaPublica(sala),
      pedidos: membro.anfitriao ? pedidos(sala) : [],
    });
    todos(sala, { t: 'membro', membro: publico(membro) }, membro);
    return membro;
  }

  const acoes = {
    aceitar: soAnfitriao((sala, _m, d) => {
      const c = sala.porta.get(d.id);
      if (!c?.pediu) return;
      if (sala.grupo) {
        db.salvarUsuario(c.usuario, c.nome);
        db.entrarNoGrupo(sala.grupo, c.usuario);
      } else sala.regras.aceitos.add(c.usuario);
      sala.porta.delete(c.id);
      c.aoEntrar(receber(sala, c));
      avisarPedidos(sala);
    }),
    recusar: soAnfitriao((sala, _m, d) => {
      const c = sala.porta.get(d.id);
      if (!c?.pediu) return;
      sala.regras.recusas.set(c.usuario, (sala.regras.recusas.get(c.usuario) ?? 0) + 1);
      c.ws.close(4005, 'pedido recusado');
    }),
    // Quem é removido só volta se pedir de novo e for aceito.
    remover: soAnfitriao((sala, _m, d) => {
      const alvo = sala.membros.get(d.id);
      if (!alvo || alvo.anfitriao) return;
      if (sala.grupo) db.sairDoGrupo(sala.grupo, alvo.usuario);
      sala.regras.aceitos.delete(alvo.usuario);
      for (const x of [...sala.membros.values()]) if (x.usuario === alvo.usuario) tirar(sala, x, 4006, 'removido');
    }),
    entrar(sala, m) {
      if (m.naChamada) return;
      if ([...sala.membros.values()].filter((x) => x.naChamada).length >= LIMITE_NA_CHAMADA)
        return enviar(m, { t: 'cheia', erro: `A chamada já tem ${LIMITE_NA_CHAMADA} pessoas, que é o máximo.` });
      m.naChamada = true;
      enviar(m, { t: 'entrou' });
      todos(sala, { t: 'membro', membro: publico(m) });
    },
    sair(sala, m) {
      if (sala.ia?.dono === m.id) tirarIa(sala);
      m.naChamada = m.mic = m.cam = m.tela = false;
      m.escuta = null;
      todos(sala, { t: 'membro', membro: publico(m) });
    },
    estado(sala, m, d) {
      m.mic = !!d.mic; m.cam = !!d.cam; m.tela = !!d.tela;
      todos(sala, { t: 'membro', membro: publico(m) });
    },
    rtc(sala, m, d) {
      const alvo = sala.membros.get(d.para);
      if (alvo?.naChamada && m.naChamada) enviar(alvo, { t: 'rtc', de: m.id, dados: d.dados });
    },
    chat(sala, m, d) {
      const t = texto(d.texto, 2000);
      if (t) guardarNoChat(sala, { nome: m.nome, tipo: 'pessoa', texto: t, hora: Date.now() });
    },
    'ia-entrar'(sala, m, d) {
      if (!m.naChamada) return;
      if (sala.ia && sala.ia.dono !== m.id)
        return enviar(m, { t: 'erro', erro: 'Já tem uma IA nesta chamada. Peça para a pessoa dona tirá-la primeiro.' });
      sala.ia = { dono: m.id, nome: texto(d.nome, 30) || 'IA', ouvindo: false };
      avisarIa(sala);
    },
    'ia-sair'(sala, m) { if (sala.ia?.dono === m.id) tirarIa(sala); },
    // Uma fala que virou texto no computador da pessoa dona da IA.
    ouviu(sala, m, d) {
      const quem = sala.membros.get(d.membro);
      if (sala.ia?.dono === m.id && sala.ia.ouvindo && quem?.escuta === true && texto(d.texto, 1))
        todos(sala, { t: 'ouviu', nome: quem.nome, texto: texto(d.texto, 2000), hora: Date.now() });
    },
    'ia-ouvir'(sala, m, d) {
      if (sala.ia?.dono !== m.id) return enviar(m, { t: 'erro', erro: 'Só a pessoa dona da IA pode comandá-la.' });
      sala.ia.ouvindo = !!d.ligado;
      // Cada vez que a escuta liga, todo mundo precisa autorizar de novo.
      for (const x of sala.membros.values()) x.escuta = sala.ia.ouvindo && x === m ? true : null;
      todos(sala, { t: 'membros', membros: [...sala.membros.values()].map(publico) });
      avisarIa(sala);
    },
    escuta(sala, m, d) {
      if (!sala.ia?.ouvindo || !m.naChamada) return;
      m.escuta = !!d.permitir;
      todos(sala, { t: 'membro', membro: publico(m) });
    },
  };

  // Tira na hora, sem esperar a outra ponta confirmar que desligou.
  function tirar(sala, m, codigo, motivo) {
    if (!sala.membros.delete(m.id)) return;
    if (codigo) m.ws.close(codigo, motivo);
    if (sala.ia?.dono === m.id) tirarIa(sala);
    todos(sala, { t: 'saiu', id: m.id });
  }

  function conectar(ws) {
    let sala, membro, candidato;
    let folga = 200;
    let ultima = Date.now();
    ws.vivo = true;
    ws.on('pong', () => { ws.vivo = true; });
    ws.on('error', () => {});
    ws.on('message', (bruto) => {
      const agora = Date.now();
      folga = Math.min(200, folga + ((agora - ultima) / 1000) * 50) - 1;
      ultima = agora;
      if (folga < 0) return ws.close(4008, 'mensagens demais');
      let d;
      try { d = JSON.parse(bruto); } catch { return; }
      if (!d || typeof d !== 'object') return;
      if (membro && !sala.membros.has(membro.id)) return; // já foi tirado
      if (candidato && !membro) {
        if (d.t !== 'pedir' || candidato.pediu) return;
        if (pedidos(sala).length >= 20) return ws.close(4005, 'pedidos demais');
        candidato.pediu = true;
        return avisarPedidos(sala);
      }
      if (membro) return Object.hasOwn(acoes, d.t) ? void acoes[d.t](sala, membro, d) : undefined;

      const nome = texto(d.nome, 40);
      if (d.t !== 'ola' || !nome || typeof d.segredo !== 'string' || typeof d.sala !== 'string' || !/^[\w-]{32,100}$/.test(d.segredo) || !/^(g-[0-9a-f]{16}|[a-z]{3}-[a-z]{4}-[a-z]{3})$/.test(d.sala))
        return ws.close(4000, 'pedido inválido');
      const usuario = idDoUsuario(d.segredo);
      const grupo = d.sala.startsWith('g-') ? d.sala.slice(2) : null;
      const g = grupo && db.grupo(grupo);
      const dono = grupo ? g?.dono : db.donoDaSala(d.sala);
      if (!dono) return ws.close(4004, 'não existe');
      let regras = portas.get(d.sala);
      if (!regras) portas.set(d.sala, (regras = { aceitos: new Set(), recusas: new Map() }));
      const pode = grupo ? db.ehMembro(grupo, usuario) : usuario === dono || regras.aceitos.has(usuario);
      if (!pode && grupo && d.convite !== g.convite) return ws.close(4003, 'fora do grupo');
      if (!pode && regras.recusas.get(usuario) >= 3) return ws.close(4005, 'pedido recusado');
      sala = salas.get(d.sala);
      if (!sala) salas.set(d.sala, (sala = { id: d.sala, grupo, dono, regras, membros: new Map(), porta: new Map(), chat: [], ia: null }));
      const pessoa = { id: randomUUID(), ws, usuario, nome };
      if (pode) {
        if (grupo) db.salvarUsuario(usuario, nome);
        membro = receber(sala, pessoa);
      } else {
        // Do lado de fora ninguém vê conversa nem participantes.
        candidato = { ...pessoa, pediu: false, aoEntrar: (m) => { membro = m; } };
        sala.porta.set(candidato.id, candidato);
        enviar(candidato, { t: 'porta', dono: db.nomeDe(dono) });
      }
    });
    ws.on('close', () => {
      if (!sala) return;
      if (membro) tirar(sala, membro);
      else if (sala.porta.delete(candidato.id) && candidato.pediu) avisarPedidos(sala);
      if (!sala.membros.size && !sala.porta.size && salas.get(sala.id) === sala) salas.delete(sala.id);
    });
  }

  return {
    conectar,
    encerrar(id) {
      const sala = salas.get(id);
      for (const x of [...(sala?.membros.values() ?? []), ...(sala?.porta.values() ?? [])]) x.ws.close(4004, 'não existe');
    },
    expulsar(id, usuario) {
      for (const m of salas.get(id)?.membros.values() ?? []) if (m.usuario === usuario) m.ws.close(4003, 'saiu do grupo');
    },
  };
}
