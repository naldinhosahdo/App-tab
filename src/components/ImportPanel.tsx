import { useRef, useState, type DragEvent } from 'react';
import type { ImportSettings, Transcription } from '../analysis/types';
import type { ImportStage } from '../hooks/useImport';
import type { ArrangeOptions } from '../types/music';
import { OptionsBar } from './SearchPanel';

interface Props {
  stage: ImportStage;
  transcription?: Transcription;
  settings?: ImportSettings;
  options: ArrangeOptions;
  onOptionsChange: (o: ArrangeOptions) => void;
  onFile: (f: File) => void;
  onSettings: (s: ImportSettings) => void;
  onReset: () => void;
}

export function ImportPanel(p: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const working = p.stage.kind === 'working';

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    const f = e.dataTransfer.files[0];
    if (f && !working) p.onFile(f);
  };

  const s = p.settings;
  const t = p.transcription;
  const beat = s ? 60 / s.bpm : 0;
  const set = (patch: Partial<ImportSettings>) => s && p.onSettings({ ...s, ...patch });
  const round = (v: number, d = 3) => Math.round(v * 10 ** d) / 10 ** d;

  return (
    <section className="card search">
      <div
        className={`drop ${drag ? 'is-drag' : ''}`}
        onDragOver={(e) => (e.preventDefault(), setDrag(true))}
        onDragLeave={() => setDrag(false)}
        onDrop={onDrop}
      >
        <div>
          <strong>Arraste aqui o arquivo da música</strong>
          <p className="muted">
            Áudio (MP3, WAV, OGG, M4A) — o app escuta e transcreve as notas · ou MIDI (.mid) — notas exatas
          </p>
        </div>
        <button className="btn btn--primary" disabled={working} onClick={() => input.current?.click()}>
          {working ? <span className="spinner" /> : '📂'} Escolher arquivo
        </button>
        <input
          ref={input}
          type="file"
          hidden
          accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac,.mid,.midi,audio/midi"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) p.onFile(f);
            e.target.value = '';
          }}
        />
      </div>
      <p className="muted small">
        🔒 O arquivo é processado no seu navegador e não é enviado a nenhum servidor. Use gravações que você tem direito
        de usar.
      </p>

      {p.stage.kind === 'working' && (
        <div className="progress" role="status">
          <span>{p.stage.label}</span>
          <div className="player__bar">
            <div style={{ width: `${Math.round((p.stage.progress ?? 0) * 100)}%` }} />
          </div>
          {p.stage.progress !== undefined && <span>{Math.round(p.stage.progress * 100)}%</span>}
        </div>
      )}
      {p.stage.kind === 'error' && <div className="error-inline">{p.stage.message}</div>}

      {t && s && !working && (
        <div className="adjust">
          <div className="adjust__head">
            <strong>
              {t.kind === 'midi' ? '🎹' : '🎧'} {t.fileName}
            </strong>
            <span className="muted">
              {t.notes.length} notas detectadas · {Math.round(t.duration)} s
            </span>
          </div>
          <div className="adjust__grid">
            <label>
              Andamento (BPM)
              <div className="row">
                <input type="number" step={0.1} min={30} max={260} value={s.bpm} onChange={(e) => set({ bpm: +e.target.value || s.bpm })} />
                <button className="btn btn--small" onClick={() => set({ bpm: round(s.bpm / 2, 1) })} title="O app contou o dobro">
                  ÷2
                </button>
                <button className="btn btn--small" onClick={() => set({ bpm: round(s.bpm * 2, 1) })} title="O app contou a metade">
                  ×2
                </button>
              </div>
            </label>
            <label>
              Início do compasso 1 (s)
              <div className="row">
                <button className="btn btn--small" onClick={() => set({ downbeat: round(Math.max(0, s.downbeat - beat)) })}>
                  ◀ 1 tempo
                </button>
                <input type="number" step={0.01} min={0} value={round(s.downbeat)} onChange={(e) => set({ downbeat: Math.max(0, +e.target.value) })} />
                <button className="btn btn--small" onClick={() => set({ downbeat: round(s.downbeat + beat) })}>
                  1 tempo ▶
                </button>
              </div>
            </label>
            {t.kind === 'midi' && t.tracks && (
              <label>
                Faixa da melodia
                <select value={s.melodyTrack} onChange={(e) => set({ melodyTrack: +e.target.value })}>
                  <option value={-1}>Automático</option>
                  {t.tracks.map((tr) => (
                    <option key={tr.index} value={tr.index}>
                      {tr.name} — {tr.instrument} ({tr.noteCount} notas)
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <p className="muted small">
            Detectado: {t.detectedBpm} BPM, compasso 1 em {round(t.detectedDownbeat, 2)} s. Se as notas parecerem
            deslocadas, ajuste o andamento ou o início do compasso e compare de novo.{' '}
            <button className="btn btn--link" onClick={p.onReset}>
              Restaurar detecção
            </button>
          </p>
          <OptionsBar options={p.options} onChange={p.onOptionsChange} />
        </div>
      )}
    </section>
  );
}
