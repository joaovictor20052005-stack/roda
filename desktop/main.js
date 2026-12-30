import { app, BrowserWindow, desktopCapturer, dialog, ipcMain, Menu, session, shell, utilityProcess } from 'electron';
import { once } from 'node:events';
import { join } from 'node:path';
import { criarServidor } from '../server/index.js';
import { criarTunel } from './link.js';
import { criarAtualizador } from './atualizar.js';

const aqui = import.meta.dirname;
if (process.env.RODA_PERFIL) app.setPath('userData', process.env.RODA_PERFIL);
// Uma Roda só por vez: a segunda apenas mostra a primeira.
if (!app.requestSingleInstanceLock()) app.exit();
app.on('second-instance', () => { if (janela?.isMinimized()) janela.restore(); janela?.focus(); });

// Só para os testes: usa um servidor que já está ligado.
const servidorDeTeste = !app.isPackaged && process.env.RODA_SERVIDOR;
let janela, ouvido, endereco, servidor, tunel, atualizador;
let escolhendoIa = false;

// O servidor só atende este computador; quem é de fora chega pelo link.
async function ligarServidor() {
  if (servidorDeTeste) return void (endereco = servidorDeTeste);
  servidor = criarServidor({ arquivo: join(app.getPath('userData'), 'roda.db'), emCasa: true });
  const primeira = Number(process.env.RODA_PORTA) || 47100;
  for (let porta = primeira; ; porta++) {
    try {
      servidor.http.listen(porta, '127.0.0.1');
      await once(servidor.http, 'listening');
      endereco = `http://localhost:${porta}`;
      break;
    } catch (e) { if (e.code !== 'EADDRINUSE' || porta > primeira + 20) throw e; }
  }
  const programa = app.isPackaged ? join(process.resourcesPath, 'cloudflared.exe') : join(aqui, 'link', 'cloudflared.exe');
  tunel = criarTunel({
    programa, configuracao: join(app.getPath('userData'), 'link.yml'), porta: new URL(endereco).port,
    aoMudar: (url) => { if (janela && !janela.isDestroyed()) janela.webContents.send('link-mudou', url); },
  });
}

const origem = () => new URL(endereco).origin;
// Só a página do servidor escolhido usa o que o desktop oferece.
const daRoda = (f) => (ev, ...args) => {
  if (ev.sender !== janela?.webContents || ev.senderFrame !== ev.sender.mainFrame || new URL(ev.senderFrame.url).origin !== origem())
    throw new Error('origem não permitida');
  return f(...args);
};
ipcMain.handle('link', daRoda(() => tunel?.ligar() ?? null));
ipcMain.handle('chamar-atencao', daRoda(() => { if (!janela.isFocused()) janela.flashFrame(true); }));
ipcMain.handle('abrir-no-navegador', daRoda((v) => {
  const url = new URL(v);
  if (url.protocol === 'https:' && url.hostname.endsWith('.trycloudflare.com')) shell.openExternal(url.href);
}));
ipcMain.handle('vai-escolher-ia', daRoda(() => { escolhendoIa = true; }));
ipcMain.handle('atualizacao', daRoda(() => atualizador?.estado() ?? null));
ipcMain.handle('baixar-atualizacao', daRoda(() => atualizador?.baixar()));
ipcMain.handle('instalar-atualizacao', daRoda(() => atualizador?.instalar()));
ipcMain.handle('transcrever', daRoda((audio) => transcrever(audio)));


const esperas = new Map();
let proximo = 0;
function transcrever(audio) {
  if (!(audio instanceof Float32Array) || audio.length > 16000 * 30) return { erro: 'Áudio inválido.' };
  if (!ouvido) {
    const p = utilityProcess.fork(join(aqui, 'ouvido.js'), [join(app.getPath('userData'), 'modelos')], { serviceName: 'Roda - transcrição' });
    p.on('message', ({ id, ...r }) => { esperas.get(id)?.(r); esperas.delete(id); });
    p.on('exit', () => {
      ouvido = null;
      for (const f of esperas.values()) f({ erro: 'A transcrição parou. Ela volta na próxima fala.' });
      esperas.clear();
    });
    ouvido = p;
  }
  return new Promise((r) => { esperas.set(++proximo, r); ouvido.postMessage({ id: proximo, audio }); });
}

async function abrirPagina() {
  try { await janela.loadURL(endereco); } catch (e) {
    if (!janela.isDestroyed()) dialog.showErrorBox('Não consegui abrir a Roda', e.message);
  }
}

const NOME_DE_IA = /claude|chatgpt|gemini|copilot|deepseek|perplexity|grok|meta ai/i;
// Pergunta qual tela ou janela mostrar. Para a IA, só janelas, com as que parecem ser de IA primeiro.
async function escolherTela(paraIa) {
  const minha = janela.getMediaSourceId();
  const fontes = (await desktopCapturer.getSources({ types: paraIa ? ['window'] : ['screen', 'window'], thumbnailSize: { width: 1, height: 1 } }))
    .filter((f) => !paraIa || f.id !== minha);
  if (paraIa) fontes.sort((a, b) => NOME_DE_IA.test(b.name) - NOME_DE_IA.test(a.name));
  return new Promise((resolver) => {
    let escolhida = null;
    Menu.buildFromTemplate([
      { label: paraIa ? 'Qual é a janela da sua IA?' : 'O que você quer mostrar?', enabled: false },
      ...fontes.map((f) => ({ label: f.name.replaceAll('&', '&&').slice(0, 70), click: () => { escolhida = f; } })),
    ]).popup({ window: janela, callback: () => setTimeout(() => resolver(escolhida)) });
  });
}

function criarJanela() {
  janela = new BrowserWindow({
    width: 1280, height: 820, minWidth: 420, minHeight: 560, title: 'Roda', backgroundColor: '#0e0e0e',
    webPreferences: { preload: join(aqui, 'preload.cjs'), backgroundThrottling: false },
  });
  const { webContents } = janela;
  webContents.setWindowOpenHandler(({ url }) => {
    // Os atalhos das IAs abrem no navegador da pessoa, onde ela já tem a conta aberta.
    if (['https://claude.ai/', 'https://chatgpt.com/', 'https://gemini.google.com/'].includes(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  webContents.on('will-navigate', (ev, url) => { if (new URL(url).origin !== origem()) ev.preventDefault(); });
  janela.on('focus', () => janela.flashFrame(false));
  janela.on('closed', () => app.quit());
  abrirPagina();
}

app.whenReady().then(async () => {
  try { await ligarServidor(); } catch (e) {
    dialog.showErrorBox('A Roda não conseguiu começar', e.message);
    return app.quit();
  }
  const permitido = (url) => { try { return new URL(url).origin === origem(); } catch { return false; } };
  const permissoes = ['media', 'display-capture', 'clipboard-sanitized-write'];
  session.defaultSession.setPermissionRequestHandler((wc, p, ok) => ok(permissoes.includes(p) && permitido(wc.getURL())));
  session.defaultSession.setPermissionCheckHandler((_wc, p, o) => permissoes.includes(p) && permitido(o));
  session.defaultSession.setDisplayMediaRequestHandler(async (_pedido, responder) => {
    const paraIa = escolhendoIa;
    escolhendoIa = false;
    const fonte = await escolherTela(paraIa);
    // 'loopbackWithoutChrome' é o som do computador menos o da própria Roda. Com 'loopback'
    // as vozes da chamada voltariam como eco. O nome não está na documentação do Electron:
    // ao trocar de versão, rode test/e2e-ia.mjs, que confere isso.
    try { responder(fonte ? { video: fonte, ...(paraIa && { audio: 'loopbackWithoutChrome' }) } : {}); } catch { /* sem escolha: o pedido é negado */ }
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Roda', submenu: [{ label: 'Recarregar', role: 'reload' }, { type: 'separator' }, { label: 'Sair', role: 'quit' }] },
    { label: 'Editar', submenu: [{ label: 'Recortar', role: 'cut' }, { label: 'Copiar', role: 'copy' }, { label: 'Colar', role: 'paste' }, { label: 'Selecionar tudo', role: 'selectAll' }] },
  ]));
  criarJanela();
  atualizador = criarAtualizador({ aoMudar: (e) => { if (!janela.isDestroyed()) janela.webContents.send('atualizacao-mudou', e); } });
});
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => tunel?.fechar());
