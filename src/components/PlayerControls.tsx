import type { Voice } from '../types/music';
import type { PlayerState } from '../hooks/usePlayer';

interface Props {
  state: PlayerState;
  originalBpm: number;
  totalMeasures: number;
  stepsPerMeasure: number;
  onToggle: () => void;
  onStop: () => void;
  onBpm: (bpm: number) => void;
  onLoop: (v: boolean) => void;
  onMetronome: (v: boolean) => void;
  onMute: (v: Voice) => void;
}

export const VOICE_LABELS: Record<Voice, string> = {
  melody: 'Melodia',
  bass: 'Baixo',
  harmony: 'Harmonia',
  percussion: 'Percussão',
};

export function PlayerControls(p: Props) {
  const { state } = p;
  const measure = state.currentStep === null ? null : Math.floor(state.currentStep / p.stepsPerMeasure) + 1;
  const pct = state.currentStep === null ? 0 : ((state.currentStep + 1) / (p.totalMeasures * p.stepsPerMeasure)) * 100;

  return (
    <section className="player card" aria-label="Reprodutor">
      <div className="player__main">
        <button
          className="btn btn--round btn--primary"
          onClick={p.onToggle}
          aria-label={state.playing ? 'Pausar' : 'Tocar'}
          title="Tocar/pausar (barra de espaço)"
        >
          {state.playing ? '❚❚' : '▶'}
        </button>
        <button className="btn btn--round" onClick={p.onStop} aria-label="Parar" title="Parar">
          ■
        </button>
        <div className="player__progress">
          <div className="player__bar">
            <div style={{ width: `${pct}%` }} />
          </div>
          <span>
            Compasso {measure ?? '–'} / {p.totalMeasures}
          </span>
        </div>
      </div>

      <div className="player__tempo">
        <label htmlFor="bpm">Andamento</label>
        <button className="btn btn--small" onClick={() => p.onBpm(state.bpm - 5)} aria-label="Diminuir 5 BPM">
          −5
        </button>
        <input
          id="bpm"
          type="range"
          min={30}
          max={220}
          value={state.bpm}
          onChange={(e) => p.onBpm(+e.target.value)}
        />
        <button className="btn btn--small" onClick={() => p.onBpm(state.bpm + 5)} aria-label="Aumentar 5 BPM">
          +5
        </button>
        <input
          className="player__bpm"
          type="number"
          min={30}
          max={220}
          value={state.bpm}
          onChange={(e) => p.onBpm(+e.target.value)}
          aria-label="BPM"
        />
        <span className="muted">BPM</span>
        {state.bpm !== p.originalBpm && (
          <button className="btn btn--link" onClick={() => p.onBpm(p.originalBpm)}>
            original ({p.originalBpm})
          </button>
        )}
      </div>

      <div className="player__toggles">
        <label className="switch">
          <input type="checkbox" checked={state.loop} onChange={(e) => p.onLoop(e.target.checked)} /> Repetir
        </label>
        <label className="switch">
          <input type="checkbox" checked={state.metronome} onChange={(e) => p.onMetronome(e.target.checked)} /> Metrônomo
        </label>
        <span className="player__sep" />
        {(Object.keys(VOICE_LABELS) as Voice[]).map((v) => (
          <button
            key={v}
            className={`chip chip--voice voice--${v} ${state.muted[v] ? 'is-muted' : ''}`}
            aria-pressed={!state.muted[v]}
            onClick={() => p.onMute(v)}
            title={state.muted[v] ? `Ativar ${VOICE_LABELS[v]}` : `Silenciar ${VOICE_LABELS[v]}`}
          >
            <i /> {VOICE_LABELS[v]}
          </button>
        ))}
      </div>
    </section>
  );
}
