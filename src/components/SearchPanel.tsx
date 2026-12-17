import { useId, useMemo, useState, type FormEvent } from 'react';
import { suggestions } from '../data/catalog';
import { DIFFICULTY_LABELS, STYLE_LABELS } from '../engine/styles';
import type { ArrangeOptions, Difficulty, StyleOption } from '../types/music';

interface Props {
  loading: boolean;
  options: ArrangeOptions;
  onOptionsChange: (o: ArrangeOptions) => void;
  onSearch: (query: string) => void;
}

const EXAMPLES = ['Despacito', 'Ode à Alegria', 'Let It Be', 'Garota de Ipanema', 'Shape of You'];

export function SearchPanel({ loading, options, onOptionsChange, onSearch }: Props) {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const listId = useId();
  const list = useMemo(() => suggestions(query), [query]);

  const submit = (e?: FormEvent, q = query) => {
    e?.preventDefault();
    if (!q.trim()) return;
    setQuery(q);
    setFocused(false);
    onSearch(q);
  };

  return (
    <section className="card search">
      <form onSubmit={submit} className="search__form" role="search">
        <div className="search__field">
          <span className="search__icon" aria-hidden>
            ⌕
          </span>
          <input
            type="search"
            value={query}
            placeholder="Digite o nome da música — ex.: Despacito"
            aria-label="Nome da música"
            aria-autocomplete="list"
            aria-controls={listId}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 150)}
            autoComplete="off"
          />
          {focused && list.length > 0 && (
            <ul className="search__suggestions" id={listId} role="listbox">
              {list.map((e) => (
                <li key={e.spec.title} role="option" aria-selected={false}>
                  <button type="button" onMouseDown={(ev) => ev.preventDefault()} onClick={() => submit(undefined, e.spec.title)}>
                    <strong>{e.spec.title}</strong>
                    <span>{e.spec.artist}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button className="btn btn--primary" type="submit" disabled={loading || !query.trim()}>
          {loading ? <span className="spinner" aria-label="Gerando" /> : '🎸'} Gerar arranjo
        </button>
      </form>

      <OptionsBar options={options} onChange={onOptionsChange} />

      <div className="search__examples">
        <span>Experimente:</span>
        {EXAMPLES.map((ex) => (
          <button key={ex} type="button" className="chip" onClick={() => submit(undefined, ex)}>
            {ex}
          </button>
        ))}
      </div>
    </section>
  );
}

/** Estilo e dificuldade — compartilhado pela busca e pela importação. */
export function OptionsBar({ options, onChange }: { options: ArrangeOptions; onChange: (o: ArrangeOptions) => void }) {
  return (
    <div className="search__options">
      <label>
        Estilo
        <select value={options.style} onChange={(e) => onChange({ ...options, style: e.target.value as StyleOption })}>
          <option value="auto">Automático</option>
          {Object.entries(STYLE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <div className="segmented" role="radiogroup" aria-label="Dificuldade">
        {(Object.keys(DIFFICULTY_LABELS) as Difficulty[]).map((d) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={options.difficulty === d}
            className={options.difficulty === d ? 'is-active' : ''}
            onClick={() => onChange({ ...options, difficulty: d })}
          >
            {DIFFICULTY_LABELS[d]}
          </button>
        ))}
      </div>
    </div>
  );
}
