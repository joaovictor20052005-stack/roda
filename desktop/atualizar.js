// Procura versões novas em github.com/joaovictor20052005-stack/roda-releases e instala quando a pessoa pede.
import { app } from 'electron';
import pacote from 'electron-updater';

export function criarAtualizador({ aoMudar }) {
  let estado = null; // { fase: 'tem' | 'baixando' | 'pronta' | 'erro', versao, por }
  if (!app.isPackaged) return { estado: () => null, baixar() {}, instalar() {} }; // pelo código não há o que atualizar
  const { autoUpdater } = pacote;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true; // baixou e fechou a Roda: a versão nova entra sozinha
  const mudar = (novo) => { estado = novo && { ...estado, ...novo }; aoMudar(estado); };
  const baixandoOuPronta = () => ['baixando', 'pronta'].includes(estado?.fase);

  autoUpdater.on('update-available', ({ version }) => { if (!baixandoOuPronta()) mudar({ fase: 'tem', versao: version, por: 0 }); });
  autoUpdater.on('download-progress', ({ percent }) => {
    const por = Math.floor(percent);
    if (estado?.fase === 'baixando' && por !== estado.por) mudar({ por });
  });
  autoUpdater.on('update-downloaded', () => mudar({ fase: 'pronta' }));
  autoUpdater.on('error', (e) => console.warn('Atualização:', e?.message)); // sem internet: segue como está

  const procurar = () => { if (!baixandoOuPronta()) autoUpdater.checkForUpdates().catch(() => {}); };
  setTimeout(procurar, 3000);
  setInterval(procurar, 4 * 60 * 60_000);
  return {
    estado: () => estado,
    baixar() {
      if (!estado || baixandoOuPronta()) return;
      mudar({ fase: 'baixando', por: 0 });
      autoUpdater.downloadUpdate().catch(() => mudar({ fase: 'erro' }));
    },
    instalar() { if (estado?.fase === 'pronta') autoUpdater.quitAndInstall(false, true); },
  };
}
