import type { RawNote } from './types';

const FPS = 100;

/** Curva de "ataques" (onsets) a 100 quadros/s, a partir das notas detectadas. */
function onsetEnvelope(notes: RawNote[], duration: number, lowOnly = false): Float32Array {
  const env = new Float32Array(Math.ceil(duration * FPS) + 3);
  for (const n of notes) {
    if (lowOnly && n.midi >= 52) continue;
    const i = Math.round(n.start * FPS);
    const w = n.velocity * (n.midi < 52 ? 1.6 : 1);
    // pequeno espalhamento para tolerar imprecisão de ±20 ms
    env[i] += w;
    if (i > 0) env[i - 1] += w * 0.5;
    if (i + 1 < env.length) env[i + 1] += w * 0.5;
    if (i > 1) env[i - 2] += w * 0.2;
    if (i + 2 < env.length) env[i + 2] += w * 0.2;
  }
  return env;
}

function autocorr(env: Float32Array, lag: number): number {
  const l = Math.round(lag);
  let sum = 0;
  for (let i = 0; i + l < env.length; i++) sum += env[i] * env[i + l];
  return sum;
}

/** Energia de um "pente" de batidas com período e fase dados. */
function comb(env: Float32Array, period: number, phase: number): number {
  let sum = 0;
  for (let t = phase; t < env.length; t += period) sum += env[Math.round(t)] ?? 0;
  return sum;
}

/**
 * Estima andamento (BPM) e o início do primeiro compasso.
 * 1) autocorrelação da curva de ataques entre 60 e 180 BPM (com preferência
 *    suave por ~100 BPM para evitar dobrar/dividir o andamento);
 * 2) refinamento fino do BPM e da fase com um "pente" de batidas;
 * 3) o 1º tempo do compasso é a fase (entre 4) com mais ataques graves.
 */
export function estimateTempo(notes: RawNote[], duration: number): { bpm: number; downbeat: number } {
  if (notes.length < 8) return { bpm: 100, downbeat: notes[0]?.start ?? 0 };
  const env = onsetEnvelope(notes, duration);
  let best = { bpm: 100, score: -Infinity };
  for (let bpm = 60; bpm <= 180; bpm += 0.5) {
    const p = (60 / bpm) * FPS;
    const prior = Math.exp(-0.5 * (Math.log2(bpm / 100) / 0.6) ** 2);
    const score = (autocorr(env, p) + 0.5 * autocorr(env, 2 * p) + 0.5 * autocorr(env, 4 * p)) * prior;
    if (score > best.score) best = { bpm, score };
  }

  // refinamento: BPM com 0,05 de precisão e melhor fase
  let fine = { bpm: best.bpm, phase: 0, score: -Infinity };
  for (let bpm = best.bpm - 1.5; bpm <= best.bpm + 1.5; bpm += 0.05) {
    const p = (60 / bpm) * FPS;
    for (let ph = 0; ph < p; ph += 1) {
      const sc = comb(env, p, ph);
      if (sc > fine.score) fine = { bpm, phase: ph, score: sc };
    }
  }
  const beat = (60 / fine.bpm) * FPS;
  const low = onsetEnvelope(notes, duration, true);
  const all = env;
  let bestDown = { j: 0, score: -Infinity };
  for (let j = 0; j < 4; j++) {
    const ph = fine.phase + j * beat;
    const sc = comb(low, beat * 4, ph) * 2 + comb(all, beat * 4, ph);
    if (sc > bestDown.score) bestDown = { j, score: sc };
  }
  const bpm = Math.round(fine.bpm * 10) / 10;
  return { bpm, downbeat: (fine.phase + bestDown.j * beat) / FPS };
}
