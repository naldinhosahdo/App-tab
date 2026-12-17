import { VOICE_LABELS } from './PlayerControls';
import type { Voice } from '../types/music';

const HINTS: Record<Voice, string> = {
  melody: 'dedos i, m, a — cordas agudas',
  bass: 'polegar — cordas graves',
  harmony: 'notas do acorde que preenchem',
  percussion: 'x = golpe de polegar/palma nas cordas graves e no tampo (caixa)',
};

export function Legend({ stepsPerMeasure = 8 }: { stepsPerMeasure?: number }) {
  return (
    <ul className="legend">
      {(Object.keys(VOICE_LABELS) as Voice[]).map((v) => (
        <li key={v}>
          <span className={`note voice--${v} ${v === 'percussion' ? 'note--x' : ''}`}>{v === 'percussion' ? 'x' : '3'}</span>
          <strong>{VOICE_LABELS[v]}</strong> <span className="muted">{HINTS[v]}</span>
        </li>
      ))}
      <li className="muted">Cada coluna = 1 {stepsPerMeasure === 16 ? 'semicolcheia' : 'colcheia'} · clique num compasso para tocar a partir dele</li>
    </ul>
  );
}
