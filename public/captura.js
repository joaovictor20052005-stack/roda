registerProcessor('captura', class extends AudioWorkletProcessor {
  process([entrada]) {
    if (entrada[0]) this.port.postMessage(entrada[0].slice());
    return true;
  }
});
