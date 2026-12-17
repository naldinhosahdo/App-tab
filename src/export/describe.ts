import { NOTE_NAMES_FLAT, NOTE_NAMES_SHARP, parseKey, prefersFlats, mod12 } from '../music/theory';
import type { Arrangement } from '../types/music';

/** "Bm" ou, com capo, "F#m (formas de Em, capo 2)". */
export function describeKey(arr: Pick<Arrangement, 'key' | 'capo'>): string {
  if (!arr.capo) return arr.key;
  const k = parseKey(arr.key);
  const names = prefersFlats(arr.key) ? NOTE_NAMES_FLAT : NOTE_NAMES_SHARP;
  const sounding = names[mod12(k.tonic + arr.capo)] + (k.minor ? 'm' : '');
  return `${sounding} (formas de ${arr.key}, capo ${arr.capo})`;
}

export function fileSlug(title: string): string {
  return (
    title
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'tablatura'
  );
}
