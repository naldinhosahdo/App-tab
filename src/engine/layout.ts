import type { Measure, Voice } from '../types/music';

export interface TabColumn {
  step: number;
  /** Texto de cada corda (índice 0 = corda 1). null = corda livre. */
  cells: (string | null)[];
  voices: (Voice | null)[];
  /** Largura em caracteres (2 para casas ≥ 10). */
  width: number;
}

/** Converte um compasso em colunas (uma por passo) — usado pela UI e pelas exportações. */
export function measureColumns(measure: Measure, stepsPerMeasure: number): TabColumn[] {
  const cols: TabColumn[] = Array.from({ length: stepsPerMeasure }, (_, step) => ({
    step,
    cells: Array(6).fill(null),
    voices: Array(6).fill(null),
    width: 1,
  }));
  for (const n of measure.notes) {
    const col = cols[n.step];
    if (!col) continue;
    const text = n.fret === 'x' ? 'x' : String(n.fret);
    col.cells[n.string - 1] = text;
    col.voices[n.string - 1] = n.voice;
    col.width = Math.max(col.width, text.length);
  }
  return cols;
}
