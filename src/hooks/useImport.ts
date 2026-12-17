import { useCallback, useMemo, useState } from 'react';
import { buildFromTranscription, defaultSettings, type ImportResult } from '../analysis/buildFromTranscription';
import { isMidiFile, readMidiFile, transcribeAudioFile } from '../analysis/loaders';
import type { ImportSettings, Transcription } from '../analysis/types';
import type { ArrangeOptions } from '../types/music';

export type ImportStage =
  | { kind: 'idle' }
  | { kind: 'working'; label: string; progress?: number }
  | { kind: 'ready' }
  | { kind: 'error'; message: string };

/** Fluxo de importação: arquivo → transcrição → ajustes → arranjo + validação. */
export function useImport(options: ArrangeOptions) {
  const [stage, setStage] = useState<ImportStage>({ kind: 'idle' });
  const [transcription, setTranscription] = useState<Transcription>();
  const [settings, setSettings] = useState<ImportSettings>();

  const load = useCallback(async (file: File) => {
    setStage({ kind: 'working', label: 'Abrindo o arquivo…' });
    const onProgress = (label: string, progress?: number) => setStage({ kind: 'working', label, progress });
    try {
      const t = isMidiFile(file) ? await readMidiFile(file, onProgress) : await transcribeAudioFile(file, onProgress);
      setTranscription(t);
      setSettings(defaultSettings(t));
      setStage({ kind: 'ready' });
    } catch (err) {
      setStage({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  }, []);

  const result = useMemo<ImportResult | { error: string } | undefined>(() => {
    if (!transcription || !settings) return undefined;
    try {
      return buildFromTranscription(transcription, settings, options);
    } catch (err) {
      return { error: err instanceof Error ? err.message : String(err) };
    }
  }, [transcription, settings, options]);

  const reset = useCallback(() => {
    if (transcription) setSettings(defaultSettings(transcription));
  }, [transcription]);

  return { stage, transcription, settings, setSettings, result, load, reset };
}
