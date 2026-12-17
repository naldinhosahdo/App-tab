import type { Arrangement, TabNote, Voice } from '../types/music';
import { GuitarSynth } from './synth';

export interface PlayerCallbacks {
  /** Passo global (compasso * stepsPerMeasure + passo) tocando agora, ou null. */
  onStep: (globalStep: number | null) => void;
  onEnd: () => void;
}

const LOOKAHEAD_S = 0.12;
const TICK_MS = 25;
const VELOCITY: Record<Voice, number> = { bass: 0.75, melody: 0.85, harmony: 0.45, percussion: 0.8 };

/**
 * Reprodutor com agendamento antecipado (padrão "A Tale of Two Clocks"):
 * as notas são agendadas no relógio do AudioContext com ~120 ms de antecedência,
 * o que mantém o tempo preciso mesmo com a aba ocupada. O BPM pode ser alterado
 * durante a reprodução.
 */
export class TabPlayer {
  private synth?: GuitarSynth;
  private steps: TabNote[][] = [];
  private stepsPerMeasure = 8;
  private bpm = 90;
  private loop = false;
  private metronome = false;
  private muted = new Set<Voice>();
  private timer?: number;
  private raf?: number;
  private nextStep = 0;
  private nextTime = 0;
  private endStep = 0;
  private startStep = 0;
  private queue: Array<{ step: number; time: number }> = [];
  private lastShown: number | null = null;
  playing = false;

  constructor(private readonly cb: PlayerCallbacks) {}

  load(arr: Arrangement) {
    this.stop();
    this.stepsPerMeasure = arr.stepsPerMeasure;
    this.steps = Array.from({ length: arr.measures.length * arr.stepsPerMeasure }, () => []);
    arr.measures.forEach((m, mi) => {
      for (const n of m.notes) this.steps[mi * arr.stepsPerMeasure + n.step]?.push(n);
    });
    this.bpm = arr.bpm;
  }

  get totalSteps() {
    return this.steps.length;
  }

  setBpm(bpm: number) {
    this.bpm = Math.max(20, Math.min(300, bpm));
  }
  setLoop(v: boolean) {
    this.loop = v;
  }
  setMetronome(v: boolean) {
    this.metronome = v;
  }
  setMuted(voice: Voice, muted: boolean) {
    if (muted) this.muted.add(voice);
    else this.muted.delete(voice);
  }

  /** Segundos por passo: em 4/4 com 8 passos, cada passo é uma colcheia. */
  private get stepSeconds() {
    return (60 / this.bpm) * (4 / this.stepsPerMeasure);
  }

  /**
   * Inicia a reprodução. `from`/`to` (passos globais, `to` exclusivo) permitem
   * tocar só um trecho — por exemplo, um compasso clicado em modo loop.
   */
  async play(from = 0, to = this.totalSteps) {
    if (!this.totalSteps) return;
    this.synth ??= new GuitarSynth();
    await this.synth.resume();
    this.stopTimers();
    this.startStep = Math.max(0, Math.min(from, this.totalSteps - 1));
    this.endStep = Math.max(this.startStep + 1, Math.min(to, this.totalSteps));
    this.nextStep = this.startStep;
    this.nextTime = this.synth.ctx.currentTime + 0.08;
    this.queue = [];
    this.playing = true;
    this.timer = window.setInterval(() => this.schedule(), TICK_MS);
    this.schedule();
    this.raf = requestAnimationFrame(this.draw);
  }

  /** Pausa e devolve o passo atual (para retomar dali). */
  pause(): number | null {
    const at = this.lastShown;
    this.stopTimers();
    this.playing = false;
    return at;
  }

  stop() {
    this.stopTimers();
    this.playing = false;
    this.lastShown = null;
    this.cb.onStep(null);
  }

  dispose() {
    this.stop();
    this.synth?.close();
    this.synth = undefined;
  }

  private stopTimers() {
    if (this.timer) clearInterval(this.timer);
    if (this.raf) cancelAnimationFrame(this.raf);
    this.timer = undefined;
    this.raf = undefined;
  }

  private schedule() {
    const synth = this.synth!;
    while (this.nextTime < synth.ctx.currentTime + LOOKAHEAD_S) {
      if (this.nextStep >= this.endStep) {
        if (!this.loop) return;
        this.nextStep = this.startStep;
      }
      const t = this.nextTime;
      const dur = this.stepSeconds;
      for (const n of this.steps[this.nextStep]) {
        if (this.muted.has(n.voice)) continue;
        if (n.fret === 'x') {
          // várias cordas marcadas com x = um único golpe
          if (n.string === Math.max(...this.steps[this.nextStep].filter((o) => o.fret === 'x').map((o) => o.string)))
            synth.slap(t, VELOCITY.percussion);
        } else if (n.midi !== undefined) {
          synth.pluck(n.midi, t, n.duration * dur, VELOCITY[n.voice]);
        }
      }
      const beatSteps = this.stepsPerMeasure / 4;
      if (this.metronome && this.nextStep % beatSteps === 0)
        synth.click(t, this.nextStep % this.stepsPerMeasure === 0);
      this.queue.push({ step: this.nextStep, time: t });
      this.nextStep++;
      this.nextTime += dur;
    }
  }

  private draw = () => {
    const now = this.synth!.ctx.currentTime;
    let current: number | null = this.lastShown;
    while (this.queue.length && this.queue[0].time <= now) current = this.queue.shift()!.step;
    if (current !== this.lastShown) {
      this.lastShown = current;
      this.cb.onStep(current);
    }
    const finished = !this.loop && this.nextStep >= this.endStep && this.queue.length === 0 && now > this.nextTime;
    if (finished) {
      this.stop();
      this.cb.onEnd();
      return;
    }
    this.raf = requestAnimationFrame(this.draw);
  };
}
