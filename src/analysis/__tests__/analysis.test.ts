import { Midi } from '@tonejs/midi';
import { describe, expect, it } from 'vitest';
import { buildFromTranscription, defaultSettings } from '../buildFromTranscription';
import { detectKey } from '../harmony';
import { readMidiFile } from '../loaders';
import { estimateTempo } from '../tempo';
import type { Transcription } from '../types';
import { odeFixture } from './fixtures';

const OPTS = { style: 'pop', difficulty: 'medio' } as const;

function asAudioTranscription(notes: Transcription['notes'], bpm: number, downbeat: number): Transcription {
  const duration = Math.max(...notes.map((n) => n.end)) + 1;
  return { kind: 'audio', fileName: 'ode.wav', title: 'Ode', duration, notes, detectedBpm: bpm, detectedDownbeat: downbeat, warnings: [] };
}

describe('detecção de andamento e compasso', () => {
  for (const [bpm, offset] of [
    [96, 0.43],
    [120, 1.1],
    [84, 0.2],
  ]) {
    it(`encontra ${bpm} BPM com início em ${offset}s`, () => {
      const f = odeFixture(bpm, offset, 15);
      const r = estimateTempo(f.all, Math.max(...f.all.map((n) => n.end)) + 1);
      expect(Math.abs(r.bpm - bpm)).toBeLessThan(1);
      // o 1º tempo do compasso deve cair num início de compasso do gabarito
      const k = Math.round((r.downbeat - offset) / f.measure);
      expect(Math.abs(r.downbeat - (offset + k * f.measure))).toBeLessThan(0.05);
    });
  }
});

describe('transcrição → arranjo (gabarito)', () => {
  it('tonalidade de Dó maior, mesmo com harmônicos no áudio', () => {
    const f = odeFixture(96, 0.4);
    expect(detectKey(f.all).name).toBe('C');
    // simula o que o modelo ouve: 3º harmônico (quinta acima) de cada nota
    const withHarmonics = [...f.all, ...f.all.map((n) => ({ ...n, midi: n.midi + 19, velocity: n.velocity * 0.9 }))];
    const t = asAudioTranscription(withHarmonics, 96, 0.4);
    expect(buildFromTranscription(t, defaultSettings(t), OPTS).arrangement.key).toBe('C');
  });

  it('reproduz a melodia e os acordes do original', () => {
    const f = odeFixture(96, 0.43, 15);
    const tempo = estimateTempo(f.all, 30);
    const t = asAudioTranscription(f.all, tempo.bpm, tempo.downbeat);
    const { arrangement, report } = buildFromTranscription(t, defaultSettings(t), OPTS);
    expect(report.melodyNotes).toBe(f.melody.length);
    expect(report.identical / report.melodyNotes).toBeGreaterThan(0.95);
    expect(report.timingMs).toBeLessThan(25);
    // acordes: compasso a compasso iguais ao gabarito
    const got = arrangement.measures.map((m) => m.chords.map((c) => c.symbol).join(' '));
    const ok = got.filter((c, i) => c === f.chordsPerMeasure[i]).length;
    expect(ok / f.chordsPerMeasure.length).toBeGreaterThan(0.85);
  });

  it('a validação acusa quando o andamento está errado', () => {
    const f = odeFixture(96, 0.43);
    const t = asAudioTranscription(f.all, 96, 0.43);
    const certo = buildFromTranscription(t, defaultSettings(t), OPTS).report;
    const errado = buildFromTranscription(t, { ...defaultSettings(t), bpm: 90 }, OPTS).report;
    expect(certo.overall).toBeGreaterThan(0.9);
    expect(certo.rhythmScore).toBeGreaterThan(0.95);
    expect(errado.rhythmScore).toBeLessThan(0.6);
    expect(errado.overall).toBeLessThan(certo.overall - 0.1);
    // início do compasso deslocado meio tempo também é acusado
    const deslocado = buildFromTranscription(t, { ...defaultSettings(t), downbeat: 0.43 + 0.078 }, OPTS).report;
    expect(deslocado.rhythmScore).toBeLessThan(0.6);
  });

  it('MIDI: notas exatas → melodia 100% idêntica', async () => {
    const f = odeFixture(100, 0);
    const midi = new Midi();
    midi.header.setTempo(100);
    const ppqSec = 60 / 100 / midi.header.ppq;
    const mel = midi.addTrack();
    mel.name = 'Melodia';
    const acc = midi.addTrack();
    acc.name = 'Piano';
    for (const n of f.melody) mel.addNote({ midi: n.midi, ticks: Math.round(n.start / ppqSec), durationTicks: Math.round((n.end - n.start) / ppqSec), velocity: 0.9 });
    for (const n of f.accomp) acc.addNote({ midi: n.midi, ticks: Math.round(n.start / ppqSec), durationTicks: Math.round((n.end - n.start) / ppqSec), velocity: 0.5 });
    const file = new File([midi.toArray() as Uint8Array<ArrayBuffer>], 'ode.mid', { type: 'audio/midi' });
    const t = await readMidiFile(file, () => {});
    expect(t.detectedBpm).toBe(100);
    const { report } = buildFromTranscription(t, defaultSettings(t), OPTS);
    expect(report.melodyNotes).toBe(f.melody.length);
    expect(report.identical).toBe(f.melody.length);
  });
});
