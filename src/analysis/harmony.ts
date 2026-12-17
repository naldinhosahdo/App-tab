import { mod12, NOTE_NAMES_FLAT, NOTE_NAMES_SHARP } from '../music/theory';
import type { RawNote } from './types';

/** Vetor de 12 classes de altura ponderado pela duração dentro da janela [a, b). */
export function chroma(notes: RawNote[], a: number, b: number, bassBoost = 1): number[] {
  const c = new Array(12).fill(0);
  for (const n of notes) {
    const overlap = Math.min(n.end, b) - Math.max(n.start, a);
    if (overlap <= 0) continue;
    c[mod12(n.midi)] += overlap * n.velocity * (n.midi < 52 ? bassBoost : 1);
  }
  return c;
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

// Perfis de Krumhansl-Kessler
const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

function correlation(x: number[], y: number[]) {
  const mx = x.reduce((s, v) => s + v, 0) / x.length;
  const my = y.reduce((s, v) => s + v, 0) / y.length;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < x.length; i++) {
    num += (x[i] - mx) * (y[i] - my);
    dx += (x[i] - mx) ** 2;
    dy += (y[i] - my) ** 2;
  }
  return dx && dy ? num / Math.sqrt(dx * dy) : 0;
}

export interface KeyGuess {
  name: string;
  tonic: number;
  minor: boolean;
  /** Correlação com o perfil tonal (-1..1). */
  r: number;
}

function keyName(tonic: number, minor: boolean) {
  const flats = minor ? [0, 2, 5, 7, 10, 3].includes(tonic) : [5, 10, 3, 8, 1].includes(tonic);
  return (flats ? NOTE_NAMES_FLAT : NOTE_NAMES_SHARP)[tonic] + (minor ? 'm' : '');
}

/** As 24 tonalidades ordenadas pelo algoritmo de Krumhansl-Schmuckler. */
export function rankKeys(notes: RawNote[]): KeyGuess[] {
  const end = Math.max(0, ...notes.map((n) => n.end));
  const c = chroma(notes, 0, end, 1.5);
  const out: KeyGuess[] = [];
  for (let t = 0; t < 12; t++) {
    const rot = c.map((_, i) => c[(i + t) % 12]);
    out.push({ tonic: t, minor: false, r: correlation(rot, MAJOR_PROFILE), name: keyName(t, false) });
    out.push({ tonic: t, minor: true, r: correlation(rot, MINOR_PROFILE), name: keyName(t, true) });
  }
  return out.sort((a, b) => b.r - a.r);
}

/** Tonalidade pelo algoritmo de Krumhansl-Schmuckler. Ex.: "Bm". */
export function detectKey(notes: RawNote[]): KeyGuess {
  return rankKeys(notes)[0];
}

/**
 * Confirma a tonalidade com os acordes detectados: harmônicos do áudio
 * enganam o perfil de notas (ex.: Dó maior lido como Sol), mas a tônica
 * costuma ser o acorde que fecha (e muitas vezes abre) a música.
 */
export function refineKeyWithChords(ranking: KeyGuess[], chords: string[]): KeyGuess {
  const seq = chords.flatMap((c) => c.split(' ')).filter(Boolean);
  if (!seq.length) return ranking[0];
  const parse = (sym: string) => {
    const m = /^([A-G][#b]?)(m?)$/.exec(sym);
    if (!m) return null;
    const idx = NOTE_NAMES_SHARP.indexOf(m[1]) >= 0 ? NOTE_NAMES_SHARP.indexOf(m[1]) : NOTE_NAMES_FLAT.indexOf(m[1]);
    return { root: idx, minor: m[2] === 'm' };
  };
  const parsed = seq.map(parse).filter((x): x is { root: number; minor: boolean } => !!x && x.root >= 0);
  let best = { k: ranking[0], score: -Infinity };
  for (const k of ranking.slice(0, 6)) {
    const scale = (k.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map((i) => mod12(k.tonic + i));
    const diatonic = parsed.filter((c) => {
      const third = mod12(c.root + (c.minor ? 3 : 4));
      return scale.includes(c.root) && scale.includes(third) && scale.includes(mod12(c.root + 7));
    }).length / Math.max(1, parsed.length);
    const isTonic = (c?: { root: number; minor: boolean }) => !!c && c.root === k.tonic && c.minor === k.minor;
    const tonicShare = parsed.filter(isTonic).length / Math.max(1, parsed.length);
    const score = k.r + 0.6 * diatonic + 0.35 * (isTonic(parsed[parsed.length - 1]) ? 1 : 0) + 0.15 * (isTonic(parsed[0]) ? 1 : 0) + 0.3 * tonicShare;
    if (score > best.score) best = { k, score };
  }
  return best.k;
}

interface ChordCandidate {
  root: number;
  minor: boolean;
}

/**
 * Detecta um acorde por janela (maior/menor) comparando o croma com modelos
 * de tríade. Notas graves pesam mais (o baixo costuma tocar a fundamental) e
 * acordes diatônicos à tonalidade recebem leve preferência.
 */
export function detectChords(
  notes: RawNote[],
  windows: Array<[number, number]>,
  key: { tonic: number; minor: boolean; name: string },
): (string | null)[] {
  const scale = (key.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map((i) => mod12(key.tonic + i));
  const flats = key.name.includes('b') || ['F', 'Dm', 'Gm', 'Cm', 'Fm'].includes(key.name);
  const names = flats ? NOTE_NAMES_FLAT : NOTE_NAMES_SHARP;
  const candidates: ChordCandidate[] = [];
  for (let r = 0; r < 12; r++) candidates.push({ root: r, minor: false }, { root: r, minor: true });

  let prev: ChordCandidate | null = null;
  return windows.map(([a, b]) => {
    const c = chroma(notes, a, b, 2);
    const bass = chroma(
      notes.filter((n) => n.midi < 55),
      a,
      b,
    );
    const total = c.reduce((s, v) => s + v, 0);
    if (total < 1e-3) return prev ? label(prev) : null;
    const bassMax = Math.max(...bass);
    let best: { cand: ChordCandidate; score: number } | null = null;
    for (const cand of candidates) {
      const tones = [cand.root, mod12(cand.root + (cand.minor ? 3 : 4)), mod12(cand.root + 7)];
      const tpl = new Array(12).fill(0);
      tpl[tones[0]] = 1.2;
      tpl[tones[1]] = 1;
      tpl[tones[2]] = 0.9;
      let score = cosine(c, tpl);
      if (bassMax > 0) score += 0.12 * (bass[cand.root] / bassMax);
      if (tones.every((t) => scale.includes(t))) score += 0.04;
      if (prev && prev.root === cand.root && prev.minor === cand.minor) score += 0.03; // estabilidade
      if (!best || score > best.score) best = { cand, score };
    }
    prev = best!.cand;
    return label(prev);
  });

  function label(c: ChordCandidate) {
    return names[c.root] + (c.minor ? 'm' : '');
  }
}
