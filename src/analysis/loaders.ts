import { estimateTempo } from './tempo';
import type { MidiTrackInfo, RawNote, Transcription } from './types';

export type ProgressFn = (stage: string, fraction?: number) => void;

const MAX_SECONDS = 8 * 60;
const titleFrom = (name: string) => name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim() || 'Música importada';

export function isMidiFile(file: File) {
  return /\.(mid|midi)$/i.test(file.name) || /midi/.test(file.type);
}

/**
 * Carrega o modelo Basic Pitch. Os pesos ficam em base64 num arquivo .txt
 * (gerado por scripts/prepare-model.mjs) para funcionar em qualquer hospedagem.
 */
async function loadModel() {
  const tf = await import('@tensorflow/tfjs');
  const base = `${import.meta.env.BASE_URL}models/basic-pitch/`;
  const [manifest, b64] = await Promise.all([
    fetch(`${base}model.json`).then((r) => r.json()),
    fetch(`${base}weights.b64.txt`).then((r) => r.text()),
  ]);
  const bin = atob(b64.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return tf.loadGraphModel(
    tf.io.fromMemory({
      modelTopology: manifest.modelTopology,
      weightSpecs: manifest.weightsManifest.flatMap((g: { weights: unknown[] }) => g.weights),
      weightData: bytes.buffer,
      format: manifest.format,
      generatedBy: manifest.generatedBy,
      convertedBy: manifest.convertedBy,
      signature: manifest.signature,
      userDefinedMetadata: manifest.userDefinedMetadata,
    }),
  );
}

/**
 * Transcreve um arquivo de áudio NO NAVEGADOR com o modelo Basic Pitch
 * (Spotify, Apache-2.0). O arquivo nunca sai do computador do usuário.
 */
export async function transcribeAudioFile(file: File, onProgress: ProgressFn): Promise<Transcription> {
  onProgress('Lendo o áudio…');
  const data = await file.arrayBuffer();
  const decodeCtx = new AudioContext();
  let audio: AudioBuffer;
  try {
    audio = await decodeCtx.decodeAudioData(data.slice(0));
  } catch {
    throw new Error('Não foi possível ler este arquivo de áudio. Tente MP3, WAV, OGG ou M4A.');
  } finally {
    void decodeCtx.close();
  }
  const warnings: string[] = [];
  const seconds = Math.min(audio.duration, MAX_SECONDS);
  if (audio.duration > MAX_SECONDS) warnings.push('Apenas os primeiros 8 minutos foram analisados.');

  // O modelo espera mono a 22.050 Hz
  onProgress('Preparando o áudio…');
  const SR = 22050;
  const offline = new OfflineAudioContext(1, Math.ceil(seconds * SR), SR);
  const src = offline.createBufferSource();
  src.buffer = audio;
  src.connect(offline.destination);
  src.start();
  const mono = (await offline.startRendering()).getChannelData(0);

  onProgress('Carregando o modelo de transcrição…', 0);
  const [bp, graph] = await Promise.all([import('@spotify/basic-pitch'), loadModel()]);
  const model = new bp.BasicPitch(Promise.resolve(graph));
  const frames: number[][] = [];
  const onsets: number[][] = [];
  const contours: number[][] = [];
  await model.evaluateModel(
    mono,
    (f, o, c) => {
      frames.push(...f);
      onsets.push(...o);
      contours.push(...c);
    },
    (p) => onProgress('Ouvindo a música e detectando as notas…', p),
  );
  onProgress('Organizando as notas…', 1);
  const events = bp.noteFramesToTime(
    bp.addPitchBendsToNoteEvents(contours, bp.outputToNotesPoly(frames, onsets, 0.5, 0.3, 5, true, null, null, true)),
  );
  const notes: RawNote[] = events
    .map((e) => ({
      start: e.startTimeSeconds,
      end: e.startTimeSeconds + e.durationSeconds,
      midi: e.pitchMidi,
      velocity: Math.max(0.05, Math.min(1, e.amplitude)),
    }))
    .sort((a, b) => a.start - b.start);
  if (notes.length < 10) throw new Error('Quase nenhuma nota foi detectada. O arquivo tem música audível?');

  const { bpm, downbeat } = estimateTempo(notes, seconds);
  return {
    kind: 'audio',
    fileName: file.name,
    title: titleFrom(file.name),
    duration: seconds,
    notes,
    detectedBpm: bpm,
    detectedDownbeat: downbeat,
    audio,
    warnings,
  };
}

/** Lê um arquivo MIDI: notas exatas, andamento e faixas. */
export async function readMidiFile(file: File, onProgress: ProgressFn): Promise<Transcription> {
  onProgress('Lendo o MIDI…');
  const { Midi } = await import('@tonejs/midi');
  let midi: InstanceType<typeof Midi>;
  try {
    midi = new Midi(await file.arrayBuffer());
  } catch {
    throw new Error('Arquivo MIDI inválido.');
  }
  const warnings: string[] = [];
  const bpm = midi.header.tempos[0]?.bpm ?? 120;
  if (midi.header.tempos.length > 1) warnings.push('O MIDI muda de andamento; foi usado o andamento inicial.');
  const ts = midi.header.timeSignatures[0]?.timeSignature;
  if (ts && (ts[0] !== 4 || ts[1] !== 4)) warnings.push(`Compasso ${ts[0]}/${ts[1]} detectado; o arranjo usa 4/4.`);
  // usa os ticks com andamento constante: grade rítmica exata
  const secPerTick = 60 / bpm / midi.header.ppq;

  const notes: RawNote[] = [];
  const tracks: MidiTrackInfo[] = [];
  midi.tracks.forEach((t, index) => {
    if (t.channel === 9 || t.instrument.percussion || !t.notes.length) return;
    let sum = 0;
    for (const n of t.notes) {
      notes.push({
        start: n.ticks * secPerTick,
        end: (n.ticks + n.durationTicks) * secPerTick,
        midi: n.midi,
        velocity: n.velocity,
        track: index,
      });
      sum += n.midi;
    }
    tracks.push({
      index,
      name: t.name || `Faixa ${index + 1}`,
      instrument: t.instrument.name,
      noteCount: t.notes.length,
      avgPitch: sum / t.notes.length,
    });
  });
  if (!notes.length) throw new Error('O MIDI não tem notas (fora a bateria).');
  notes.sort((a, b) => a.start - b.start);
  return {
    kind: 'midi',
    fileName: file.name,
    title: midi.name?.trim() || titleFrom(file.name),
    duration: Math.max(...notes.map((n) => n.end)),
    notes,
    tracks,
    detectedBpm: Math.round(bpm * 100) / 100,
    detectedDownbeat: 0,
    warnings,
  };
}
