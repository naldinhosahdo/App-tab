import type { Difficulty, StringNumber, Style } from '../types/music';

export interface BassHit {
  step: number;
  tone: 'root' | 'fifth';
}

export interface StylePattern {
  style: Style;
  label: string;
  /** Batidas de baixo (polegar). */
  bass: BassHit[];
  /** Passos com golpe percussivo (caixa no corpo do violão → 'x'). */
  percussion: number[];
  /** Cordas marcadas com 'x' no golpe percussivo. */
  percussionStrings: StringNumber[];
  /** Passos onde notas de harmonia podem preencher o arranjo. */
  fills: number[];
  /** Notas de harmonia simultâneas em cada preenchimento. */
  fillVoices: number;
  /** Ritmos de melodia (passos de ataque em um compasso de 8 colcheias). */
  melodyRhythms: number[][];
}

export const STYLE_LABELS: Record<Style, string> = {
  pop: 'Pop / Folk',
  reggaeton: 'Reggaeton / Latin',
  balada: 'Balada',
  bossa: 'Bossa nova',
};

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  facil: 'Fácil',
  medio: 'Médio',
  avancado: 'Avançado',
};

const R = (step: number): BassHit => ({ step, tone: 'root' });
const F = (step: number): BassHit => ({ step, tone: 'fifth' });

type ByDifficulty<T> = Record<Difficulty, T>;

interface StyleTable {
  bass: ByDifficulty<BassHit[]>;
  percussion: ByDifficulty<number[]>;
  fills: ByDifficulty<number[]>;
  melodyRhythms: number[][];
}

const TABLE: Record<Style, StyleTable> = {
  pop: {
    bass: { facil: [R(0), R(4)], medio: [R(0), F(4)], avancado: [R(0), R(3), F(4)] },
    // caixa nos tempos 2 e 4
    percussion: { facil: [2, 6], medio: [2, 6], avancado: [2, 6] },
    fills: { facil: [], medio: [1, 5], avancado: [1, 3, 5, 7] },
    melodyRhythms: [
      [0, 2, 3, 4, 6],
      [0, 1, 2, 4, 6],
      [0, 2, 4, 5, 6],
      [0, 3, 4, 6, 7],
      [0, 2, 4, 6],
    ],
  },
  reggaeton: {
    // padrão "dembow" (3+3+2): bumbo no 1 e no 3, caixa no "e" do 2 e no 4
    bass: { facil: [R(0), R(4)], medio: [R(0), R(4)], avancado: [R(0), R(4), F(7)] },
    percussion: { facil: [3, 6], medio: [3, 6], avancado: [3, 6] },
    fills: { facil: [], medio: [2], avancado: [1, 2, 5] },
    melodyRhythms: [
      [0, 1, 3, 4, 6],
      [1, 2, 3, 5, 6],
      [0, 2, 3, 5, 6, 7],
      [0, 3, 6],
      [1, 3, 4, 6],
    ],
  },
  balada: {
    bass: { facil: [R(0), R(4)], medio: [R(0), F(4)], avancado: [R(0), F(4), R(7)] },
    percussion: { facil: [2, 6], medio: [2, 6], avancado: [2, 6] },
    fills: { facil: [], medio: [1, 3, 5], avancado: [1, 3, 5, 7] },
    melodyRhythms: [
      [0, 4],
      [0, 2, 4],
      [0, 3, 4, 6],
      [0, 2, 4, 6],
      [0, 6],
    ],
  },
  bossa: {
    bass: { facil: [R(0), F(4)], medio: [R(0), F(3), F(4)], avancado: [R(0), F(3), F(4), R(7)] },
    percussion: { facil: [6], medio: [6], avancado: [2, 6] },
    fills: { facil: [], medio: [1, 5], avancado: [1, 2, 5] },
    melodyRhythms: [
      [0, 3, 6],
      [1, 3, 5],
      [0, 2, 5, 7],
      [2, 3, 6],
      [0, 3, 5],
    ],
  },
};

/** Padrões escritos em colcheias; `stepsPerMeasure` 16 dobra a resolução. */
export function getPattern(style: Style, difficulty: Difficulty, stepsPerMeasure = 8): StylePattern {
  const k = stepsPerMeasure / 8;
  const t = TABLE[style];
  const rhythms =
    difficulty === 'facil'
      ? t.melodyRhythms.map((r) => {
          const even = r.filter((s) => s % 2 === 0);
          return even.length ? even : [0];
        })
      : t.melodyRhythms;
  return {
    style,
    label: STYLE_LABELS[style],
    bass: t.bass[difficulty].map((b) => ({ ...b, step: b.step * k })),
    percussion: t.percussion[difficulty].map((s) => s * k),
    percussionStrings: [4, 5, 6],
    fills: t.fills[difficulty].map((s) => s * k),
    fillVoices: difficulty === 'avancado' ? 2 : 1,
    melodyRhythms: rhythms.map((r) => r.map((s) => s * k)),
  };
}
