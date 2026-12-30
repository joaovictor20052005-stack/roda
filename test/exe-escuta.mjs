// Confere se a transcrição funciona dentro do Roda.exe. Uso: node test/exe-escuta.mjs caminho\Roda.exe
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron } from 'playwright-core';
import { raiz } from './apoio.mjs';
const env = { ...process.env, RODA_PERFIL: join(tmpdir(), 'roda-escuta'), RODA_PORTA: '47270' };
delete env.ELECTRON_RUN_AS_NODE;
const a = await _electron.launch({ executablePath: process.argv[2], args: ['--mute-audio'], env });
a.process().stderr.on('data', (d) => /error/i.test(d) && console.log(String(d).slice(0, 400)));
const p = await a.firstWindow();
await p.waitForSelector('#tela > *');
const t = Date.now();
const r = await p.evaluate(async (b64) => {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const som = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(bytes.buffer);
  return window.rodaDesktop.transcrever(som.getChannelData(0).slice(0, 16000 * 12));
}, readFileSync(join(raiz, 'test', 'fala.wav')).toString('base64'));
console.log(r, `${Math.round((Date.now() - t) / 1000)} s`);
process.exitCode = r.texto ? 0 : 1;
await a.close();
