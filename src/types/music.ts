/** Corda do violão: 1 = Mi agudo (e), 6 = Mi grave (E). */
export type StringNumber = 1 | 2 | 3 | 4 | 5 | 6;

/** Papel musical de cada nota no arranjo fingerstyle. */
export type Voice = 'bass' | 'melody' | 'harmony' | 'percussion';

export type Style = 'pop' | 'reggaeton' | 'balada' | 'bossa';
export type StyleOption = Style | 'auto';
export type Difficulty = 'facil' | 'medio' | 'avancado';

/** Uma nota (ou golpe percussivo) posicionada na tablatura. */
export interface TabNote {
  /** Posição dentro do compasso (0 .. stepsPerMeasure-1). */
  step: number;
  string: StringNumber;
  /** Casa pressionada (relativa ao capotraste) ou 'x' para percussão. */
  fret: number | 'x';
  voice: Voice;
  /** Altura MIDI real (já considerando o capotraste). Ausente na percussão. */
  midi?: number;
  /** Duração em passos (colcheias). */
  duration: number;
}

export interface ChordMark {
  symbol: string;
  step: number;
}

export interface Measure {
  index: number;
  /** Nome da seção que começa neste compasso (Intro, Verso, Refrão…). */
  section?: string;
  chords: ChordMark[];
  notes: TabNote[];
}

export type ArrangementSource = 'catalogo' | 'gerado' | 'ia' | 'transcricao';

export interface Arrangement {
  id: string;
  title: string;
  artist?: string;
  key: string;
  bpm: number;
  timeSignature: [number, number];
  /** Subdivisão do compasso. 8 = colcheias em 4/4. */
  stepsPerMeasure: number;
  /** Afinação em MIDI, índice 0 = corda 1 (Mi agudo). */
  tuning: number[];
  capo: number;
  style: Style;
  difficulty: Difficulty;
  measures: Measure[];
  source: ArrangementSource;
  /** Avisos e observações exibidos ao usuário. */
  notes: string[];
}

/* ---------- Especificação de música (entrada do arranjador) ---------- */

/** Nota de melodia explícita dentro de uma seção. */
export interface MelodyNote {
  /** Compasso relativo ao início da seção. */
  measure: number;
  step: number;
  midi: number;
  duration: number;
}

export interface SectionSpec {
  name: string;
  /**
   * Um item por compasso. Dois acordes no mesmo compasso são separados
   * por espaço: "F C" = F no 1º tempo, C no 3º tempo.
   */
  chords: string[];
  repeat?: number;
  /** Melodia explícita (opcional). Sem ela, o motor compõe uma linha melódica. */
  melody?: MelodyNote[];
}

export interface SongSpec {
  title: string;
  artist?: string;
  /** Tonalidade, ex.: "Bm", "C", "F#m". */
  key: string;
  bpm: number;
  style?: Style;
  capo?: number;
  /** 8 = colcheias (padrão); 16 = semicolcheias (usado em transcrições). */
  stepsPerMeasure?: number;
  sections: SectionSpec[];
}

export interface ArrangeOptions {
  style: StyleOption;
  difficulty: Difficulty;
}
