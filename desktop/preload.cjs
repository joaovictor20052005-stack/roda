const { contextBridge, ipcRenderer } = require('electron');
let atual = null, avisar = null;
ipcRenderer.on('link-mudou', (_ev, url) => { atual = url; avisar?.(url); });
contextBridge.exposeInMainWorld('rodaDesktop', {
  vaiEscolherIa: () => ipcRenderer.invoke('vai-escolher-ia'),
  transcrever: (audio) => ipcRenderer.invoke('transcrever', audio),
  link: async () => (atual = await ipcRenderer.invoke('link')),
  linkAtual: () => atual,
  aoMudarLink: (f) => { avisar = f; },
  atualizacao: () => ipcRenderer.invoke('atualizacao'),
  aoMudarAtualizacao: (f) => { ipcRenderer.on('atualizacao-mudou', (_ev, e) => f(e)); },
  baixarAtualizacao: () => ipcRenderer.invoke('baixar-atualizacao'),
  instalarAtualizacao: () => ipcRenderer.invoke('instalar-atualizacao'),
  chamarAtencao: () => ipcRenderer.invoke('chamar-atencao'),
  abrirNoNavegador: (url) => ipcRenderer.invoke('abrir-no-navegador', url),
});
