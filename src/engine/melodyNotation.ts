import { noteNameToMidi } from '../music/theory';
import type { MelodyNote } from '../types/music';

/**
 * Notação compacta de melodia usada no catálogo (e aceita pela API de IA):
 *   "E4:2 E4:2 F4:2 G4:2 | G4:2 F4:2 E4:2 D4:2 | r:4 C4:4"
 * - `|` separa compassos
 * - `NOTA:passos` (passos = colcheias); `r` = pausa
 */
export function parseMelody(text: string, stepsPerMeasure = 8): MelodyNote[] {
  const notes: MelodyNote[] = [];
  text.split('|').forEach((bar, measure) => {
    let step = 0;
    for (const token of bar.trim().split(/\s+/).filter(Boolean)) {
      const [name, durRaw] = token.split(':');
      const duration = Math.max(1, parseInt(durRaw ?? '1', 10) || 1);
      if (name.toLowerCase() !== 'r') {
        const midi = noteNameToMidi(name);
        if (midi === null) throw new Error(`Nota inválida na melodia: "${token}"`);
        if (step < stepsPerMeasure) notes.push({ measure, step, midi, duration });
      }
      step += duration;
    }
  });
  return notes;
}
