# Bibliotecas de terceiros

A Roda usa os programas e bibliotecas abaixo. Cada um continua sob a sua própria licença.

| Biblioteca | Para que serve | Licença |
|---|---|---|
| [Electron](https://github.com/electron/electron) | Base do app para Windows | MIT |
| [Express](https://github.com/expressjs/express) | Servidor HTTP | MIT |
| [ws](https://github.com/websockets/ws) | WebSocket | MIT |
| [Transformers.js](https://github.com/huggingface/transformers.js) | Roda o Whisper no computador | Apache 2.0 |
| [ONNX Runtime](https://github.com/microsoft/onnxruntime) | Executa o modelo de voz | MIT |
| [sharp](https://github.com/lovell/sharp) e libvips | Dependência do Transformers.js | Apache 2.0 e LGPL 3.0 ou mais nova |
| [cloudflared](https://github.com/cloudflare/cloudflared) (Cloudflare) | Cria o link pela internet | Apache 2.0 (cópia em `desktop/recursos/LICENCA-cloudflared.txt`) |
| [electron-updater](https://github.com/electron-userland/electron-builder) | Atualização automática | MIT |
| [electron-builder](https://github.com/electron-userland/electron-builder) | Gera o instalador (só para compilar) | MIT |
| [Playwright](https://github.com/microsoft/playwright) | Testes automáticos (só para desenvolver) | Apache 2.0 |

O modelo Whisper (OpenAI) é baixado do Hugging Face na primeira vez que "Ouvir a conversa" é ligado.
O uso dos links segue os termos da Cloudflare.
