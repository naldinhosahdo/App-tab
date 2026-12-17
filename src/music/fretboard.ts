import type { StringNumber } from '../types/music';

/** Afinação padrão E A D G B E em MIDI. Índice 0 = corda 1 (Mi agudo). */
export const STANDARD_TUNING = [64, 59, 55, 50, 45, 40];
export const STRING_LABELS = ['e', 'B', 'G', 'D', 'A', 'E'];
export const MAX_FRET = 15;

export const ALL_STRINGS: StringNumber[] = [1, 2, 3, 4, 5, 6];

export function openMidi(tuning: number[], s: StringNumber, capo = 0): number {
  return tuning[s - 1] + capo;
}

/** Casa (relativa ao capo) para tocar `midi` na corda `s`, ou null. */
export function fretFor(tuning: number[], s: StringNumber, midi: number, capo = 0): number | null {
  const fret = midi - openMidi(tuning, s, capo);
  return fret >= 0 && fret <= MAX_FRET ? fret : null;
}

/** Janela de mão: casas [pos, pos+4]; casa 0 (corda solta) só em posições baixas. */
export function inWindow(fret: number, pos: number, stretch = 0): boolean {
  if (fret === 0) return pos <= 4;
  return fret >= Math.max(1, pos - stretch) && fret <= pos + 4 + stretch;
}
