// Transforma fala em texto neste computador (Whisper). O áudio não sai daqui.
import { env, pipeline } from '@huggingface/transformers';

env.cacheDir = process.argv[2];
let modelo;
let fila = Promise.resolve();

// O Whisper às vezes "ouve" isto em silêncio ou ruído.
const FANTASMA = /^(?:[\s.…♪]*|[[(].*[\])]|.*amara\.org.*|.*legendas? (?:pela|por).*)$/i;

process.parentPort.on('message', ({ data: { id, audio } }) => {
  fila = fila.then(async () => {
    try {
      modelo ??= await pipeline('automatic-speech-recognition', 'onnx-community/whisper-base', { dtype: 'q8' });
      const { text } = await modelo(audio, { language: 'portuguese', task: 'transcribe' });
      const texto = text.trim();
      process.parentPort.postMessage({ id, texto: FANTASMA.test(texto) ? '' : texto });
    } catch (e) {
      console.error(e);
      process.parentPort.postMessage({ id, erro: `Não consegui transformar a fala em texto: ${e.message}` });
    }
  });
});
