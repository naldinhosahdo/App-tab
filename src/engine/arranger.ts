/**
 * Motor de arranjo fingerstyle.
 *
 * Recebe uma SongSpec (tonalidade, andamento, seções com acordes e, opcionalmente,
 * melodia) e produz uma tablatura de 6 cordas que combina, ao mesmo tempo:
 *   • baixo (polegar) nas cordas 4–6,
 *   • melodia principal nas cordas 1–3 (ou 4 se necessário),
 *   • notas de harmonia preenchendo os espaços,
 *   • golpes percussivos ('x') representando a caixa no corpo do violão.
 *
 * Toda decisão respeita regras de tocabilidade: uma nota por corda em cada
 * instante, baixo sempre abaixo da melodia e dedilhado dentro de uma janela
 * de mão de ~5 casas.
 */
import { ALL_STRINGS, fretFor, inWindow, STANDARD_TUNING } from '../music/fretboard';
import { createRng, hashString, type Rng } from '../music/random';
import { normalize } from '../music/text';
import { mod12, parseChord, parseKey, type ParsedChord, type ParsedKey } from '../music/theory';
import type {
  Arrangement,
  ArrangeOptions,
  ArrangementSource,
  Measure,
  MelodyNote,
  SectionSpec,
  SongSpec,
  StringNumber,
  Style,
  TabNote,
} from '../types/music';
import { getPattern, type StylePattern } from './styles';

export const DEFAULT_STEPS_PER_MEASURE = 8;

interface ChordSlot {
  step: number;
  symbol: string;
  chord: ParsedChord;
}

type SectionKind = 'intro' | 'verse' | 'chorus' | 'outro';

interface Fingering {
  string: StringNumber;
  fret: number;
}

interface Ctx {
  steps: number;
  tuning: number[];
  key: ParsedKey;
  pattern: StylePattern;
  options: ArrangeOptions;
  rng: Rng;
  warnings: Set<string>;
}

/* ------------------------------------------------------------------ */
/* API pública                                                        */
/* ------------------------------------------------------------------ */

export function resolveStyle(spec: SongSpec, options: ArrangeOptions): Style {
  return options.style === 'auto' ? spec.style ?? 'pop' : options.style;
}

export function arrange(
  spec: SongSpec,
  options: ArrangeOptions,
  meta: { source: ArrangementSource; notes?: string[] } = { source: 'catalogo' },
): Arrangement {
  const style = resolveStyle(spec, options);
  const steps = spec.stepsPerMeasure === 16 ? 16 : DEFAULT_STEPS_PER_MEASURE;
  const ctx: Ctx = {
    steps,
    tuning: STANDARD_TUNING,
    key: parseKey(spec.key),
    pattern: getPattern(style, options.difficulty, steps),
    options,
    rng: createRng(hashString(`${normalize(spec.title)}|${style}|${options.difficulty}`)),
    warnings: new Set(meta.notes ?? []),
  };
  const capo = spec.capo ?? 0;
  const measures: Measure[] = [];
  const melodyCache = new Map<string, { melody: MelodyNote[]; pos: number }>();

  for (const section of spec.sections) {
    const slotsPerMeasure = section.chords.map((c) => parseMeasureChords(c, ctx));
    const cacheKey = `${section.name}|${section.chords.join(',')}`;
    let plan = melodyCache.get(cacheKey);
    if (!plan) {
      plan = planSectionMelody(section, slotsPerMeasure, ctx);
      melodyCache.set(cacheKey, plan);
    }
    const repeat = Math.max(1, section.repeat ?? 1);
    for (let r = 0; r < repeat; r++) {
      slotsPerMeasure.forEach((slots, i) => {
        const melody = plan!.melody.filter((n) => n.measure === i);
        const notes = arrangeMeasure(slots, melody, plan!.pos, capo, ctx);
        measures.push({
          index: measures.length,
          section: i === 0 ? section.name : undefined,
          chords: slots.map((s) => ({ symbol: s.symbol, step: s.step })),
          notes,
        });
      });
    }
  }

  return {
    id: `${hashString(spec.title + style + options.difficulty).toString(36)}`,
    title: spec.title,
    artist: spec.artist,
    key: spec.key,
    bpm: spec.bpm,
    timeSignature: [4, 4],
    stepsPerMeasure: steps,
    tuning: ctx.tuning,
    capo,
    style,
    difficulty: options.difficulty,
    measures,
    source: meta.source,
    notes: Array.from(ctx.warnings),
  };
}

/* ------------------------------------------------------------------ */
/* Acordes                                                            */
/* ------------------------------------------------------------------ */

function parseMeasureChords(text: string, ctx: Ctx): ChordSlot[] {
  const symbols = text.trim().split(/\s+/).filter(Boolean);
  const slots: ChordSlot[] = [];
  symbols.forEach((symbol, i) => {
    const chord = parseChord(symbol);
    if (!chord) {
      ctx.warnings.add(`Acorde não reconhecido: "${symbol}" (ignorado).`);
      return;
    }
    slots.push({ symbol, chord, step: Math.floor((i * ctx.steps) / symbols.length) });
  });
  if (!slots.length) {
    const tonic = parseChord(ctx.key.minor ? 'Am' : 'C')!;
    slots.push({ symbol: '', chord: { ...tonic, pcs: [ctx.key.tonic], root: ctx.key.tonic, bass: ctx.key.tonic }, step: 0 });
  }
  return slots;
}

function chordAt(slots: ChordSlot[], step: number): ChordSlot {
  let current = slots[0];
  for (const s of slots) if (s.step <= step) current = s;
  return current;
}

function sectionKind(name: string): SectionKind {
  const n = name.toLowerCase();
  if (/refr|chorus|coro/.test(n)) return 'chorus';
  if (/intro/.test(n)) return 'intro';
  if (/final|outro|fim|coda/.test(n)) return 'outro';
  return 'verse';
}

/* ------------------------------------------------------------------ */
/* Digitação                                                          */
/* ------------------------------------------------------------------ */

function fingerMelody(
  midi: number,
  tuning: number[],
  pos: number,
  strings: StringNumber[],
  stretch = 1,
): Fingering | null {
  let best: Fingering | null = null;
  let bestCost = Infinity;
  for (const s of strings) {
    const fret = fretFor(tuning, s, midi);
    if (fret === null || !inWindow(fret, pos, stretch)) continue;
    let cost = fret === 0 ? 0.6 : Math.abs(fret - (pos + 1.5));
    cost += (s - 1) * 0.25;
    if (cost < bestCost) {
      bestCost = cost;
      best = { string: s, fret };
    }
  }
  return best;
}

/** Escolhe a posição da mão que deixa a maior parte da melodia tocável. */
function bestPositionForMelody(melody: MelodyNote[], tuning: number[]): number {
  let bestPos = 0;
  let bestCost = Infinity;
  for (let p = 0; p <= 9; p++) {
    let cost = p * 0.05;
    for (const n of melody) {
      const f = fingerMelody(n.midi, tuning, p, [1, 2, 3, 4]);
      if (!f) cost += 1;
      else if (f.string === 4) cost += 0.3;
    }
    if (cost < bestCost) {
      bestCost = cost;
      bestPos = p;
    }
  }
  return bestPos;
}

function melodyPool(ctx: Ctx, pos: number): number[] {
  const pool: number[] = [];
  for (let m = 57; m <= 84; m++) {
    if (!ctx.key.scale.includes(mod12(m))) continue;
    if (fingerMelody(m, ctx.tuning, pos, [1, 2, 3])) pool.push(m);
  }
  return pool;
}

function bestPositionForKey(slots: ChordSlot[][], ctx: Ctx): number {
  let bestPos = 0;
  let bestScore = -Infinity;
  for (const p of [0, 1, 2, 3, 4, 5, 7]) {
    const pool = melodyPool(ctx, p).filter((m) => m >= 59 && m <= 77);
    let bassOk = 0;
    for (const slot of slots.flat()) {
      if (placeBass(slot.chord.bass, ctx.tuning, p, [4, 5, 6], 99)?.inWindow) bassOk++;
    }
    // posições baixas (com cordas soltas) soam mais cheias e são mais fáceis
    const score = pool.length + (bassOk / Math.max(1, slots.flat().length)) * 6 - p * 0.6;
    if (score > bestScore) {
      bestScore = score;
      bestPos = p;
    }
  }
  return bestPos;
}

interface BassPlacement extends Fingering {
  midi: number;
  inWindow: boolean;
}

function placeBass(
  pc: number,
  tuning: number[],
  pos: number,
  allowed: StringNumber[],
  maxMidi: number,
  preferString?: StringNumber,
): BassPlacement | null {
  let best: BassPlacement | null = null;
  let bestCost = Infinity;
  for (const s of allowed) {
    if (s < 4) continue;
    for (let fret = 0; fret <= 12; fret++) {
      const midi = tuning[s - 1] + fret;
      if (mod12(midi) !== pc || midi >= maxMidi || midi > 57) continue;
      const win = fret === 0 || inWindow(fret, pos, 1);
      let cost = fret === 0 ? 0 : win ? Math.abs(fret - (pos + 1)) * 0.4 : 3 + Math.abs(fret - pos) * 0.5;
      if (s === 4) cost += 1.2;
      if (preferString) cost += Math.abs(s - preferString) * 0.6;
      if (cost < bestCost) {
        bestCost = cost;
        best = { string: s, fret, midi, inWindow: win };
      }
    }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Melodia                                                            */
/* ------------------------------------------------------------------ */

function planSectionMelody(
  section: SectionSpec,
  slots: ChordSlot[][],
  ctx: Ctx,
): { melody: MelodyNote[]; pos: number } {
  if (section.melody?.length) {
    let melody = section.melody;
    const low = Math.min(...melody.map((n) => n.midi));
    if (low < 55) melody = melody.map((n) => ({ ...n, midi: n.midi + 12 * Math.ceil((55 - low) / 12) }));
    return { melody, pos: bestPositionForMelody(melody, ctx.tuning) };
  }
  const pos = bestPositionForKey(slots, ctx);
  return { melody: composeMelody(slots, sectionKind(section.name), pos, ctx), pos };
}

function nearestChordTone(pool: number[], idx: number, pcs: number[]): number {
  for (let d = 0; d < pool.length; d++) {
    for (const i of [idx - d, idx + d]) {
      if (i >= 0 && i < pool.length && pcs.includes(mod12(pool[i]))) return i;
    }
  }
  return idx;
}

/**
 * Compõe uma linha melódica sobre a harmonia: motivo rítmico de 2 compassos
 * repetido com variações, notas de acorde nos tempos fortes e graus
 * conjuntos da escala nos tempos fracos. Refrões ficam num registro mais agudo.
 */
function composeMelody(slots: ChordSlot[][], kind: SectionKind, pos: number, ctx: Ctx): MelodyNote[] {
  const { rng, pattern } = ctx;
  const pool = melodyPool(ctx, pos);
  if (pool.length < 3) return [];
  const rhythmA = rng.pick(pattern.melodyRhythms);
  const rhythmB = rng.pick(pattern.melodyRhythms);
  const contour = Array.from({ length: 8 }, () => rng.pick([-2, -1, -1, 0, 1, 1, 2]));
  const center = Math.round(pool.length * (kind === 'chorus' ? 0.68 : kind === 'verse' ? 0.42 : 0.5));
  const sparse = kind === 'intro' || kind === 'outro';
  const notes: MelodyNote[] = [];
  let idx = center;

  slots.forEach((measureSlots, m) => {
    const isLast = m === slots.length - 1;
    let onsets: number[];
    if (isLast) onsets = ctx.options.difficulty === 'facil' ? [0] : [0, ctx.steps / 2];
    else onsets = m % 2 === 0 ? rhythmA : rhythmB;
    if (sparse && !isLast) {
      const even = onsets.filter((s) => s % (ctx.steps / 4) === 0);
      onsets = even.length ? even : [0];
    }
    const direction = m % 4 === 3 ? -1 : 1;
    if (m % 2 === 0) idx = Math.round((idx + center) / 2);

    onsets.forEach((step, i) => {
      if (i > 0) idx += contour[i % contour.length] * direction;
      if (idx > center + 4) idx -= 2;
      if (idx < center - 4) idx += 2;
      idx = Math.max(0, Math.min(pool.length - 1, idx));
      const strong = step % (ctx.steps / 2) === 0 || isLast;
      if (strong) idx = nearestChordTone(pool, idx, chordAt(measureSlots, step).chord.pcs);
      const next = onsets[i + 1] ?? ctx.steps;
      notes.push({ measure: m, step, midi: pool[idx], duration: next - step });
    });
  });
  return notes;
}

/* ------------------------------------------------------------------ */
/* Montagem de um compasso                                            */
/* ------------------------------------------------------------------ */

function arrangeMeasure(
  slots: ChordSlot[],
  melody: MelodyNote[],
  pos: number,
  capo: number,
  ctx: Ctx,
): TabNote[] {
  const { tuning, pattern, steps: STEPS_PER_MEASURE } = ctx;
  const notes: TabNote[] = [];
  const occupied = Array.from({ length: STEPS_PER_MEASURE }, () => new Set<StringNumber>());
  const melodyAt: Array<{ string: StringNumber; midi: number } | undefined> = new Array(STEPS_PER_MEASURE);
  const bassAt: Array<{ string: StringNumber; midi: number } | undefined> = new Array(STEPS_PER_MEASURE);
  const add = (n: TabNote) => {
    notes.push(n);
    occupied[n.step].add(n.string);
  };

  // 1) Melodia — prioridade máxima
  for (const n of melody) {
    const f = fingerMelodyWithFallback(n.midi, pos, ctx);
    if (!f) {
      ctx.warnings.add('Algumas notas da melodia estavam fora da extensão do violão e foram omitidas.');
      continue;
    }
    add({ step: n.step, string: f.string, fret: f.fret, voice: 'melody', midi: f.midi + capo, duration: n.duration });
    for (let s = n.step; s < Math.min(STEPS_PER_MEASURE, n.step + n.duration); s++) {
      melodyAt[s] = { string: f.string, midi: f.midi };
    }
  }

  // 2) Batidas de baixo (+ fundamental sempre que o acorde muda)
  const chordSteps = new Set(slots.map((s) => s.step));
  const hits = [...pattern.bass];
  for (const st of chordSteps) if (!hits.some((h) => h.step === st)) hits.push({ step: st, tone: 'root' });
  hits.sort((a, b) => a.step - b.step);
  // quando o acorde muda num tempo de caixa, o baixo da nova fundamental tem prioridade
  const percSteps = new Set(pattern.percussion.filter((s) => !chordSteps.has(s)));

  let lastRootString: StringNumber | undefined;
  const bassNotes: TabNote[] = [];
  for (const hit of hits) {
    if (percSteps.has(hit.step)) continue;
    const slot = chordAt(slots, hit.step);
    const tone = chordSteps.has(hit.step) ? 'root' : hit.tone;
    const pc = tone === 'root' ? slot.chord.bass : slot.chord.fifth;
    const mel = melodyAt[hit.step];
    const allowed = ALL_STRINGS.filter((s) => s >= 4 && (!mel || s > mel.string) && !occupied[hit.step].has(s));
    const prefer = tone === 'fifth' && lastRootString ? ((Math.max(4, lastRootString - 1)) as StringNumber) : undefined;
    const b = placeBass(pc, tuning, pos, allowed, mel ? mel.midi : 99, prefer);
    if (!b) continue;
    if (tone === 'root') lastRootString = b.string;
    const note: TabNote = { step: hit.step, string: b.string, fret: b.fret, voice: 'bass', midi: b.midi + capo, duration: 1 };
    add(note);
    bassNotes.push(note);
  }
  // duração do baixo: até o próximo baixo ou golpe percussivo
  bassNotes.forEach((n, i) => {
    const nextBass = bassNotes[i + 1]?.step ?? STEPS_PER_MEASURE;
    const nextPerc = [...percSteps].filter((s) => s > n.step).sort((a, b) => a - b)[0] ?? STEPS_PER_MEASURE;
    n.duration = Math.max(1, Math.min(nextBass, nextPerc) - n.step);
    for (let s = n.step; s < n.step + n.duration; s++) bassAt[s] = { string: n.string, midi: n.midi! - capo };
  });

  // 3) Percussão: 'x' nas cordas graves (golpe do polegar/palma = caixa)
  for (const step of percSteps) {
    const strings = pattern.percussionStrings.filter((s) => !occupied[step].has(s) && (!melodyAt[step] || s > melodyAt[step]!.string));
    for (const s of strings) add({ step, string: s, fret: 'x', voice: 'percussion', duration: 1 });
  }

  // 4) Harmonia: notas do acorde preenchendo espaços entre melodia e baixo
  for (const step of pattern.fills) {
    const melOnset = melody.some((n) => n.step === step);
    if (melOnset && ctx.options.difficulty !== 'avancado') continue;
    const chord = chordAt(slots, step).chord;
    const mel = melodyAt[step];
    const bass = bassAt[step];
    const usedPcs = new Set<number>();
    for (let v = 0; v < pattern.fillVoices; v++) {
      let best: (Fingering & { midi: number }) | null = null;
      let bestCost = Infinity;
      for (const s of [2, 3, 4] as StringNumber[]) {
        if (occupied[step].has(s)) continue;
        if (mel && s <= mel.string) continue;
        if (bass && s >= bass.string) continue;
        if (percSteps.has(step) && pattern.percussionStrings.includes(s)) continue;
        for (let fret = 0; fret <= 12; fret++) {
          if (!inWindow(fret, pos, 0)) continue;
          const midi = tuning[s - 1] + fret;
          const pc = mod12(midi);
          if (!chord.pcs.includes(pc) || usedPcs.has(pc)) continue;
          if (mel && midi >= mel.midi) continue;
          if (bass && midi <= bass.midi) continue;
          let cost = Math.abs(fret - (pos + 1.5)) + (fret === 0 ? -0.3 : 0) + Math.abs(s - 3) * 0.4;
          if (pc === chord.root) cost += 0.3;
          if (cost < bestCost) {
            bestCost = cost;
            best = { string: s, fret, midi };
          }
        }
      }
      if (!best) break;
      usedPcs.add(mod12(best.midi));
      add({ step, string: best.string, fret: best.fret, voice: 'harmony', midi: best.midi + capo, duration: STEPS_PER_MEASURE / 4 });
    }
  }

  return notes.sort((a, b) => a.step - b.step || a.string - b.string);
}

function fingerMelodyWithFallback(midi: number, pos: number, ctx: Ctx): (Fingering & { midi: number }) | null {
  const t = ctx.tuning;
  const attempts: Array<[number, StringNumber[], number]> = [
    [midi, [1, 2, 3], 1],
    [midi, [1, 2, 3, 4], 1],
    [midi, [1, 2, 3, 4], 3],
    [midi + 12, [1, 2, 3], 1],
    [midi - 12, [1, 2, 3, 4], 1],
    [midi, [1, 2, 3, 4], 12],
  ];
  for (const [m, strings, stretch] of attempts) {
    const f = fingerMelody(m, t, pos, strings, stretch);
    if (f) return { ...f, midi: m };
  }
  return null;
}
