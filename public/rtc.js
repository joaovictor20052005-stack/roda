// Vídeo e voz direto entre as pessoas (WebRTC). Cada conexão tem sempre os mesmos
// cinco canais, nesta ordem: voz, câmera, tela, imagem da IA e som da IA. Ligar ou desligar algo só troca a faixa.
export class Malha {
  constructor({ iceServers, mandar, aoReceber }) {
    Object.assign(this, { iceServers, mandar, aoReceber });
    this.pares = new Map();
    this.faixas = [null, null, null, null, null];
  }

  // Quem acabou de entrar liga para quem já estava.
  async ligar(id) {
    const par = this.#criar(id, true);
    for (const tipo of ['audio', 'video', 'video', 'video', 'audio']) par.pc.addTransceiver(tipo, { direction: 'sendrecv' });
    await this.#aplicar(par);
    await this.#oferecer(par);
  }

  receber(id, dados) {
    let par = this.pares.get(id);
    if (dados.oferta && !dados.reinicio) par = this.#criar(id, false);
    if (!par) return;
    // Um sinal de cada vez, na ordem em que chegaram.
    par.fila = par.fila.then(() => this.#tratar(par, dados)).catch((e) => console.warn('rtc', e));
  }

  async #tratar(par, { oferta, resposta, candidato }) {
    const { pc } = par;
    if (oferta) {
      await pc.setRemoteDescription(oferta);
      for (const t of pc.getTransceivers()) t.direction = 'sendrecv';
      await this.#aplicar(par);
      await pc.setLocalDescription();
      this.mandar(par.id, { resposta: pc.localDescription });
    } else if (resposta) await pc.setRemoteDescription(resposta);
    else if (candidato) await pc.addIceCandidate(candidato);
  }

  #criar(id, chamou) {
    this.desligar(id);
    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    const par = { id, pc, fila: Promise.resolve() };
    this.pares.set(id, par);
    pc.onicecandidate = ({ candidate }) => candidate && this.mandar(id, { candidato: candidate });
    pc.ontrack = ({ transceiver, track }) => this.aoReceber(id, pc.getTransceivers().indexOf(transceiver), track);
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' && chamou) this.#oferecer(par, true).catch(() => {});
    };
    return par;
  }

  async #oferecer(par, reinicio = false) {
    await par.pc.setLocalDescription(await par.pc.createOffer({ iceRestart: reinicio }));
    this.mandar(par.id, { oferta: par.pc.localDescription, reinicio });
  }

  #aplicar(par) {
    return Promise.all(par.pc.getTransceivers().map((t, i) => t.sender.replaceTrack(this.faixas[i] ?? null)));
  }

  async trocar(canal, faixa) {
    this.faixas[canal] = faixa;
    await Promise.all([...this.pares.values()].map((p) => p.pc.getTransceivers()[canal]?.sender.replaceTrack(faixa)));
  }

  desligar(id) {
    this.pares.get(id)?.pc.close();
    this.pares.delete(id);
  }

  fechar() { for (const id of [...this.pares.keys()]) this.desligar(id); }
}
