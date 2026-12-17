import { parseMelody } from '../../engine/melodyNotation';
import type { Arrangement, SectionSpec, SongSpec, Style } from '../../types/music';

const STYLES: Style[] = ['pop', 'reggaeton', 'balada', 'bossa'];

export class InvalidResponseError extends Error {}

const fail = (msg: string): never => {
  throw new InvalidResponseError(`Resposta da API inválida: ${msg}`);
};

/**
 * Valida (e normaliza) uma SongSpec vinda de uma fonte externa.
 * `melody` de cada seção pode ser um array de MelodyNote ou a notação
 * compacta em texto ("E4:2 F4:2 | G4:4 ...").
 */
export function parseSongSpec(raw: unknown): SongSpec {
  if (!raw || typeof raw !== 'object') fail('"song" ausente');
  const r = raw as Record<string, unknown>;
  if (typeof r.title !== 'string' || !r.title) fail('"title" obrigatório');
  if (typeof r.key !== 'string') fail('"key" obrigatório');
  const bpm = Number(r.bpm);
  if (!Number.isFinite(bpm) || bpm < 30 || bpm > 260) fail('"bpm" deve estar entre 30 e 260');
  if (!Array.isArray(r.sections) || r.sections.length === 0) fail('"sections" deve ser uma lista');
  const sections: SectionSpec[] = (r.sections as unknown[]).map((s, i) => {
    const sec = s as Record<string, unknown>;
    if (!Array.isArray(sec.chords) || !sec.chords.every((c) => typeof c === 'string'))
      fail(`sections[${i}].chords deve ser lista de strings`);
    let melody: SectionSpec['melody'];
    if (typeof sec.melody === 'string') melody = parseMelody(sec.melody);
    else if (Array.isArray(sec.melody)) {
      melody = sec.melody.map((n, j) => {
        const note = n as Record<string, unknown>;
        const ok = ['measure', 'step', 'midi', 'duration'].every((k) => Number.isFinite(Number(note[k])));
        if (!ok) fail(`sections[${i}].melody[${j}] inválida`);
        return { measure: +note.measure!, step: +note.step!, midi: +note.midi!, duration: +note.duration! };
      });
    }
    return {
      name: typeof sec.name === 'string' ? sec.name : `Parte ${i + 1}`,
      chords: sec.chords as string[],
      repeat: typeof sec.repeat === 'number' ? sec.repeat : undefined,
      melody,
    };
  });
  return {
    title: r.title as string,
    artist: typeof r.artist === 'string' ? r.artist : undefined,
    key: r.key as string,
    bpm,
    style: STYLES.includes(r.style as Style) ? (r.style as Style) : undefined,
    capo: typeof r.capo === 'number' ? r.capo : undefined,
    sections,
  };
}

/** Validação estrutural mínima de um Arrangement pronto. */
export function parseArrangement(raw: unknown): Arrangement {
  const a = raw as Arrangement;
  if (!a || typeof a !== 'object') fail('"arrangement" ausente');
  if (typeof a.title !== 'string') fail('arrangement.title obrigatório');
  if (!Array.isArray(a.measures)) fail('arrangement.measures obrigatório');
  for (const m of a.measures) {
    if (!Array.isArray(m.notes)) fail('measure.notes obrigatório');
    for (const n of m.notes) {
      if (!(n.string >= 1 && n.string <= 6)) fail('corda fora de 1..6');
      if (n.fret !== 'x' && !(Number.isInteger(n.fret) && n.fret >= 0 && n.fret <= 24)) fail('casa inválida');
    }
  }
  return {
    ...a,
    timeSignature: a.timeSignature ?? [4, 4],
    stepsPerMeasure: a.stepsPerMeasure ?? 8,
    tuning: a.tuning ?? [64, 59, 55, 50, 45, 40],
    capo: a.capo ?? 0,
    style: a.style ?? 'pop',
    difficulty: a.difficulty ?? 'medio',
    notes: a.notes ?? [],
    source: 'ia',
  };
}
