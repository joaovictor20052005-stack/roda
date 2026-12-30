// Gera o instalador do Windows em dist/. Uso: npm --prefix desktop run instalador
import { build, Platform } from 'electron-builder';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';

const aqui = import.meta.dirname, raiz = join(aqui, '..'), dist = process.env.RODA_TESTE_SAIDA ?? join(raiz, 'dist'), pacote = join(dist, `preparo-${process.pid}`);
const tunel = join(aqui, 'link', 'cloudflared.exe');
if (!existsSync(tunel)) throw new Error('Falta desktop/link/cloudflared.exe. Baixe cloudflared-windows-amd64.exe em github.com/cloudflare/cloudflared/releases e salve com esse nome.');

rmSync(pacote, { recursive: true, force: true });
mkdirSync(join(pacote, 'desktop'), { recursive: true });
for (const p of ['server', 'public']) cpSync(join(raiz, p), join(pacote, p), { recursive: true });
for (const f of ['main.js', 'link.js', 'atualizar.js', 'ouvido.js', 'preload.cjs']) cpSync(join(aqui, f), join(pacote, 'desktop', f));

// Leva só as bibliotecas que o app usa ao rodar. onnxruntime-web é a versão para páginas: não entra.
const levadas = new Set();
function levar(nome, de) {
  let pasta = null;
  for (let d = de; ; d = dirname(d)) {
    const c = join(d, 'node_modules', nome);
    if (existsSync(join(c, 'package.json'))) { pasta = c; break; }
    if (dirname(d) === d) return false;
  }
  if (levadas.has(pasta)) return true;
  levadas.add(pasta);
  const base = pasta.startsWith(join(aqui, 'node_modules')) ? aqui : raiz;
  cpSync(pasta, join(pacote, relative(base, pasta)), {
    recursive: true,
    filter: (f) => !/[\\/]bin[\\/]napi-v\d+[\\/](darwin|linux|win32[\\/]arm64)/.test(f) && !f.endsWith('.map'),
  });
  const j = JSON.parse(readFileSync(join(pasta, 'package.json'), 'utf8'));
  for (const n of Object.keys({ ...j.dependencies, ...j.optionalDependencies })) {
    if (n === 'onnxruntime-web') continue;
    if (!levar(n, pasta) && j.dependencies?.[n] && !j.optionalDependencies?.[n]) throw new Error(`Falta ${n}, usado por ${nome}`);
  }
  return true;
}
// Só para test/e2e-atualizar.mjs: outro nome e outro endereço, para não mexer na Roda instalada.
const teste = process.env.RODA_TESTE_ENDERECO;
const nome = teste ? 'Roda Teste' : 'Roda';
const daRaiz = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8'));
const doApp = JSON.parse(readFileSync(join(aqui, 'package.json'), 'utf8'));
for (const n of Object.keys(daRaiz.dependencies)) levar(n, raiz);
for (const n of Object.keys(doApp.dependencies)) levar(n, aqui);
writeFileSync(join(pacote, 'package.json'), JSON.stringify({
  name: teste ? 'roda-teste' : 'roda', productName: nome, version: process.env.RODA_TESTE_VERSAO ?? doApp.version, type: 'module', main: 'desktop/main.js',
  description: 'Roda - chamadas com amigos e a sua IA', author: 'Roda',
}, null, 2));

const electron = createRequire(import.meta.url)('electron/package.json').version;
await build({
  targets: Platform.WINDOWS.createTarget(process.argv.includes('--pasta') ? 'dir' : 'nsis'),
  publish: 'never', // quem publica é lancar.mjs
  projectDir: pacote,
  config: {
    appId: teste ? 'app.roda.teste' : 'app.roda.desktop', productName: nome, electronVersion: electron,
    electronDist: join(aqui, 'node_modules', 'electron', 'dist'),
    directories: { output: dist },
    // Daqui saem o latest.yml e o endereço onde o app procura versões novas.
    publish: teste ? { provider: 'generic', url: teste } : { provider: 'github', owner: 'joaovictor20052005-stack', repo: 'roda-releases' },
    beforeBuild: async () => false, // as bibliotecas já foram separadas acima
    files: ['**/*', { from: join(pacote, 'node_modules'), to: 'node_modules' }],
    asarUnpack: ['**/onnxruntime-node/**', '**/@img/**', '**/sharp/**'],
    electronLanguages: ['pt-BR', 'en-US'],
    extraResources: [
      { from: tunel, to: 'cloudflared.exe' },
      { from: join(aqui, 'recursos', 'LICENCA-cloudflared.txt'), to: 'LICENCA-cloudflared.txt' },
    ],
    win: { icon: join(aqui, 'recursos', 'icone.png') },
    nsis: { include: join(aqui, 'recursos', 'instalador.nsh'), artifactName: 'Instalar-Roda.exe', oneClick: true, perMachine: false, language: '1046', installerLanguages: ['pt_BR'], deleteAppDataOnUninstall: false },
  },
});
rmSync(pacote, { recursive: true, force: true });
