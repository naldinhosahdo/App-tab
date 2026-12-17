import { describe, expect, it } from 'vitest';
import { CATALOG, findInCatalog } from '../../data/catalog';
import { arrangementToText } from '../../export/text';
import { parseChord } from '../../music/theory';
import { LocalArrangementProvider, synthesizeSpec } from '../../services/ai/localProvider';
import { parseSongSpec } from '../../services/ai/validate';
import type { Arrangement, Difficulty, Style } from '../../types/music';
import { arrange } from '../arranger';
import { parseMelody } from '../melodyNotation';

const STYLES: Style[] = ['pop', 'reggaeton', 'balada', 'bossa'];
const LEVELS: Difficulty[] = ['facil', 'medio', 'avancado'];

function assertPlayable(arr: Arrangement) {
  for (const m of arr.measures) {
    const byStep = new Map<number, typeof m.notes>();
    for (const n of m.notes) {
      expect(n.step).toBeGreaterThanOrEqual(0);
      expect(n.step).toBeLessThan(arr.stepsPerMeasure);
      if (n.fret !== 'x') {
        expect(n.fret).toBeGreaterThanOrEqual(0);
        expect(n.fret).toBeLessThanOrEqual(15);
        // casa coerente com a altura tocada
        expect(arr.tuning[n.string - 1] + arr.capo + n.fret).toBe(n.midi);
      }
      byStep.set(n.step, [...(byStep.get(n.step) ?? []), n]);
    }
    for (const notes of byStep.values()) {
      const strings = notes.map((n) => n.string);
      expect(new Set(strings).size).toBe(strings.length); // uma nota por corda
      const mel = notes.find((n) => n.voice === 'melody');
      const bass = notes.find((n) => n.voice === 'bass');
      if (mel && bass) {
        expect(bass.string).toBeGreaterThan(mel.string);
        expect(bass.midi!).toBeLessThan(mel.midi!);
      }
      // fôrma de mão: casas pressionadas no mesmo instante cabem em ~6 casas
      const fretted = notes.filter((n) => n.fret !== 'x' && n.fret > 0).map((n) => n.fret as number);
      if (fretted.length > 1) expect(Math.max(...fretted) - Math.min(...fretted)).toBeLessThanOrEqual(7);
    }
  }
}

describe('teoria', () => {
  it('reconhece acordes comuns', () => {
    expect(parseChord('Bm')!.pcs.sort((a, b) => a - b)).toEqual([2, 6, 11]);
    expect(parseChord('Fmaj7')!.pcs.length).toBe(4);
    expect(parseChord('C/G')!.bass).toBe(7);
    expect(parseChord('A7sus4')!.pcs).toContain(2);
  });
  it('lê a notação compacta de melodia', () => {
    const notes = parseMelody('E4:2 r:2 G4:4 | C5:8');
    expect(notes).toEqual([
      { measure: 0, step: 0, midi: 64, duration: 2 },
      { measure: 0, step: 4, midi: 67, duration: 4 },
      { measure: 1, step: 0, midi: 72, duration: 8 },
    ]);
  });
});

describe('arranjador', () => {
  it('encontra Despacito no catálogo', () => {
    expect(findInCatalog('despacito')?.spec.key).toBe('Bm');
    expect(findInCatalog('Despacito - Luis Fonsi')?.spec.title).toBe('Despacito');
  });

  it('combina baixo, melodia e percussão em todos os estilos e níveis', () => {
    const spec = findInCatalog('despacito')!.spec;
    for (const style of STYLES) {
      for (const difficulty of LEVELS) {
        const arr = arrange(spec, { style, difficulty });
        assertPlayable(arr);
        const voices = new Set(arr.measures.flatMap((m) => m.notes.map((n) => n.voice)));
        expect(voices.has('bass')).toBe(true);
        expect(voices.has('melody')).toBe(true);
        expect(voices.has('percussion')).toBe(true);
        if (difficulty !== 'facil') expect(voices.has('harmony')).toBe(true);
      }
    }
  });

  it('todo o catálogo gera tablaturas tocáveis', () => {
    for (const e of CATALOG) assertPlayable(arrange(e.spec, { style: 'auto', difficulty: 'avancado' }));
  });

  it('preserva a melodia explícita (domínio público)', () => {
    const spec = findInCatalog('ode a alegria')!.spec;
    const arr = arrange(spec, { style: 'auto', difficulty: 'medio' });
    const tema = arr.measures.slice(2, 3)[0];
    const mel = tema.notes.filter((n) => n.voice === 'melody').map((n) => n.midi);
    expect(mel).toEqual([64, 64, 65, 67]);
  });

  it('é determinístico para músicas desconhecidas', async () => {
    const p = new LocalArrangementProvider();
    const a = await p.generate({ query: 'Minha Música Inventada', options: { style: 'auto', difficulty: 'medio' } });
    const b = await p.generate({ query: 'minha musica inventada', options: { style: 'auto', difficulty: 'medio' } });
    expect(a.source).toBe('gerado');
    expect(JSON.stringify(a.measures)).toBe(JSON.stringify(b.measures));
    assertPlayable(a);
    for (let i = 0; i < 40; i++) assertPlayable(arrange(synthesizeSpec(`musica ${i}`), { style: 'auto', difficulty: 'avancado' }));
  });

  it('aceita SongSpec vinda de uma API (com melodia em texto)', () => {
    const spec = parseSongSpec({
      title: 'Teste',
      key: 'G',
      bpm: 100,
      sections: [{ name: 'Verso', chords: ['G', 'D', 'Em', 'C'], melody: 'B4:4 D5:4 | A4:8 | G4:8 | E4:8' }],
    });
    const arr = arrange(spec, { style: 'pop', difficulty: 'medio' }, { source: 'ia' });
    assertPlayable(arr);
    expect(arr.measures[0].notes.find((n) => n.voice === 'melody')?.midi).toBe(71);
  });
});

describe('exportação em texto', () => {
  it('gera 6 linhas de corda alinhadas por bloco', () => {
    const arr = arrange(findInCatalog('despacito')!.spec, { style: 'auto', difficulty: 'medio' });
    const txt = arrangementToText(arr, { showChords: true });
    const lines = txt.split('\n');
    const e = lines.findIndex((l) => l.startsWith('e|'));
    const block = lines.slice(e, e + 6);
    expect(block.map((l) => l[0]).join('')).toBe('eBGDAE');
    expect(new Set(block.map((l) => l.length)).size).toBe(1);
    expect(txt).toContain('x');
    expect(lines[e - 1]).toMatch(/Bm/);
  });
});
