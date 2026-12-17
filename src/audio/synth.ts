import { midiToFrequency } from '../music/theory';

/**
 * Sintetizador de violão no navegador (Web Audio API), sem amostras externas.
 * - Cordas: algoritmo Karplus-Strong (corda dedilhada) pré-calculado por nota.
 * - Percussão: ruído filtrado (estalo das cordas) + "thump" grave (tampo).
 */
export class GuitarSynth {
  readonly ctx: AudioContext;
  private readonly out: GainNode;
  /** Saída separada para a referência (original), com volume próprio. */
  readonly refOut: GainNode;
  private readonly buffers = new Map<number, { buffer: AudioBuffer; rate: number }>();
  private noise?: AudioBuffer;

  constructor() {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctor();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.out = this.ctx.createGain();
    this.out.gain.value = 0.9;
    this.out.connect(comp).connect(this.ctx.destination);
    this.refOut = this.ctx.createGain();
    this.refOut.gain.value = 0;
    this.refOut.connect(this.ctx.destination);
  }

  setReferenceVolume(v: number) {
    this.refOut.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
  }

  async resume() {
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }

  setVolume(v: number) {
    this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
  }

  private stringBuffer(midi: number) {
    const cached = this.buffers.get(midi);
    if (cached) return cached;
    const sr = this.ctx.sampleRate;
    const freq = midiToFrequency(midi);
    const period = Math.max(2, Math.round(sr / freq));
    const length = Math.floor(sr * 2.4);
    const buffer = this.ctx.createBuffer(1, length, sr);
    const data = buffer.getChannelData(0);
    // excitação: ruído suavizado (ataque de dedo, menos "metálico")
    let prev = 0;
    for (let i = 0; i < period; i++) {
      const n = Math.random() * 2 - 1;
      prev = prev * 0.5 + n * 0.5;
      data[i] = prev;
    }
    // graves sustentam mais que agudos
    const decay = 0.9965 + Math.min(0.003, (70 - midi) * 0.0001);
    for (let i = period; i < length; i++) {
      data[i] = decay * 0.5 * (data[i - period] + data[i - period + 1]);
    }
    // filtro de média adiciona ~0,5 amostra de atraso: corrige a afinação
    const rate = (freq * (period + 0.5)) / sr;
    const entry = { buffer, rate };
    this.buffers.set(midi, entry);
    return entry;
  }

  pluck(midi: number, time: number, durationSec: number, velocity = 0.7, dest: AudioNode = this.out) {
    const { buffer, rate } = this.stringBuffer(midi);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    const end = time + Math.min(durationSec, 2.2);
    g.gain.setValueAtTime(velocity, time);
    g.gain.setValueAtTime(velocity, end);
    g.gain.exponentialRampToValueAtTime(0.0008, end + 0.09);
    src.connect(g).connect(dest);
    src.start(time);
    src.stop(end + 0.1);
  }

  /** Golpe percussivo: polegar/palma nas cordas graves + tampo do violão. */
  slap(time: number, velocity = 0.8) {
    const ctx = this.ctx;
    if (!this.noise) {
      this.noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2200;
    bp.Q.value = 0.7;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(velocity * 0.9, time);
    ng.gain.exponentialRampToValueAtTime(0.001, time + 0.13);
    n.connect(bp).connect(ng).connect(this.out);
    n.start(time);
    n.stop(time + 0.2);

    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, time);
    o.frequency.exponentialRampToValueAtTime(70, time + 0.1);
    const og = ctx.createGain();
    og.gain.setValueAtTime(velocity * 0.8, time);
    og.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
    o.connect(og).connect(this.out);
    o.start(time);
    o.stop(time + 0.2);
  }

  click(time: number, accent: boolean) {
    const o = this.ctx.createOscillator();
    o.frequency.value = accent ? 1600 : 1100;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(accent ? 0.35 : 0.2, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
    o.connect(g).connect(this.out);
    o.start(time);
    o.stop(time + 0.06);
  }

  close() {
    void this.ctx.close();
  }
}
