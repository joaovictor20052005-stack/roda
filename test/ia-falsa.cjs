// Faz o papel do programa da IA: uma cena de RPG que toca um som de 2000 Hz.
const { app, BrowserWindow } = require('electron');
app.setPath('userData', process.env.RODA_PERFIL);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.whenReady().then(() => {
  const w = new BrowserWindow({ width: 900, height: 640, autoHideMenuBar: true, show: false, webPreferences: { backgroundThrottling: false } });
  w.loadFile(require('node:path').join(__dirname, 'ia-falsa.html'));
  w.once('ready-to-show', () => { w.showInactive(); console.log('pronta'); });
});
