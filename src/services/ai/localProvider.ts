import { findInCatalog, normalize } from '../../data/catalog';
import { arrange } from '../../engine/arranger';
import { createRng, hashString } from '../../music/random';
import { diatonicChord, parseKey, prefersFlats } from '../../music/theory';
import type { SongSpec, Style } from '../../types/music';
import type { ArrangementProvider, ArrangementRequest } from './types';

/**
 * Provedor local (offline). Usa o catálogo embutido quando reconhece a música;
 * caso contrário compõe uma progressão plausível de forma determinística
 * (o mesmo nome sempre gera o mesmo arranjo).
 */
export class LocalArrangementProvider implements ArrangementProvider {
  readonly id = 'local';
  readonly label = 'Motor local';

  async generate({ query, options }: ArrangementRequest) {
    const entry = findInCatalog(query);
    if (entry) {
      const notes = entry.hasMelody
        ? ['Melodia original (obra em domínio público) arranjada com baixo e percussão.']
        : [
            'Harmonia, tom e andamento de referência da música. A linha melódica foi composta pelo motor sobre essa harmonia — conecte uma API de IA para obter a melodia original.',
          ];
      return arrange(entry.spec, options, { source: 'catalogo', notes });
    }
    const spec = synthesizeSpec(query);
    return arrange(spec, options, {
      source: 'gerado',
      notes: [
        `"${spec.title}" não está no catálogo local: tom, andamento e progressão foram estimados. Conecte uma API de IA (veja o README) para arranjos fiéis à música.`,
      ],
    });
  }
}

const MAJOR_PROGRESSIONS = [
  [0, 4, 5, 3], // I V vi IV
  [5, 3, 0, 4], // vi IV I V
  [0, 5, 3, 4], // I vi IV V
  [0, 3, 4, 3], // I IV V IV
  [0, 2, 3, 4], // I iii IV V
];
const MINOR_PROGRESSIONS = [
  [0, 5, 2, 6], // i VI III VII
  [0, 6, 5, 6], // i VII VI VII
  [0, 3, 4, 0], // i iv v i
  [0, 5, 3, 4], // i VI iv v
];
const KEYS = ['C', 'G', 'D', 'A', 'E', 'Am', 'Em', 'Dm', 'Bm'];

function titleCase(s: string) {
  return s
    .trim()
    .split(/\s+/)
    .map((w) => (w.length > 2 ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ')
    .replace(/^./, (c) => c.toUpperCase());
}

export function synthesizeSpec(query: string): SongSpec {
  const rng = createRng(hashString(normalize(query)));
  const key = rng.pick(KEYS);
  const pk = parseKey(key);
  const flats = prefersFlats(key);
  const pick = () => rng.pick(pk.minor ? MINOR_PROGRESSIONS : MAJOR_PROGRESSIONS).map((d) => diatonicChord(pk, d, flats));
  const verse = pick();
  const chorus = pick();
  const bpm = rng.int(70, 112);
  const style: Style = bpm >= 92 ? rng.pick(['pop', 'reggaeton'] as const) : rng.pick(['balada', 'pop', 'bossa'] as const);
  const tonic = diatonicChord(pk, 0, flats);
  const [title, artist] = query.split(/\s+-\s+/);
  return {
    title: titleCase(title || query),
    artist: artist ? titleCase(artist) : undefined,
    key,
    bpm,
    style,
    sections: [
      { name: 'Intro', chords: verse },
      { name: 'Verso', chords: [...verse, ...verse] },
      { name: 'Refrão', chords: [...chorus, ...chorus] },
      { name: 'Final', chords: [chorus[0], chorus[1], `${chorus[2]} ${chorus[3]}`, tonic] },
    ],
  };
}
