export const NOTE_NAMES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const NOTE_NAMES_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export const mod12 = (n: number) => ((n % 12) + 12) % 12;

/** "F#" → 6, "Bb" → 10. Retorna null se inválido. */
export function parsePitchClass(name: string): number | null {
  const m = /^([A-Ga-g])([#b]*)$/.exec(name.trim());
  if (!m) return null;
  let pc = LETTER_PC[m[1].toUpperCase()];
  for (const acc of m[2]) pc += acc === '#' ? 1 : -1;
  return mod12(pc);
}

/** "C4" → 60, "F#3" → 54 (oitava científica). */
export function noteNameToMidi(name: string): number | null {
  const m = /^([A-Ga-g])([#b]*)(-?\d)$/.exec(name.trim());
  if (!m) return null;
  let semis = LETTER_PC[m[1].toUpperCase()];
  for (const acc of m[2]) semis += acc === '#' ? 1 : -1;
  return (parseInt(m[3], 10) + 1) * 12 + semis;
}

export function midiToName(midi: number, flats = false): string {
  const names = flats ? NOTE_NAMES_FLAT : NOTE_NAMES_SHARP;
  return `${names[mod12(midi)]}${Math.floor(midi / 12) - 1}`;
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/* ------------------------------ Acordes ------------------------------ */

export interface ParsedChord {
  symbol: string;
  root: number;
  bass: number;
  /** Classes de altura do acorde (inclui a fundamental). */
  pcs: number[];
  /** Intervalo da quinta (ou substituta) para baixo alternado. */
  fifth: number;
  minor: boolean;
}

const QUALITIES: Array<[RegExp, number[]]> = [
  [/^(maj7|M7|7M|Δ)$/, [0, 4, 7, 11]],
  [/^(m7b5|ø)$/, [0, 3, 6, 10]],
  [/^(m7|min7|-7)$/, [0, 3, 7, 10]],
  [/^(m9)$/, [0, 3, 7, 10, 2]],
  [/^(m6)$/, [0, 3, 7, 9]],
  [/^(madd9|m\(9\))$/, [0, 3, 7, 2]],
  [/^(m|min|-)$/, [0, 3, 7]],
  [/^(dim7|°7)$/, [0, 3, 6, 9]],
  [/^(dim|°)$/, [0, 3, 6]],
  [/^(aug|\+)$/, [0, 4, 8]],
  [/^(7sus4)$/, [0, 5, 7, 10]],
  [/^(sus4|sus)$/, [0, 5, 7]],
  [/^(sus2)$/, [0, 2, 7]],
  [/^(add9|\(9\)|2)$/, [0, 4, 7, 2]],
  [/^(9)$/, [0, 4, 7, 10, 2]],
  [/^(7)$/, [0, 4, 7, 10]],
  [/^(6)$/, [0, 4, 7, 9]],
  [/^(5)$/, [0, 7]],
  [/^$/, [0, 4, 7]],
];

export function parseChord(symbol: string): ParsedChord | null {
  const s = symbol.trim();
  const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(s);
  if (!m) return null;
  const root = parsePitchClass(m[1]);
  if (root === null) return null;
  const quality = m[2];
  let intervals: number[] | null = null;
  for (const [re, iv] of QUALITIES) {
    if (re.test(quality)) {
      intervals = iv;
      break;
    }
  }
  if (!intervals) {
    // Qualidade desconhecida: usa tríade maior/menor pelo prefixo
    intervals = quality.startsWith('m') && !quality.startsWith('maj') ? [0, 3, 7] : [0, 4, 7];
  }
  const bass = m[3] ? parsePitchClass(m[3]) ?? root : root;
  const fifthIv = intervals.includes(7) ? 7 : intervals.includes(6) ? 6 : intervals.includes(8) ? 8 : 7;
  return {
    symbol: s,
    root,
    bass,
    pcs: Array.from(new Set(intervals.map((i) => mod12(root + i)))),
    fifth: mod12(root + fifthIv),
    minor: intervals.includes(3) && !intervals.includes(4),
  };
}

/* --------------------------- Tonalidade/escala --------------------------- */

export interface ParsedKey {
  tonic: number;
  minor: boolean;
  scale: number[];
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const NAT_MINOR = [0, 2, 3, 5, 7, 8, 10];

export function parseKey(key: string): ParsedKey {
  const m = /^([A-G][#b]?)(m|min)?$/.exec(key.trim());
  const tonic = m ? parsePitchClass(m[1]) ?? 0 : 0;
  const minor = !!(m && m[2]);
  return { tonic, minor, scale: (minor ? NAT_MINOR : MAJOR).map((i) => mod12(tonic + i)) };
}

/** Graus diatônicos → acorde (para gerar progressões quando a música é desconhecida). */
export function diatonicChord(key: ParsedKey, degree: number, flats = false): string {
  const names = flats ? NOTE_NAMES_FLAT : NOTE_NAMES_SHARP;
  const d = ((degree % 7) + 7) % 7;
  const rootPc = key.scale[d];
  const third = mod12(key.scale[(d + 2) % 7] - rootPc);
  const fifth = mod12(key.scale[(d + 4) % 7] - rootPc);
  const suffix = third === 3 ? (fifth === 6 ? 'dim' : 'm') : '';
  return names[rootPc] + suffix;
}

export function prefersFlats(key: string): boolean {
  return /^(F|Bb|Eb|Ab|Db|Gb|Dm|Gm|Cm|Fm|Bbm|Ebm)$/.test(key.trim());
}
