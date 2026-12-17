import type { Arrangement } from '../types/music';
import { chroma, cosine } from './harmony';
import type { RawNote, Reference } from './types';

export interface MeasureScore {
  index: number;
  /** Fração das notas da melodia original reproduzidas (0..1), null se o compasso não tem melodia. */
  melody: number | null;
  /** Semelhança harmônica (0..1). */
  harmony: number | null;
  rhythm: number | null;
  score: number | null;
}

export interface ValidationReport {
  melodyNotes: number;
  identical: number;
  octave: number;
  different: number;
  melodyScore: number;
  harmonyScore: number;
  /** Quanto as notas da tablatura caem no mesmo instante do original (0..1). */
  rhythmScore: number;
  overall: number;
  /** Erro médio de tempo da quantização (ms). */
  timingMs: number;
  measures: MeasureScore[];
}

/**
 * Compara o arranjo com o original, nota a nota:
 *  • Melodia: cada nota da linha melódica original deve aparecer no mesmo
 *    instante da tablatura — "idêntica" (mesma altura), "oitava" (mesma nota
 *    em outra oitava) ou "diferente/ausente".
 *  • Harmonia: para cada tempo, compara o conjunto de notas do original
 *    (todos os instrumentos) com as notas tocadas pelo violão (similaridade de croma).
 *  • Ritmo: distância entre o instante real de cada nota no original e a
 *    posição dela na grade da tablatura (acusa andamento ou início errados).
 */
export function validateArrangement(arr: Arrangement, ref: Reference): ValidationReport {
  const spm = arr.stepsPerMeasure;
  const stepSec = (60 / ref.bpm) * (4 / spm);
  const measureSec = stepSec * spm;
  const totalSteps = arr.measures.length * spm;

  const arrMelody = new Map<number, number>();
  const arrNotes: RawNote[] = [];
  arr.measures.forEach((m, mi) => {
    for (const n of m.notes) {
      if (n.midi === undefined) continue;
      const g = mi * spm + n.step;
      if (n.voice === 'melody') arrMelody.set(g, n.midi);
      const start = ref.t0 + g * stepSec;
      arrNotes.push({ start, end: start + n.duration * stepSec, midi: n.midi, velocity: n.voice === 'melody' ? 1 : 0.7 });
    }
  });

  const perMeasure = arr.measures.map(() => ({ hit: 0, total: 0, rhythm: 0, harmony: [] as number[] }));
  // tolerância: desvios até 25 ms são imperceptíveis; meio passo da grade = ritmo errado
  const rhythmOf = (err: number) => Math.max(0, Math.min(1, 1 - (err - 0.025) / (stepSec / 2 - 0.025)));
  let rhythmSum = 0;
  let identical = 0;
  let octave = 0;
  let total = 0;
  let timing = 0;
  for (const n of ref.melody) {
    const g = Math.round((n.start - ref.t0) / stepSec);
    if (g < 0 || g >= totalSteps) continue;
    total++;
    const err = Math.abs(n.start - (ref.t0 + g * stepSec));
    timing += err;
    const pm = perMeasure[Math.floor(g / spm)];
    pm.total++;
    pm.rhythm += rhythmOf(err);
    rhythmSum += rhythmOf(err);
    const got = arrMelody.get(g);
    if (got === n.midi) {
      identical++;
      pm.hit += 1;
    } else if (got !== undefined && (got - n.midi) % 12 === 0) {
      octave++;
      pm.hit += 0.5;
    }
  }

  let harmSum = 0;
  let harmCount = 0;
  arr.measures.forEach((_, mi) => {
    for (let b = 0; b < 4; b++) {
      const a = ref.t0 + mi * measureSec + (b * measureSec) / 4;
      const e = a + measureSec / 4;
      const rc = chroma(ref.allNotes, a, e);
      if (rc.reduce((s, v) => s + v, 0) < 0.02) continue;
      const sim = cosine(rc, chroma(arrNotes, a, e));
      perMeasure[mi].harmony.push(sim);
      harmSum += sim;
      harmCount++;
    }
  });

  const weighted = (parts: Array<[number | null, number]>) => {
    const ok = parts.filter((p): p is [number, number] => p[0] !== null);
    const w = ok.reduce((sum, p) => sum + p[1], 0);
    return w ? ok.reduce((sum, p) => sum + p[0] * p[1], 0) / w : null;
  };
  const measures: MeasureScore[] = perMeasure.map((p, index) => {
    const melody = p.total ? p.hit / p.total : null;
    const rhythm = p.total ? p.rhythm / p.total : null;
    const harmony = p.harmony.length ? p.harmony.reduce((s, v) => s + v, 0) / p.harmony.length : null;
    return { index, melody, harmony, rhythm, score: weighted([[melody, 0.45], [harmony, 0.3], [rhythm, 0.25]]) };
  });

  const melodyScore = total ? (identical + 0.5 * octave) / total : 0;
  const harmonyScore = harmCount ? harmSum / harmCount : 0;
  const rhythmScore = total ? rhythmSum / total : 0;
  return {
    melodyNotes: total,
    identical,
    octave,
    different: total - identical - octave,
    melodyScore,
    harmonyScore,
    rhythmScore,
    overall: 0.45 * melodyScore + 0.3 * harmonyScore + 0.25 * rhythmScore,
    timingMs: total ? (timing / total) * 1000 : 0,
    measures,
  };
}
