// Roda só no computador de quem é dono da IA. Corta a fala de cada pessoa que autorizou
// em trechos e entrega para virar texto ali mesmo, sem mandar o áudio para a internet.
const TAXA = 16000;

export class Escuta {
  constructor({ aoTrecho }) {
    this.aoTrecho = aoTrecho;
    this.fontes = new Map();
  }

  async acrescentar(id, faixa) {
    if (this.fontes.get(id)?.faixa === faixa) return;
    this.remover(id);
    const reserva = { faixa };
    this.fontes.set(id, reserva);
    this.pronto ??= (async () => {
      this.ctx = new AudioContext({ sampleRate: TAXA });
      await this.ctx.audioWorklet.addModule('/captura.js');
    })();
    await this.pronto;
    if (this.fontes.get(id) !== reserva) return; // tirou a autorização enquanto carregava
    const fonte = this.ctx.createMediaStreamSource(new MediaStream([faixa]));
    const no = new AudioWorkletNode(this.ctx, 'captura', { numberOfOutputs: 0 });
    fonte.connect(no);
    Object.assign(reserva, { fonte, no });
    this.#cortar(id, no);
  }

  #cortar(id, no) {
    let partes = [], amostras = 0, silencio = 0, comVoz = 0, ruido = 0.004;
    no.port.onmessage = ({ data }) => {

      let soma = 0;
      for (const x of data) soma += x * x;
      const volume = Math.sqrt(soma / data.length);
      const voz = volume > Math.max(0.008, ruido * 2.5);
      if (!voz) ruido = ruido * 0.98 + volume * 0.02;
      partes.push(data); amostras += data.length;
      if (voz) { comVoz += data.length; silencio = 0; } else silencio += data.length;
      if (!comVoz) { // guarda só um restinho para não cortar o começo da palavra
        while (amostras > TAXA * 0.3) amostras -= partes.shift().length;
        return;
      }
      if (silencio < TAXA * 0.8 && amostras < TAXA * 20) return;
      if (comVoz > TAXA * 0.25) {
        const audio = new Float32Array(amostras);
        let i = 0;
        for (const p of partes) { audio.set(p, i); i += p.length; }
        this.aoTrecho(id, audio);
      }
      partes = []; amostras = comVoz = silencio = 0;
    };
  }

  remover(id) {
    const f = this.fontes.get(id);
    this.fontes.delete(id);
    f?.fonte?.disconnect();
    if (f?.no) f.no.port.onmessage = null;
  }

  parar() {
    for (const id of [...this.fontes.keys()]) this.remover(id);
    this.ctx?.close();
    this.ctx = this.pronto = null;
  }
}
