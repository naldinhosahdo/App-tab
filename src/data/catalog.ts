import { parseMelody } from '../engine/melodyNotation';
import { normalize } from '../music/text';
import type { SongSpec } from '../types/music';

export { normalize };

export interface CatalogEntry {
  spec: SongSpec;
  aliases: string[];
  /** Melodia real incluída? (apenas obras em domínio público) */
  hasMelody: boolean;
}

/*
 * Catálogo local de demonstração.
 *
 * Para músicas protegidas por direitos autorais guardamos apenas metadados
 * (tonalidade, andamento aproximado e progressão de acordes) — a linha
 * melódica é composta pelo motor sobre essa harmonia. A melodia original
 * deve vir de uma fonte licenciada ou da sua API de IA (veja README).
 * Obras em domínio público trazem a melodia completa.
 */
const loop = (chords: string[], times: number) => Array.from({ length: times }, () => chords).flat();

export const CATALOG: CatalogEntry[] = [
  {
    aliases: ['despacito', 'luis fonsi', 'daddy yankee'],
    hasMelody: false,
    spec: {
      title: 'Despacito',
      artist: 'Luis Fonsi ft. Daddy Yankee',
      key: 'Bm',
      bpm: 89,
      style: 'reggaeton',
      sections: [
        { name: 'Intro', chords: ['Bm', 'G', 'D', 'A'] },
        { name: 'Verso', chords: loop(['Bm', 'G', 'D', 'A'], 2) },
        { name: 'Pré-refrão', chords: ['Bm', 'G', 'D', 'A'] },
        { name: 'Refrão', chords: loop(['Bm', 'G', 'D', 'A'], 2) },
        { name: 'Final', chords: ['Bm', 'G', 'D A', 'Bm'] },
      ],
    },
  },
  {
    aliases: ['shape of you', 'ed sheeran'],
    hasMelody: false,
    spec: {
      title: 'Shape of You',
      artist: 'Ed Sheeran',
      key: 'C#m',
      bpm: 96,
      style: 'reggaeton',
      sections: [
        { name: 'Intro', chords: ['C#m', 'F#m', 'A', 'B'] },
        { name: 'Verso', chords: loop(['C#m', 'F#m', 'A', 'B'], 2) },
        { name: 'Refrão', chords: loop(['C#m', 'F#m', 'A', 'B'], 2) },
      ],
    },
  },
  {
    aliases: ['let it be', 'beatles'],
    hasMelody: false,
    spec: {
      title: 'Let It Be',
      artist: 'The Beatles',
      key: 'C',
      bpm: 72,
      style: 'balada',
      sections: [
        { name: 'Intro', chords: ['C', 'G', 'Am', 'F', 'C', 'G', 'F C', 'C'] },
        { name: 'Verso', chords: ['C', 'G', 'Am', 'F', 'C', 'G', 'F C', 'C'] },
        { name: 'Refrão', chords: ['Am', 'G', 'F', 'C', 'C', 'G', 'F C', 'C'] },
      ],
    },
  },
  {
    aliases: ['someone like you', 'adele'],
    hasMelody: false,
    spec: {
      title: 'Someone Like You',
      artist: 'Adele',
      key: 'A',
      bpm: 67,
      style: 'balada',
      sections: [
        { name: 'Intro', chords: ['A', 'C#m', 'F#m', 'D'] },
        { name: 'Verso', chords: loop(['A', 'C#m', 'F#m', 'D'], 2) },
        { name: 'Refrão', chords: loop(['A', 'E', 'F#m', 'D'], 2) },
      ],
    },
  },
  {
    aliases: ['wonderwall', 'oasis'],
    hasMelody: false,
    spec: {
      title: 'Wonderwall',
      artist: 'Oasis',
      key: 'Em',
      bpm: 87,
      style: 'pop',
      capo: 2,
      sections: [
        { name: 'Intro', chords: ['Em7', 'G', 'Dsus4', 'A7sus4'] },
        { name: 'Verso', chords: loop(['Em7', 'G', 'Dsus4', 'A7sus4'], 2) },
        { name: 'Refrão', chords: ['C', 'D', 'Em7', 'Em7', 'C', 'D', 'Em7', 'Em7'] },
      ],
    },
  },
  {
    aliases: ['stand by me', 'ben e king'],
    hasMelody: false,
    spec: {
      title: 'Stand By Me',
      artist: 'Ben E. King',
      key: 'A',
      bpm: 118,
      style: 'pop',
      sections: [
        { name: 'Intro', chords: ['A', 'A', 'F#m', 'F#m', 'D', 'E', 'A', 'A'] },
        { name: 'Verso', chords: ['A', 'A', 'F#m', 'F#m', 'D', 'E', 'A', 'A'] },
      ],
    },
  },
  {
    aliases: ['garota de ipanema', 'girl from ipanema', 'tom jobim', 'jobim'],
    hasMelody: false,
    spec: {
      title: 'Garota de Ipanema',
      artist: 'Tom Jobim & Vinicius de Moraes',
      key: 'F',
      bpm: 128,
      style: 'bossa',
      sections: [
        { name: 'A', chords: ['Fmaj7', 'Fmaj7', 'G7', 'G7', 'Gm7', 'Gb7', 'Fmaj7', 'Gb7'] },
        { name: 'A', chords: ['Fmaj7', 'Fmaj7', 'G7', 'G7', 'Gm7', 'Gb7', 'Fmaj7', 'Fmaj7'] },
      ],
    },
  },
  {
    aliases: ['ode a alegria', 'ode to joy', 'hino a alegria', 'beethoven', '9a sinfonia', 'nona sinfonia'],
    hasMelody: true,
    spec: {
      title: 'Ode à Alegria',
      artist: 'Ludwig van Beethoven (domínio público)',
      key: 'C',
      bpm: 100,
      style: 'pop',
      sections: [
        { name: 'Intro', chords: ['C', 'G'] },
        {
          name: 'Tema',
          chords: ['C', 'G', 'C', 'G', 'C', 'G', 'C', 'G C'],
          melody: parseMelody(
            'E4:2 E4:2 F4:2 G4:2 | G4:2 F4:2 E4:2 D4:2 | C4:2 C4:2 D4:2 E4:2 | E4:3 D4:1 D4:4 |' +
              'E4:2 E4:2 F4:2 G4:2 | G4:2 F4:2 E4:2 D4:2 | C4:2 C4:2 D4:2 E4:2 | D4:3 C4:1 C4:4',
          ),
        },
        {
          name: 'Ponte',
          chords: ['G', 'C', 'G', 'C G', 'C', 'G', 'C', 'G C'],
          melody: parseMelody(
            'D4:2 D4:2 E4:2 C4:2 | D4:2 E4:1 F4:1 E4:2 C4:2 | D4:2 E4:1 F4:1 E4:2 D4:2 | C4:2 D4:2 G3:4 |' +
              'E4:2 E4:2 F4:2 G4:2 | G4:2 F4:2 E4:2 D4:2 | C4:2 C4:2 D4:2 E4:2 | D4:3 C4:1 C4:4',
          ),
        },
      ],
    },
  },
  {
    aliases: ['brilha brilha estrelinha', 'brilha brilha', 'twinkle twinkle little star', 'estrelinha'],
    hasMelody: true,
    spec: {
      title: 'Brilha, Brilha Estrelinha',
      artist: 'Tradicional (domínio público)',
      key: 'C',
      bpm: 92,
      style: 'balada',
      sections: [
        {
          name: 'Tema',
          chords: ['C', 'F C', 'F C', 'G C', 'C F', 'C G', 'C F', 'C G', 'C', 'F C', 'F C', 'G C'],
          melody: parseMelody(
            'C4:2 C4:2 G4:2 G4:2 | A4:2 A4:2 G4:4 | F4:2 F4:2 E4:2 E4:2 | D4:2 D4:2 C4:4 |' +
              'G4:2 G4:2 F4:2 F4:2 | E4:2 E4:2 D4:4 | G4:2 G4:2 F4:2 F4:2 | E4:2 E4:2 D4:4 |' +
              'C4:2 C4:2 G4:2 G4:2 | A4:2 A4:2 G4:4 | F4:2 F4:2 E4:2 E4:2 | D4:2 D4:2 C4:4',
          ),
        },
      ],
    },
  },
];

/** Busca aproximada no catálogo local. */
export function findInCatalog(query: string): CatalogEntry | undefined {
  const q = normalize(query);
  if (!q) return undefined;
  let best: { entry: CatalogEntry; score: number } | undefined;
  for (const entry of CATALOG) {
    for (const name of [entry.spec.title, ...entry.aliases]) {
      const n = normalize(name);
      let score = 0;
      if (n === q) score = 100;
      else if (q.includes(n) && n.length >= 4) score = 60 + n.length;
      else if (n.includes(q) && q.length >= 3) score = 40 + q.length;
      if (score && (!best || score > best.score)) best = { entry, score };
    }
  }
  return best?.entry;
}

export function suggestions(query: string, limit = 6): CatalogEntry[] {
  const q = normalize(query);
  if (!q) return CATALOG.slice(0, limit);
  return CATALOG.filter((e) =>
    [e.spec.title, e.spec.artist ?? '', ...e.aliases].some((n) => normalize(n).includes(q)),
  ).slice(0, limit);
}
