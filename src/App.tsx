import { useMemo, useState } from 'react';
import { ArrangementHeader } from './components/ArrangementHeader';
import { ExportMenu } from './components/ExportMenu';
import { ImportPanel } from './components/ImportPanel';
import { ValidationPanel } from './components/ValidationPanel';
import { Legend } from './components/Legend';
import { PlayerControls } from './components/PlayerControls';
import { SearchPanel } from './components/SearchPanel';
import { TabView } from './components/TabView';
import { arrangementToText } from './export/text';
import { useArrangement } from './hooks/useArrangement';
import { useImport } from './hooks/useImport';
import { usePlayer } from './hooks/usePlayer';
import type { ArrangeOptions } from './types/music';

type ViewMode = 'grade' | 'texto';
type InputMode = 'busca' | 'arquivo';

export default function App() {
  const { state, generate, providerLabel } = useArrangement();
  const [options, setOptions] = useState<ArrangeOptions>({ style: 'auto', difficulty: 'medio' });
  const [showChords, setShowChords] = useState(true);
  const [view, setView] = useState<ViewMode>('grade');

  const [input, setInput] = useState<InputMode>('arquivo');
  const imp = useImport(options);
  const imported = imp.result && 'arrangement' in imp.result ? imp.result : undefined;

  const searched = state.status === 'ready' ? state.arrangement : undefined;
  const arrangement = input === 'busca' ? searched : imported?.arrangement;
  const reference = input === 'arquivo' ? imported?.reference : undefined;
  const report = input === 'arquivo' ? imported?.report : undefined;
  const player = usePlayer(arrangement, reference);
  const lastQuery = state.status === 'idle' ? '' : state.query;

  const changeOptions = (o: ArrangeOptions) => {
    setOptions(o);
    if (lastQuery) void generate(lastQuery, o);
  };

  const asciiTab = useMemo(
    () => (arrangement && view === 'texto' ? arrangementToText(arrangement, { showChords }) : ''),
    [arrangement, view, showChords],
  );

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand__logo" aria-hidden>
            🎸
          </span>
          <div>
            <h1>TabFinger</h1>
            <p>Tablaturas fingerstyle: baixo, melodia e percussão num só violão</p>
          </div>
        </div>
        <span className="provider" title="Provedor de arranjos ativo">
          ● {providerLabel}
        </span>
      </header>

      <main className="container">
        <div className="segmented segmented--big" role="tablist" aria-label="Origem do arranjo">
          <button role="tab" aria-selected={input === 'arquivo'} className={input === 'arquivo' ? 'is-active' : ''} onClick={() => setInput('arquivo')}>
            🎧 Arranjar a partir do áudio / MIDI
          </button>
          <button role="tab" aria-selected={input === 'busca'} className={input === 'busca' ? 'is-active' : ''} onClick={() => setInput('busca')}>
            🔎 Buscar pelo nome
          </button>
        </div>

        {input === 'arquivo' ? (
          <ImportPanel
            stage={imp.stage}
            transcription={imp.transcription}
            settings={imp.settings}
            options={options}
            onOptionsChange={setOptions}
            onFile={(f) => void imp.load(f)}
            onSettings={imp.setSettings}
            onReset={imp.reset}
          />
        ) : (
          <SearchPanel
            loading={state.status === 'loading'}
            options={options}
            onOptionsChange={changeOptions}
            onSearch={(q) => void generate(q, options)}
          />
        )}

        {input === 'busca' && (
          <p className="notice">
            ⚠️ Pela busca, o app conhece só tom, andamento e acordes — a melodia é <strong>inventada</strong> e não
            corresponde à música. Para um arranjo fiel, use <strong>Arranjar a partir do áudio / MIDI</strong>.
          </p>
        )}

        {imp.result && 'error' in imp.result && input === 'arquivo' && (
          <section className="card error" role="alert">
            Não foi possível montar o arranjo: {imp.result.error}
          </section>
        )}

        {input === 'busca' && state.status === 'idle' && (
          <section className="empty card">
            <h2>Como funciona</h2>
            <ol>
              <li>
                Digite o nome de uma música e clique em <strong>Gerar arranjo</strong>.
              </li>
              <li>O motor monta uma tablatura de 6 cordas com baixo no polegar, melodia nos dedos e golpes percussivos (x).</li>
              <li>Ouça no reprodutor, ajuste o BPM para estudar devagar e baixe em texto ou PDF.</li>
            </ol>
          </section>
        )}

        {input === 'busca' && state.status === 'loading' && !arrangement && (
          <section className="card loading">
            <span className="spinner" /> Arranjando “{state.query}”…
          </section>
        )}

        {input === 'busca' && state.status === 'error' && (
          <section className="card error" role="alert">
            Não foi possível gerar o arranjo: {state.message}
          </section>
        )}

        {arrangement && (
          <>
            <section className="card">
              <ArrangementHeader arrangement={arrangement} />
            </section>

            {report && reference && (
              <ValidationPanel
                report={report}
                kind={reference.kind}
                mix={player.mix}
                onMix={player.setMix}
                onPlayMeasure={(i) => void player.play(i * arrangement.stepsPerMeasure, (i + 1) * arrangement.stepsPerMeasure)}
              />
            )}

            <div className="sticky">
              <PlayerControls
                state={player.state}
                originalBpm={arrangement.bpm}
                totalMeasures={arrangement.measures.length}
                stepsPerMeasure={arrangement.stepsPerMeasure}
                onToggle={player.toggle}
                onStop={player.stop}
                onBpm={player.setBpm}
                onLoop={player.setLoop}
                onMetronome={player.setMetronome}
                onMute={player.toggleMute}
              />
            </div>

            <section className="card">
              <div className="toolbar">
                <div className="segmented" role="radiogroup" aria-label="Visualização">
                  <button className={view === 'grade' ? 'is-active' : ''} onClick={() => setView('grade')} role="radio" aria-checked={view === 'grade'}>
                    Interativa
                  </button>
                  <button className={view === 'texto' ? 'is-active' : ''} onClick={() => setView('texto')} role="radio" aria-checked={view === 'texto'}>
                    Texto
                  </button>
                </div>
                <label className="switch">
                  <input type="checkbox" checked={showChords} onChange={(e) => setShowChords(e.target.checked)} /> Mostrar acordes
                </label>
                <div className="toolbar__spacer" />
                <ExportMenu arrangement={arrangement} showChords={showChords} />
              </div>

              {view === 'grade' ? (
                <>
                  <Legend stepsPerMeasure={arrangement.stepsPerMeasure} />
                  <TabView
                    arrangement={arrangement}
                    showChords={showChords}
                    currentStep={player.state.currentStep}
                    onMeasureClick={(i) => void player.play(i * arrangement.stepsPerMeasure)}
                    measureScores={report?.measures.map((m) => m.score)}
                  />
                </>
              ) : (
                <pre className="ascii">{asciiTab}</pre>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="footer">
        Arranjos gerados automaticamente para estudo. Respeite os direitos autorais das obras originais.
      </footer>
    </div>
  );
}
