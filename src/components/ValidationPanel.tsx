import type { ValidationReport } from '../analysis/validation';

interface Props {
  report: ValidationReport;
  kind: 'audio' | 'midi';
  mix: { arrangement: number; reference: number };
  onMix: (m: { arrangement: number; reference: number }) => void;
  onPlayMeasure: (index: number) => void;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;
export const scoreClass = (v: number | null) => (v === null ? '' : v >= 0.85 ? 'good' : v >= 0.6 ? 'warn' : 'bad');

export function ValidationPanel({ report, kind, mix, onMix, onPlayMeasure }: Props) {
  const worst = report.measures
    .filter((m) => m.score !== null && m.score < 0.75)
    .sort((a, b) => a.score! - b.score!)
    .slice(0, 8);
  const original = kind === 'audio' ? 'Original (seu arquivo)' : 'Original (MIDI)';

  return (
    <section className="card validation" aria-label="Validação contra o original">
      <div className="validation__head">
        <h3>Validação contra o original</h3>
        <span className={`score score--${scoreClass(report.overall)}`}>{pct(report.overall)} de fidelidade</span>
      </div>

      <div className="kpis">
        <div>
          <b>{pct(report.melodyNotes ? report.identical / report.melodyNotes : 0)}</b>
          <span>notas da melodia idênticas</span>
          <small>
            {report.identical} de {report.melodyNotes} · {report.octave} em outra oitava · {report.different} diferentes
          </small>
        </div>
        <div>
          <b>{pct(report.harmonyScore)}</b>
          <span>semelhança harmônica</span>
          <small>notas do violão × notas do original, tempo a tempo</small>
        </div>
        <div>
          <b>{pct(report.rhythmScore)}</b>
          <span>precisão rítmica</span>
          <small>desvio médio de {Math.round(report.timingMs)} ms entre o original e a tablatura</small>
        </div>
      </div>

      <div className="mixer">
        <strong>Ouvir e comparar</strong>
        <label>
          {original}
          <input type="range" min={0} max={1} step={0.05} value={mix.reference} onChange={(e) => onMix({ ...mix, reference: +e.target.value })} />
        </label>
        <label>
          Arranjo de violão
          <input type="range" min={0} max={1} step={0.05} value={mix.arrangement} onChange={(e) => onMix({ ...mix, arrangement: +e.target.value })} />
        </label>
        <div className="row">
          <button className="btn btn--small" onClick={() => onMix({ arrangement: 0, reference: 0.9 })}>
            Só original
          </button>
          <button className="btn btn--small" onClick={() => onMix({ arrangement: 0.8, reference: 0.6 })}>
            Os dois juntos
          </button>
          <button className="btn btn--small" onClick={() => onMix({ arrangement: 0.9, reference: 0 })}>
            Só arranjo
          </button>
        </div>
      </div>

      {worst.length > 0 && (
        <div className="worst">
          <span className="muted">Compassos mais diferentes do original (clique para ouvir):</span>
          {worst.map((m) => (
            <button key={m.index} className={`chip chip--${scoreClass(m.score)}`} onClick={() => onPlayMeasure(m.index)}>
              {m.index + 1} · {pct(m.score!)}
            </button>
          ))}
        </div>
      )}
      <p className="muted small">
        Como é medido: cada nota da melodia do original precisa aparecer no mesmo instante da tablatura com a mesma
        altura. {kind === 'audio' && 'No áudio, o "original" é o que o modelo de transcrição ouviu; com voz e vários instrumentos misturados ele pode errar algumas notas, por isso ouça os dois juntos para confirmar.'}
        {kind === 'midi' && 'No MIDI as notas são exatas; diferenças vêm de notas fora da extensão do violão ou levadas para outra oitava.'}
      </p>
    </section>
  );
}
