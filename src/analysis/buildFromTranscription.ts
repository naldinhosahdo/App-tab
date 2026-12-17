import { arrange } from '../engine/arranger';
import type { Arrangement, ArrangeOptions, MelodyNote, SectionSpec } from '../types/music';
import { detectChords, rankKeys, refineKeyWithChords } from './harmony';
import { extractMelodyFromMix, extractMelodyFromTrack, guessMelodyTrack } from './melody';
import type { ImportSettings, RawNote, Reference, Transcription } from './types';
import { validateArrangement, type ValidationReport } from './validation';

export const IMPORT_STEPS = 16; // semicolcheias: resolução da voz/melodia real
const MAX_MEASURES = 300;
const SECTION_SIZE = 8;

export interface ImportResult {
  arrangement: Arrangement;
  reference: Reference;
  report: ValidationReport;
}

export function defaultSettings(t: Transcription): ImportSettings {
  return { bpm: t.detectedBpm, downbeat: t.detectedDownbeat, melodyTrack: -1 };
}

/** Transcrição + ajustes → SongSpec → arranjo, referência e relatório de validação. */
export function buildFromTranscription(t: Transcription, s: ImportSettings, options: ArrangeOptions): ImportResult {
  const bpm = Math.max(30, Math.min(260, s.bpm));
  const measureSec = (60 / bpm) * 4;
  const stepSec = measureSec / IMPORT_STEPS;
  // início do compasso 1: o compasso (completo) que contém a primeira nota
  let t0 = s.downbeat - Math.ceil(s.downbeat / measureSec - 1e-6) * measureSec;

  let melody: RawNote[];
  if (t.kind === 'midi') {
    const track = s.melodyTrack >= 0 ? s.melodyTrack : guessMelodyTrack(t.tracks ?? []);
    melody = extractMelodyFromTrack(t.notes.filter((n) => n.track === track));
  } else {
    melody = extractMelodyFromMix(t.notes, t0, stepSec);
  }

  // descarta compassos vazios no começo e no fim
  const first = Math.min(...t.notes.map((n) => n.start));
  // o último compasso é o do último ataque (o "rabo" do som não cria compasso)
  const last = Math.max(...t.notes.map((n) => n.start)) + stepSec;
  // tolerância de meia semicolcheia: uma nota levemente antecipada não cria um compasso vazio
  const mStart = Math.max(0, Math.floor((first - t0 + stepSec / 2) / measureSec));
  t0 += mStart * measureSec;
  const warnings = [...t.warnings];
  let count = Math.max(1, Math.ceil((last - t0) / measureSec - 1e-6));
  if (count > MAX_MEASURES) {
    count = MAX_MEASURES;
    warnings.push(`Apenas os primeiros ${MAX_MEASURES} compassos foram arranjados.`);
  }

  const ranking = rankKeys(t.notes);
  let key = ranking[0];
  const windows: Array<[number, number]> = [];
  for (let m = 0; m < count; m++) {
    const a = t0 + m * measureSec;
    windows.push([a, a + measureSec / 2], [a + measureSec / 2, a + measureSec]);
  }
  let halves = detectChords(t.notes, windows, key);
  const refined = refineKeyWithChords(ranking, halves.filter((h): h is string => !!h));
  if (refined.name !== key.name) {
    key = refined;
    halves = detectChords(t.notes, windows, key);
  }
  const tonic = key.name;
  const chords: string[] = [];
  let prev = tonic;
  for (let m = 0; m < count; m++) {
    const a = halves[2 * m] ?? prev;
    const b = halves[2 * m + 1] ?? a;
    chords.push(a === b ? a : `${a} ${b}`);
    prev = b;
  }

  // quantiza a melodia na grade de semicolcheias
  const perMeasure: MelodyNote[][] = Array.from({ length: count }, () => []);
  const used = new Set<number>();
  for (const n of melody) {
    const g = Math.round((n.start - t0) / stepSec);
    if (g < 0 || g >= count * IMPORT_STEPS || used.has(g)) continue;
    used.add(g);
    const m = Math.floor(g / IMPORT_STEPS);
    const step = g % IMPORT_STEPS;
    const duration = Math.max(1, Math.min(IMPORT_STEPS - step, Math.round((n.end - n.start) / stepSec)));
    perMeasure[m].push({ measure: m, step, midi: n.midi, duration });
  }

  const sections: SectionSpec[] = [];
  for (let i = 0; i < count; i += SECTION_SIZE) {
    const j = Math.min(count, i + SECTION_SIZE);
    sections.push({
      name: `Compassos ${i + 1}–${j}`,
      chords: chords.slice(i, j),
      melody: perMeasure.slice(i, j).flatMap((notes, k) => notes.map((n) => ({ ...n, measure: k }))),
    });
  }

  warnings.push(
    t.kind === 'midi'
      ? 'Melodia e ritmo lidos diretamente do MIDI; acordes detectados a partir das notas do arquivo.'
      : 'Notas detectadas automaticamente no áudio. Confira a validação abaixo e ouça o original junto com o arranjo.',
  );

  const arrangement = arrange(
    { title: t.title, key: key.name, bpm: Math.round(bpm * 10) / 10, stepsPerMeasure: IMPORT_STEPS, sections },
    options,
    { source: 'transcricao', notes: warnings },
  );
  const reference: Reference = {
    kind: t.kind,
    t0,
    bpm,
    stepsPerMeasure: IMPORT_STEPS,
    melody,
    allNotes: t.notes,
    audio: t.audio,
  };
  return { arrangement, reference, report: validateArrangement(arrangement, reference) };
}
