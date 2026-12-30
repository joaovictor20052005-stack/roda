<p align="center">
  <img src="desktop/recursos/icone.png" width="110" alt="Ícone da Roda">
</p>

<h1 align="center">Roda</h1>

<p align="center">
  Chamadas de vídeo por link, com grupos e com a <b>sua própria IA</b> dentro da conversa.<br>
  Cada pessoa hospeda a chamada no próprio computador: sem servidor pago e sem chave de API.
</p>

<p align="center">
  <a href="https://github.com/joaovictor20052005-stack/roda-releases/releases/latest/download/Instalar-Roda.exe"><b>⬇️ Baixar para Windows</b></a>
  ·
  <a href="#-o-que-ela-faz">O que ela faz</a>
  ·
  <a href="#%EF%B8%8F-tecnologias">Tecnologias</a>
  ·
  <a href="#-como-rodar-pelo-código">Rodar pelo código</a>
</p>

<p align="center">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-ES%20Modules-f7df1e?logo=javascript&logoColor=black">
  <img alt="HTML5" src="https://img.shields.io/badge/HTML5-e34f26?logo=html5&logoColor=white">
  <img alt="CSS3" src="https://img.shields.io/badge/CSS3-1572b6">
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-Express%205-5fa04e?logo=nodedotjs&logoColor=white">
  <img alt="WebRTC" src="https://img.shields.io/badge/WebRTC-vídeo%20direto-333333?logo=webrtc&logoColor=white">
  <img alt="SQLite" src="https://img.shields.io/badge/SQLite-003b57?logo=sqlite&logoColor=white">
  <img alt="Electron" src="https://img.shields.io/badge/Electron-45-47848f?logo=electron&logoColor=white">
  <img alt="Whisper" src="https://img.shields.io/badge/Whisper-voz%20para%20texto-412991">
  <img alt="Windows" src="https://img.shields.io/badge/Windows-10%2F11-0078d6">
</p>

![A IA de uma pessoa narrando um RPG para todos na chamada](imagens/ia-na-chamada.png)

> 📸 As imagens vêm dos testes automáticos. Os participantes são fictícios, os quadros verdes são câmeras simuladas e a janela da IA é uma cena de teste.

## 💡 Sobre o projeto

A Roda nasceu de um problema real: eu queria jogar RPG com meus amigos e colocar a IA para narrar, mas tudo pedia API ou travava muito.

A ideia, então, foi ter uma chamada de vídeo em que a IA também participa: narrando um RPG, criando cenários ou comentando o que foi escrito no chat.

- **A chamada mora no computador de quem criou.** O app gera um link próprio, e ele só funciona enquanto a Roda está aberta.
- **A IA é a que a pessoa já usa** (Claude, ChatGPT, Gemini ou outra). A janela dela é transmitida para todos, e só a pessoa dona mexe nela.

## ✨ O que ela faz

- 🔗 **Chamada por link:** quem recebe entra pelo navegador, sem instalar nada.
- 🚪 **Só entra quem você aceita:** cada pessoa pede para entrar, e dá para remover alguém a qualquer momento.
- 👥 **Grupos** com nome, sala fixa e conversa guardada.
- 💬 **Chat**, microfone, câmera e **transmissão de tela**.
- 🤖 **Sua IA na chamada:** todos veem a janela e ouvem o som dela. Botões copiam o chat, as novidades ou um pedido para começar um RPG, prontos para colar na IA.
- 👂 **Ouvir a conversa:** com a permissão de cada pessoa, a fala vira texto no próprio computador, e o áudio não é enviado para fora para ser transcrito.
- 🔄 **Atualização automática:** quando existe versão nova, o app avisa na tela inicial. É só clicar em **Atualizar**.
- 📱 **Celular:** a tela se adapta para quem entra pelo navegador do telefone.

| Início | Pessoas na chamada |
|---|---|
| ![Tela inicial](imagens/inicio.png) | ![Lista de pessoas com o botão Remover](imagens/chamada.png) |

| Pedido para entrar | Chat |
|---|---|
| ![Aviso com os botões Aceitar e Recusar](imagens/pedido-para-entrar.png) | ![Chat da chamada](imagens/chat.png) |

| Trazer a IA | Controles de quem trouxe a IA |
|---|---|
| ![Passos para trazer a IA](imagens/trazer-ia.png) | ![Botões para levar a conversa para a IA](imagens/controles-da-ia.png) |

<details>
<summary>📱 Ver no tamanho de um celular</summary>
<p align="center"><img src="imagens/celular.png" width="280" alt="Chamada em tela de celular"></p>
</details>

## 📥 Como instalar e usar

1. Baixe o [**Instalar-Roda.exe**](https://github.com/joaovictor20052005-stack/roda-releases/releases/latest/download/Instalar-Roda.exe) e dê dois cliques.
   > O instalador não tem assinatura digital. Se aparecer "O Windows protegeu o computador", clique em **Mais informações › Executar assim mesmo**.
2. Clique em **Começar uma chamada**, espere o link ficar pronto (de segundos a cerca de 15 minutos, conforme a Cloudflare) e clique em **Copiar link**.
3. Mande para os amigos e aceite cada pedido de entrada.
4. Para trazer a IA, abra ela em uma janela separada, clique na estrela e em **Trazer minha IA**.

> ⚠️ Tudo que estiver na janela da IA aparece para todos, inclusive a lista de conversas antigas. O som transmitido é o de todos os programas do computador, menos o da Roda.

## 🛠️ Tecnologias

| Parte | Ferramenta |
|---|---|
| **Linguagens** | JavaScript (ES Modules, sem framework), HTML5, CSS3, SQL e um pouco de NSIS e Batch |
| **Servidor** | Node.js, Express 5 e WebSocket (`ws`) |
| **Vídeo e voz** | WebRTC em malha: cada pessoa se conecta direto às outras, com STUN |
| **Tela e som** | Screen Capture API e Web Audio API |
| **Banco de dados** | SQLite, pelo módulo `node:sqlite` do próprio Node.js |
| **App para Windows** | Electron 45, com instalador feito em electron-builder (NSIS) |
| **Voz para texto** | Whisper (modelo base) rodando no computador com Transformers.js e ONNX Runtime |
| **Atualizações** | electron-updater, com as versões em [roda-releases](https://github.com/joaovictor20052005-stack/roda-releases) |
| **Link pela internet** | Cloudflare Quick Tunnels (`cloudflared`) |
| **Testes** | `node:test` para o servidor e Playwright para chamadas completas |
| **Ferramentas** | npm, Git, GitHub, GitHub CLI e Claude Code |

### 🎯 Especialidades praticadas

- **Tempo real:** sinalização por WebSocket, conexão entre navegadores e volta automática depois de uma queda
- **Back-end:** API HTTP, banco de dados, salas, grupos e convites
- **Front-end:** interface escrita à mão, adaptada para computador e celular
- **Desktop:** app para Windows, captura de janela e de som, instalador
- **IA no próprio computador:** reconhecimento de voz em português sem serviço externo
- **Segurança:** entrada só com aprovação, segredos guardados como hash, política de conteúdo (CSP) e permissão antes de ouvir alguém
- **Testes automáticos:** várias pessoas simuladas na mesma chamada

## ⚙️ Como funciona

```
quem criou a chamada                              convidados
┌──────────────────────────┐    link https    ┌────────────────┐
│ Roda (Electron)          │◄────────────────►│ navegador      │
│  servidor + SQLite       │    Cloudflare    │ ou app da Roda │
│  janela da IA            │                  │                │
└────────────┬─────────────┘                  └───────┬────────┘
             └────────── vídeo e voz (WebRTC) ────────┘
                         direto entre as pessoas
```

- O chat e os pedidos de entrada passam pelo link. Vídeo e voz vão direto de uma pessoa para a outra.
- Antes de ser aceita, a pessoa não vê chat, nomes nem vídeo.
- Quem chega pelo link não consegue criar chamadas nem grupos no computador de quem hospeda.
- Os grupos e as conversas ficam em `%APPDATA%\Roda\roda.db`.
- O modelo de voz é baixado do Hugging Face só na primeira vez que "Ouvir a conversa" é ligado.

## 🧩 Problemas resolvidos no caminho

- **Eco ao transmitir a IA:** capturar o som do computador levava junto as vozes da própria chamada. O app captura tudo, menos o som da Roda.
- **Hospedar sem pagar:** em vez de um servidor na nuvem, o app liga um servidor no computador de quem cria a chamada e abre um endereço temporário para ele.
- **Link que ainda não existe:** a Cloudflare entrega o endereço antes de ele funcionar. O app pergunta direto aos servidores de nomes dela e só então libera o link.
- **Visita não vira dono:** o servidor separa quem está no computador de quem chega pelo link.
- **Instalador e caminhos longos:** o NSIS falha em pastas de caminho muito longo, então o app deve ser gerado em um caminho curto.

## 🚧 Limites desta versão

- Até **8 pessoas** por chamada e **uma IA** por vez.
- O link muda a cada vez que a Roda é aberta.
- Os links usam o serviço gratuito da Cloudflare, feito para testes e **sem garantia de funcionamento**. Em 30/12/2026, um link novo levou quase 14 minutos para funcionar, por um [atraso do lado deles](https://github.com/cloudflare/cloudflared/issues/1835). A Roda só libera o botão de copiar quando o endereço já existe.
- Não há servidor TURN: em redes de empresa ou no 4G/5G, algumas pessoas podem entrar e não ver nem ouvir as outras.
- Não há login com senha. A identidade fica guardada no navegador ou no app.
- O app é só para Windows. Os testes automáticos usam câmeras simuladas.

## 🚀 Como rodar pelo código

Precisa do [Node.js](https://nodejs.org/) 22.13 ou mais novo.

Baixe `cloudflared-windows-amd64.exe` nas [versões oficiais](https://github.com/cloudflare/cloudflared/releases) e salve como `desktop/link/cloudflared.exe`. Depois:

```bash
npm install
npm --prefix desktop install
npm run desktop                      # abre o app
npm --prefix desktop run instalador  # gera dist/Instalar-Roda.exe
```

Use uma pasta de caminho curto, como `C:\roda`, para gerar o instalador.

### Lançar uma versão nova

1. Aumente `version` em `desktop/package.json`.
2. Escreva o que mudou em [NOVIDADES.md](NOVIDADES.md).
3. Rode `npm run lancar`. Ele monta o instalador e publica em `roda-releases`.

Quem já tem a Roda recebe o aviso ao abrir o app.

### Testes

```bash
npm test             # servidor
npm run test:e2e     # chamada completa, IA e tela (precisa do Chrome ou Edge)
npm run test:escuta  # voz para texto, com uma fala sintética
node test/e2e-link.mjs   # link de verdade, pela internet
```

## 📁 Estrutura

```
server/     servidor: API, salas em tempo real e banco de dados
public/     interface: início, sala, WebRTC, captura e escuta
desktop/    app Electron, link pela internet, Whisper e instalador
test/       testes do servidor e das chamadas completas
imagens/    imagens deste README
```

## 🙌 Créditos

Ideia, direção, decisões de produto e testes por **[@joaovictor20052005-stack](https://github.com/joaovictor20052005-stack)**.
Desenvolvido com a ajuda de IA (Claude, da Anthropic).

O visual foi inspirado no Google Meet. O projeto não tem relação com Google, Anthropic, OpenAI ou Cloudflare.
Bibliotecas de terceiros e suas licenças estão em [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## 📄 Licença

© 2026 [@joaovictor20052005-stack](https://github.com/joaovictor20052005-stack). Todos os direitos reservados.
O código está público para consulta e portfólio, e o instalador pode ser baixado e usado de graça. Para usar o código em outro projeto, entre em contato.
