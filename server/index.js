import express from 'express';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { WebSocketServer } from 'ws';
import { abrirBanco, idDoUsuario } from './db.js';
import { criarSalas } from './salas.js';

const raiz = fileURLToPath(new URL('..', import.meta.url));

// `emCasa`: o servidor roda no computador de quem cria as chamadas. Quem chega pelo link
// participa, mas não cria chamadas nem grupos no computador dessa pessoa.
export function criarServidor({ arquivo = join(raiz, 'data', 'roda.db'), emCasa = false } = {}) {
  const db = abrirBanco(arquivo);
  const salas = criarSalas(db);
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy':
        "default-src 'self'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self' wss://*.trycloudflare.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    });
    next();
  });
  app.use(express.json({ limit: '10kb' }));

  const quem = (req, res, next) => {
    const segredo = /^Bearer ([\w-]{32,100})$/.exec(req.get('authorization') ?? '')?.[1];
    const nome = limpar(decodificar(req.get('x-nome')), 40);
    if (!segredo || !nome) return res.status(401).json({ erro: 'Diga seu nome para continuar.' });
    req.usuario = idDoUsuario(segredo);
    req.nome = nome;
    next();
  };
  // A Cloudflare sempre acrescenta esse cabeçalho ao que vem de fora, e ninguém consegue tirá-lo.
  const daCasa = (req) => !emCasa || (!req.get('cf-connecting-ip') && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.get('host') ?? ''));
  const podeCriar = (req, res, next) => {
    if (!daCasa(req)) return res.status(403).json({ erro: 'Para criar a sua própria chamada, use o app da Roda no seu computador.' });
    db.salvarUsuario(req.usuario, req.nome);
    next();
  };

  app.get('/api/config', (req, res) => {
    const ice = [{ urls: process.env.STUN_URL || 'stun:stun.l.google.com:19302' }];
    if (process.env.TURN_URL) {
      ice.push({
        urls: process.env.TURN_URL.split(','),
        username: process.env.TURN_USER,
        credential: process.env.TURN_PASS,
      });
    }
    res.json({ iceServers: ice, podeCriar: daCasa(req) });
  });
  app.post('/api/salas', quem, podeCriar, (req, res) => res.json({ codigo: db.criarSala(req.usuario) }));
  app.get('/api/grupos', quem, (req, res) => res.json(db.meusGrupos(req.usuario)));
  app.post('/api/grupos', quem, podeCriar, (req, res) => {
    const nome = limpar(req.body?.nome, 60);
    if (!nome) return res.status(400).json({ erro: 'Dê um nome para o grupo.' });
    res.json({ id: db.criarGrupo(nome, req.usuario).id });
  });
  app.get('/api/grupos/:id', quem, (req, res) => {
    if (!db.ehMembro(req.params.id, req.usuario))
      return res.status(403).json({ erro: 'Você não participa deste grupo. Peça o link de convite.' });
    const g = db.grupo(req.params.id);
    res.json({ id: g.id, nome: g.nome, convite: g.convite, membros: db.membros(g.id) });
  });
  app.post('/api/grupos/:id/sair', quem, (req, res) => {
    const { id } = req.params;
    // Sem quem criou, ninguém mais poderia aceitar pessoas: o grupo acaba.
    if (db.grupo(id)?.dono === req.usuario) {
      db.apagarGrupo(id);
      salas.encerrar(`g-${id}`);
    } else {
      db.sairDoGrupo(id, req.usuario);
      salas.expulsar(`g-${id}`, req.usuario);
    }
    res.json({ ok: true });
  });
  app.get('/api/convites/:c', (req, res) => {
    const g = db.grupoPorConvite(req.params.c);
    if (!g) return res.status(404).json({ erro: 'Este convite não existe.' });
    res.json({ id: g.id, nome: g.nome });
  });

  app.use(express.static(join(raiz, 'public')));
  app.get(['/s/:x', '/g/:x', '/convite/:x'], (_req, res) =>
    res.sendFile('index.html', { root: join(raiz, 'public') }));
  app.use((_req, res) => res.status(404).json({ erro: 'Página não encontrada.' }));

  const http = createServer(app);
  const wss = new WebSocketServer({
    server: http,
    path: '/ws',
    maxPayload: 256 * 1024,
    // Só páginas deste mesmo endereço, ou o app de outra pessoa (que abre a própria tela em localhost).
    verifyClient: ({ origin, req }) => {
      if (wss.clients.size >= 100) return false;
      if (!origin) return true;
      try { const o = new URL(origin); return o.host === req.headers.host || o.hostname === 'localhost'; } catch { return false; }
    },
  });
  wss.on('connection', salas.conectar);
  const pulso = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.vivo === false) ws.terminate();
      else { ws.vivo = false; ws.ping(); }
    }
  }, 20_000);

  return {
    http,
    async fechar() {
      clearInterval(pulso);
      for (const ws of wss.clients) ws.terminate();
      http.closeAllConnections();
      await new Promise((r) => http.close(r));
      db.fechar();
    },
  };
}

const decodificar = (v) => { try { return decodeURIComponent(v ?? ''); } catch { return ''; } };
export const limpar = (v, max) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, max) : '';

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const porta = Number(process.env.PORT) || 3000;
  const { http } = criarServidor({ arquivo: process.env.RODA_DB || undefined });
  http.listen(porta, () => console.log(`Roda no ar: http://localhost:${porta}`));
}
