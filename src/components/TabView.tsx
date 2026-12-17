import { memo, useEffect, useMemo, useRef } from 'react';
import { measureColumns, type TabColumn } from '../engine/layout';
import { STRING_LABELS } from '../music/fretboard';
import type { Arrangement, Measure } from '../types/music';
import { scoreClass } from './ValidationPanel';

interface Props {
  arrangement: Arrangement;
  showChords: boolean;
  currentStep: number | null;
  onMeasureClick: (index: number) => void;
  /** Fidelidade de cada compasso ao original (0..1), quando houver validação. */
  measureScores?: (number | null)[];
}

export function TabView({ arrangement, showChords, currentStep, onMeasureClick, measureScores }: Props) {
  const spm = arrangement.stepsPerMeasure;
  const columns = useMemo(
    () => arrangement.measures.map((m) => measureColumns(m, spm)),
    [arrangement, spm],
  );
  const activeMeasure = currentStep === null ? -1 : Math.floor(currentStep / spm);
  const containerRef = useRef<HTMLDivElement>(null);

  // acompanha a reprodução rolando até o compasso atual
  useEffect(() => {
    if (activeMeasure < 0) return;
    const el = containerRef.current?.querySelector<HTMLElement>(`[data-measure="${activeMeasure}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 140 || r.bottom > window.innerHeight - 20) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeMeasure]);

  return (
    <div className="tab" ref={containerRef} style={{ ['--steps' as string]: spm }}>
      {arrangement.measures.map((m, i) => (
        <MeasureView
          key={i}
          measure={m}
          columns={columns[i]}
          showChords={showChords}
          activeStep={i === activeMeasure ? currentStep! % spm : null}
          onClick={onMeasureClick}
          score={measureScores?.[i] ?? null}
        />
      ))}
    </div>
  );
}

interface MeasureProps {
  measure: Measure;
  columns: TabColumn[];
  showChords: boolean;
  activeStep: number | null;
  onClick: (index: number) => void;
  score: number | null;
}

const MeasureView = memo(function MeasureView({ measure, columns, showChords, activeStep, onClick, score }: MeasureProps) {
  return (
    <div
      className={`measure ${measure.section ? 'measure--section' : ''} ${activeStep !== null ? 'is-active' : ''} ${score !== null ? `measure--${scoreClass(score)}` : ''}`}
      data-measure={measure.index}
      role="button"
      tabIndex={0}
      title={`Tocar a partir do compasso ${measure.index + 1}`}
      onClick={() => onClick(measure.index)}
      onKeyDown={(e) => (e.key === 'Enter' ? onClick(measure.index) : undefined)}
    >
      <div className="measure__top">
        <span className="measure__num">{measure.index + 1}</span>
        {measure.section && <span className="measure__section">{measure.section}</span>}
        {score !== null && (
          <span className={`measure__score score--${scoreClass(score)}`} title="Fidelidade ao original">
            {Math.round(score * 100)}%
          </span>
        )}
      </div>
      {showChords && (
        <div className="measure__chords">
          {measure.chords.map((c) => (
            <span key={c.step} style={{ gridColumn: c.step + 2 }}>
              {c.symbol}
            </span>
          ))}
        </div>
      )}
      <div className="measure__grid">
        {activeStep !== null && <div className="measure__cursor" style={{ gridColumn: activeStep + 2 }} />}
        {STRING_LABELS.map((label, s) => (
          <div className="string" key={label + s} style={{ gridRow: s + 1 }}>
            <span className="string__label">{label}</span>
          </div>
        ))}
        {columns.flatMap((col) =>
          col.cells.map((cell, s) =>
            cell === null ? null : (
              <span
                key={`${col.step}-${s}`}
                className={`note voice--${col.voices[s]} ${cell === 'x' ? 'note--x' : ''}`}
                style={{ gridColumn: col.step + 2, gridRow: s + 1 }}
              >
                {cell}
              </span>
            ),
          ),
        )}
      </div>
    </div>
  );
});
