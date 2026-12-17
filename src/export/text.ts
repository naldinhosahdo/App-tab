import { measureColumns } from '../engine/layout';
import { DIFFICULTY_LABELS, STYLE_LABELS } from '../engine/styles';
import { STRING_LABELS } from '../music/fretboard';
import type { Arrangement } from '../types/music';
import { describeKey } from './describe';

export interface TextOptions {
  showChords: boolean;
  measuresPerLine?: number;
}

/** Gera a tablatura em ASCII clássico (e|---0---|). */
export function arrangementToText(arr: Arrangement, opts: TextOptions): string {
  const perLine = opts.measuresPerLine ?? 4;
  const out: string[] = [];
  out.push(`${arr.title}${arr.artist ? ` — ${arr.artist}` : ''}`);
  out.push('='.repeat(Math.min(72, out[0].length)));
  out.push(`Tom: ${describeKey(arr)}   Andamento: ${arr.bpm} BPM   Compasso: ${arr.timeSignature.join('/')}`);
  out.push(`Afinação: padrão (E A D G B E)${arr.capo ? `   Capotraste: ${arr.capo}ª casa` : ''}`);
  out.push(`Estilo: ${STYLE_LABELS[arr.style]}   Dificuldade: ${DIFFICULTY_LABELS[arr.difficulty]}`);
  out.push('');
  out.push('Legenda: números = casas | x = golpe percussivo (caixa: polegar/palma');
  out.push(`         batendo nas cordas graves e no tampo) | cada coluna = 1 ${arr.stepsPerMeasure === 16 ? 'semicolcheia' : 'colcheia'}`);
  out.push('');

  for (let i = 0; i < arr.measures.length; i += perLine) {
    const group = arr.measures.slice(i, i + perLine);
    const strings = STRING_LABELS.map((l) => `${l}|`);
    let sectionLine = '  ';
    let chordLine = '  ';
    for (const measure of group) {
      const cols = measureColumns(measure, arr.stepsPerMeasure);
      const start = strings[0].length; // posição do 1º caractere do compasso
      const offsets: number[] = [];
      let pos = start + 1;
      const bodies = ['-', '-', '-', '-', '-', '-'];
      for (const col of cols) {
        offsets[col.step] = pos;
        for (let s = 0; s < 6; s++) bodies[s] += (col.cells[s] ?? '').padEnd(col.width, '-') + '-';
        pos += col.width + 1;
      }
      for (let s = 0; s < 6; s++) strings[s] += bodies[s] + '|';
      if (measure.section) sectionLine = place(sectionLine, start, `[${measure.section}]`);
      for (const c of measure.chords) chordLine = place(chordLine, offsets[c.step] ?? start, c.symbol);
    }
    if (sectionLine.trim()) out.push(sectionLine.trimEnd());
    if (opts.showChords) out.push(chordLine.trimEnd());
    out.push(...strings);
    out.push('');
  }
  if (arr.notes.length) {
    out.push('Observações:');
    for (const n of arr.notes) out.push(`- ${n}`);
    out.push('');
  }
  out.push('Gerado por TabFinger');
  return out.join('\n');
}

function place(line: string, at: number, text: string): string {
  let l = line.padEnd(at, ' ');
  // evita sobrepor um rótulo anterior
  if (l.length > at && l.slice(at).trim()) at = l.trimEnd().length + 1;
  l = l.padEnd(at, ' ');
  return l.slice(0, at) + text + l.slice(at + text.length);
}
