import type { RawNote } from './types';

/**
 * Extrai a linha melódica de uma gravação completa (voz + instrumentos).
 * Para cada semicolcheia escolhe a nota que começa ali com maior "saliência":
 * intensidade × duração, favorecendo o registro agudo (onde costuma estar a
 * voz) e penalizando saltos grandes em relação à nota anterior.
 */
export function extractMelodyFromMix(notes: RawNote[], t0: number, stepSec: number): RawNote[] {
  const candidates = notes.filter((n) => n.midi >= 55 && n.midi <= 86 && n.end - n.start >= 0.07);
  if (!candidates.length) return [];
  const byStep = new Map<number, RawNote[]>();
  for (const n of candidates) {
    const g = Math.round((n.start - t0) / stepSec);
    byStep.set(g, [...(byStep.get(g) ?? []), n]);
  }
  const salience = (n: RawNote) =>
    n.velocity * Math.min(n.end - n.start, 0.6) * (1 + 0.035 * Math.max(-10, Math.min(20, n.midi - 60)));
  const all = candidates.map(salience).sort((a, b) => a - b);
  const floor = all[Math.floor(all.length * 0.35)] ?? 0; // ignora os ataques mais fracos

  // "Skyline": descarta notas que começam por baixo de uma nota mais aguda e
  // forte que ainda está soando (ex.: acorde entrando sob uma nota longa da voz).
  const sorted = [...candidates].sort((a, b) => a.start - b.start);
  const covered = (n: RawNote) =>
    sorted.some(
      (o) =>
        o !== n &&
        o.start < n.start - 0.04 &&
        o.end > n.start + 0.06 &&
        o.midi > n.midi + 2 &&
        o.velocity >= n.velocity * 0.6,
    );
  for (const [g, list] of byStep) byStep.set(g, list.filter((n) => !covered(n)));

  const steps = [...byStep.keys()].sort((a, b) => a - b);
  const out: RawNote[] = [];
  let prev: RawNote | undefined;
  for (const g of steps) {
    let best: { n: RawNote; s: number } | undefined;
    for (const n of byStep.get(g)!) {
      let s = salience(n);
      if (s < floor) continue;
      if (out.length >= 8) {
        const recentPitches = out.slice(-16).map((o) => o.midi).sort((a, b) => a - b);
        const median = recentPitches[Math.floor(recentPitches.length / 2)];
        if (n.midi < median - 7) s *= 0.4;
      }
      if (prev) {
        const jump = Math.abs(n.midi - prev.midi);
        const recent = n.start - prev.end < 1;
        if (recent && jump > 7) s *= Math.max(0.25, 1 - (jump - 7) * 0.08);
      }
      if (!best || s > best.s) best = { n, s };
    }
    if (!best) continue;
    // a nota anterior termina quando esta começa (linha monofônica)
    if (prev && prev.end > best.n.start) out[out.length - 1] = { ...prev, end: best.n.start };
    out.push(best.n);
    prev = best.n;
  }
  return out;
}

/** Melodia a partir de uma faixa MIDI: a nota mais aguda em cada ataque. */
export function extractMelodyFromTrack(notes: RawNote[]): RawNote[] {
  const sorted = [...notes].sort((a, b) => a.start - b.start || b.midi - a.midi);
  const out: RawNote[] = [];
  for (const n of sorted) {
    const last = out[out.length - 1];
    if (last && Math.abs(last.start - n.start) < 0.01) continue; // acorde: fica a mais aguda
    if (last && last.end > n.start) out[out.length - 1] = { ...last, end: n.start };
    out.push(n);
  }
  return out;
}

/** Faixa MIDI mais provável de conter a melodia. */
export function guessMelodyTrack(
  tracks: { index: number; name: string; instrument: string; noteCount: number; avgPitch: number }[],
): number {
  let best = { index: tracks[0]?.index ?? 0, score: -Infinity };
  for (const t of tracks) {
    if (t.noteCount < 8) continue;
    let score = t.avgPitch;
    if (/melod|vocal|voice|voz|canto|lead|solo|sing/i.test(`${t.name} ${t.instrument}`)) score += 30;
    if (/bass|baixo|drum|bateria|pad|string/i.test(`${t.name} ${t.instrument}`)) score -= 30;
    if (score > best.score) best = { index: t.index, score };
  }
  return best.index;
}
