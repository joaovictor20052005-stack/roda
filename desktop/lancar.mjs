// Publica uma versão nova. Quem já tem a Roda instalada recebe o aviso com o botão Atualizar.
// Uso: aumente "version" em desktop/package.json, escreva NOVIDADES.md e rode: npm run lancar
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const raiz = join(import.meta.dirname, '..'), dist = join(raiz, 'dist'), REPO = 'joaovictor20052005-stack/roda-releases';
const gh = (...a) => execFileSync('gh', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
const { version } = JSON.parse(readFileSync(join(raiz, 'desktop', 'package.json'), 'utf8'));
const numero = (v) => v.replace(/^v/, '').split('.').reduce((s, n) => s * 1000 + Number(n), 0);

const novidades = readFileSync(join(raiz, 'NOVIDADES.md'), 'utf8');
if (!novidades.includes(`## Roda ${version}\n`)) throw new Error(`Escreva em NOVIDADES.md o que mudou, com o título "## Roda ${version}".`);
const publicadas = JSON.parse(gh('release', 'list', '-R', REPO, '--json', 'tagName')).map((r) => r.tagName);
const maior = Math.max(0, ...publicadas.map(numero));
if (numero(version) <= maior) throw new Error(`A versão ${version} precisa ser maior que a última publicada. Aumente "version" em desktop/package.json.`);

const arquivos = ['Instalar-Roda.exe', 'Instalar-Roda.exe.blockmap', 'latest.yml'].map((f) => join(dist, f));
if (!process.argv.includes('--ja-montado')) {
  for (const f of arquivos) rmSync(f, { force: true });
  execFileSync(process.execPath, [join(import.meta.dirname, 'montar.mjs')], { stdio: 'inherit' });
}
for (const f of arquivos) if (!existsSync(f)) throw new Error(`Faltou gerar ${f}`);
// O app só aceita o instalador que confere com o latest.yml.
const exe = readFileSync(arquivos[0]), yml = readFileSync(arquivos[2], 'utf8');
if (!yml.includes(`version: ${version}\n`) || !yml.includes(createHash('sha512').update(exe).digest('base64'))) throw new Error('O latest.yml não combina com o instalador. Monte de novo.');

const deste = novidades.slice(novidades.indexOf(`## Roda ${version}\n`)).split(/\n(?=## Roda )/)[0].trim();
const notas = join(tmpdir(), `roda-notas-${process.pid}.md`);
writeFileSync(notas, `${deste}

### Como instalar
Já tem a Roda 0.2.0 ou mais nova? Abra o app e clique em **Atualizar**. Se não, baixe **Instalar-Roda.exe** abaixo e dê dois cliques.
Se aparecer "O Windows protegeu o computador", clique em **Mais informações › Executar assim mesmo**. O instalador não tem assinatura digital.

SHA-256 do instalador: \`${createHash('sha256').update(exe).digest('hex')}\`

Código e detalhes: https://github.com/joaovictor20052005-stack/roda
`);
// Primeiro como rascunho: o aviso só aparece para as pessoas quando os três arquivos já subiram.
gh('release', 'create', `v${version}`, ...arquivos, '-R', REPO, '-t', `Roda ${version}`, '-F', notas, '--draft');
gh('release', 'edit', `v${version}`, '-R', REPO, '--draft=false', '--latest');
rmSync(notas);
console.log(`Publicada: https://github.com/${REPO}/releases/tag/v${version}`);
