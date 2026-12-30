import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const LETRAS = 'abcdefghijkmnpqrstuvwxyz';
const letras = (n) => Array.from({ length: n }, () => LETRAS[randomInt(LETRAS.length)]).join('');

export const novoCodigoDeSala = () => `${letras(3)}-${letras(4)}-${letras(3)}`;

// O aparelho guarda um segredo; o servidor só guarda o hash dele.
export const idDoUsuario = (segredo) =>
  createHash('sha256').update(segredo).digest('hex').slice(0, 24);

export function abrirBanco(arquivo) {
  if (arquivo !== ':memory:') mkdirSync(dirname(arquivo), { recursive: true });
  const db = new DatabaseSync(arquivo);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS usuarios (id TEXT PRIMARY KEY, nome TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS grupos (
      id TEXT PRIMARY KEY, nome TEXT NOT NULL, convite TEXT UNIQUE NOT NULL,
      dono TEXT NOT NULL REFERENCES usuarios(id), criado INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS membros (
      grupo TEXT NOT NULL REFERENCES grupos(id) ON DELETE CASCADE,
      usuario TEXT NOT NULL REFERENCES usuarios(id), PRIMARY KEY (grupo, usuario));
    CREATE TABLE IF NOT EXISTS mensagens (
      id INTEGER PRIMARY KEY, grupo TEXT NOT NULL REFERENCES grupos(id) ON DELETE CASCADE,
      nome TEXT NOT NULL, tipo TEXT NOT NULL, texto TEXT NOT NULL, hora INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS salas (codigo TEXT PRIMARY KEY, dono TEXT NOT NULL REFERENCES usuarios(id), criado INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS mensagens_grupo ON mensagens (grupo, id);
  `);
  const q = {
    usuario: db.prepare('INSERT INTO usuarios VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET nome = excluded.nome'),
    nome: db.prepare('SELECT nome FROM usuarios WHERE id = ?'),
    novaSala: db.prepare('INSERT INTO salas VALUES (?, ?, ?)'),
    limparSalas: db.prepare('DELETE FROM salas WHERE criado < ?'),
    sala: db.prepare('SELECT dono FROM salas WHERE codigo = ?'),
    apagarGrupo: db.prepare('DELETE FROM grupos WHERE id = ?'),
    grupo: db.prepare('SELECT * FROM grupos WHERE id = ?'),
    convite: db.prepare('SELECT * FROM grupos WHERE convite = ?'),
    novoGrupo: db.prepare('INSERT INTO grupos VALUES (?, ?, ?, ?, ?)'),
    entrar: db.prepare('INSERT OR IGNORE INTO membros VALUES (?, ?)'),
    sair: db.prepare('DELETE FROM membros WHERE grupo = ? AND usuario = ?'),
    ehMembro: db.prepare('SELECT 1 FROM membros WHERE grupo = ? AND usuario = ?'),
    membros: db.prepare('SELECT u.nome FROM membros m JOIN usuarios u ON u.id = m.usuario WHERE m.grupo = ? ORDER BY u.nome'),
    meus: db.prepare(`SELECT g.id, g.nome, (SELECT count(*) FROM membros WHERE grupo = g.id) AS total
      FROM grupos g JOIN membros m ON m.grupo = g.id WHERE m.usuario = ? ORDER BY g.criado DESC`),
    msg: db.prepare('INSERT INTO mensagens (grupo, nome, tipo, texto, hora) VALUES (?, ?, ?, ?, ?)'),
    msgs: db.prepare('SELECT nome, tipo, texto, hora FROM (SELECT * FROM mensagens WHERE grupo = ? ORDER BY id DESC LIMIT 200) ORDER BY id'),
  };
  return {
    salvarUsuario: (id, nome) => q.usuario.run(id, nome),
    nomeDe: (id) => q.nome.get(id)?.nome,
    criarSala(dono) {
      q.limparSalas.run(Date.now() - 30 * 86_400_000);
      const codigo = novoCodigoDeSala();
      q.novaSala.run(codigo, dono, Date.now());
      return codigo;
    },
    donoDaSala: (codigo) => q.sala.get(codigo)?.dono,
    apagarGrupo: (id) => q.apagarGrupo.run(id),
    grupo: (id) => q.grupo.get(id),
    grupoPorConvite: (c) => q.convite.get(c),
    criarGrupo(nome, dono) {
      const id = randomBytes(8).toString('hex');
      q.novoGrupo.run(id, nome, randomBytes(12).toString('base64url'), dono, Date.now());
      q.entrar.run(id, dono);
      return q.grupo.get(id);
    },
    entrarNoGrupo: (g, u) => q.entrar.run(g, u),
    sairDoGrupo: (g, u) => q.sair.run(g, u),
    ehMembro: (g, u) => !!q.ehMembro.get(g, u),
    membros: (g) => q.membros.all(g).map((m) => m.nome),
    meusGrupos: (u) => q.meus.all(u),
    guardarMensagem: (g, m) => q.msg.run(g, m.nome, m.tipo, m.texto, m.hora),
    mensagens: (g) => q.msgs.all(g).map((m) => ({ ...m })),
    fechar: () => db.close(),
  };
}
