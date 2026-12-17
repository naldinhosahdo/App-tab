import { DIFFICULTY_LABELS, STYLE_LABELS } from '../engine/styles';
import { describeKey } from '../export/describe';
import type { Arrangement } from '../types/music';

const SOURCE_LABEL: Record<Arrangement['source'], string> = {
  catalogo: 'Catálogo local',
  gerado: 'Progressão estimada',
  ia: 'API de IA',
  transcricao: 'Transcrito do arquivo',
};

export function ArrangementHeader({ arrangement }: { arrangement: Arrangement }) {
  const a = arrangement;
  return (
    <header className="arr-header">
      <div>
        <h2>{a.title}</h2>
        {a.artist && <p className="arr-header__artist">{a.artist}</p>}
      </div>
      <ul className="tags">
        <li>
          <span>Tom</span> {describeKey(a)}
        </li>
        <li>
          <span>Original</span> {a.bpm} BPM
        </li>
        <li>
          <span>Estilo</span> {STYLE_LABELS[a.style]}
        </li>
        <li>
          <span>Nível</span> {DIFFICULTY_LABELS[a.difficulty]}
        </li>
        <li>
          <span>Compassos</span> {a.measures.length}
        </li>
        <li className={`tag--source tag--${a.source}`}>{SOURCE_LABEL[a.source]}</li>
      </ul>
      {a.notes.length > 0 && (
        <ul className="arr-header__notes">
          {a.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </header>
  );
}
