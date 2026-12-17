/** Nota detectada no arquivo original, em segundos. */
export interface RawNote {
  start: number;
  end: number;
  midi: number;
  /** 0..1 */
  velocity: number;
  /** Faixa de origem (só para MIDI). */
  track?: number;
}

export interface MidiTrackInfo {
  index: number;
  name: string;
  instrument: string;
  noteCount: number;
  avgPitch: number;
}

export interface Transcription {
  kind: 'audio' | 'midi';
  fileName: string;
  /** Título sugerido (nome do arquivo sem extensão). */
  title: string;
  duration: number;
  /** Todas as notas (sem bateria). */
  notes: RawNote[];
  tracks?: MidiTrackInfo[];
  /** Andamento e início do 1º compasso detectados (ou lidos do MIDI). */
  detectedBpm: number;
  detectedDownbeat: number;
  /** Áudio original para comparação A/B. */
  audio?: AudioBuffer;
  warnings: string[];
}

/** Ajustes que o usuário pode corrigir após a detecção automática. */
export interface ImportSettings {
  bpm: number;
  /** Instante (s) em que cai o 1º tempo de um compasso. */
  downbeat: number;
  /** MIDI: faixa da melodia (-1 = automático). */
  melodyTrack: number;
}

/** Referência usada para validar o arranjo e para tocar o original em sincronia. */
export interface Reference {
  kind: 'audio' | 'midi';
  /** Instante (s) do original que corresponde ao início do compasso 1 do arranjo. */
  t0: number;
  bpm: number;
  stepsPerMeasure: number;
  /** Linha melódica extraída (não quantizada). */
  melody: RawNote[];
  /** Todas as notas do original (para comparar a harmonia). */
  allNotes: RawNote[];
  audio?: AudioBuffer;
}
