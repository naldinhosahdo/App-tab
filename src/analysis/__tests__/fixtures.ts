import { CATALOG } from '../../data/catalog';
import { parseChord } from '../../music/theory';
import { createRng } from '../../music/random';
import type { RawNote } from '../types';

/**
 * Gabarito: Ode à Alegria (domínio público) com melodia, baixo e acordes,
 * tocada a `bpm`, começando em `offset` segundos — como se fosse uma gravação.
 */
export function odeFixture(bpm: number, offset: number, jitterMs = 0, seed = 1) {
  const spec = CATALOG.find((e) => e.spec.title === 'Ode à Alegria')!.spec;
  const tema = spec.sections.filter((s) => s.melody);
  const eighth = 60 / bpm / 2;
  const measure = eighth * 8;
  const rng = createRng(seed);
  const j = () => ((rng.next() * 2 - 1) * jitterMs) / 1000;
  const melody: RawNote[] = [];
  const accomp: RawNote[] = [];
  const chordsPerMeasure: string[] = [];
  let m0 = 0;
  for (const sec of tema) {
    sec.chords.forEach((c, i) => {
      chordsPerMeasure.push(c);
      const syms = c.split(' ');
      syms.forEach((sym, k) => {
        const ch = parseChord(sym)!;
        const a = offset + (m0 + i) * measure + (k * measure) / syms.length;
        const len = measure / syms.length;
        accomp.push({ start: a + j(), end: a + len * 0.95, midi: 36 + ((ch.root + 12 - 0) % 12) + (ch.root < 4 ? 12 : 0), velocity: 0.8 });
        // acordes em semínimas (região média)
        for (let b = 0; b < len - 1e-6; b += eighth * 2)
          for (const pc of ch.pcs) accomp.push({ start: a + b + j(), end: a + b + eighth * 1.8, midi: 48 + pc, velocity: 0.35 });
      });
    });
    for (const n of sec.melody!) {
      const s = offset + (m0 + n.measure) * measure + n.step * eighth;
      melody.push({ start: s + j(), end: s + n.duration * eighth * 0.95, midi: n.midi + 12, velocity: 0.9 });
    }
    m0 += sec.chords.length;
  }
  return { melody, accomp, all: [...melody, ...accomp].sort((a, b) => a.start - b.start), chordsPerMeasure, measure };
}
