import { useCallback, useEffect, useRef, useState } from 'react';
import { TabPlayer } from '../audio/player';
import type { Reference } from '../analysis/types';
import type { Arrangement, Voice } from '../types/music';

export interface PlayerState {
  playing: boolean;
  currentStep: number | null;
  bpm: number;
  loop: boolean;
  metronome: boolean;
  muted: Record<Voice, boolean>;
}

const NO_MUTE: Record<Voice, boolean> = { bass: false, melody: false, harmony: false, percussion: false };

export function usePlayer(arrangement: Arrangement | undefined, reference?: Reference) {
  const [playing, setPlaying] = useState(false);
  const [currentStep, setCurrentStep] = useState<number | null>(null);
  const [bpm, setBpmState] = useState(arrangement?.bpm ?? 90);
  const [loop, setLoopState] = useState(false);
  const [metronome, setMetronomeState] = useState(false);
  const [muted, setMutedState] = useState(NO_MUTE);
  const [mix, setMixState] = useState({ arrangement: 0.9, reference: 0 });
  const resumeAt = useRef<number | null>(null);
  const playerRef = useRef<TabPlayer>();

  if (!playerRef.current) {
    playerRef.current = new TabPlayer({
      onStep: setCurrentStep,
      onEnd: () => {
        setPlaying(false);
        resumeAt.current = null;
      },
    });
  }
  const player = playerRef.current;

  useEffect(() => () => player.dispose(), [player]);

  useEffect(() => {
    if (!arrangement) return;
    player.load(arrangement);
    player.setBpm(arrangement.bpm);
    setBpmState(arrangement.bpm);
    setPlaying(false);
    resumeAt.current = null;
  }, [arrangement, player]);

  useEffect(() => {
    player.setReference(reference ?? null);
    // sem referência: só o arranjo; com referência começa meio a meio
    const next = reference ? { arrangement: 0.8, reference: 0.6 } : { arrangement: 0.9, reference: 0 };
    player.setMix(next.arrangement, next.reference);
    setMixState(next);
  }, [reference, player]);

  const setMix = useCallback(
    (m: { arrangement: number; reference: number }) => {
      player.setMix(m.arrangement, m.reference);
      setMixState(m);
    },
    [player],
  );

  const play = useCallback(
    async (fromStep?: number, toStep?: number) => {
      await player.play(fromStep ?? resumeAt.current ?? 0, toStep);
      setPlaying(true);
    },
    [player],
  );

  const pause = useCallback(() => {
    resumeAt.current = player.pause();
    setPlaying(false);
  }, [player]);

  const toggle = useCallback(() => (player.playing ? pause() : void play()), [player, pause, play]);

  const stop = useCallback(() => {
    player.stop();
    resumeAt.current = null;
    setPlaying(false);
  }, [player]);

  const setBpm = useCallback(
    (v: number) => {
      const clamped = Math.max(30, Math.min(220, Math.round(v) || 30));
      player.setBpm(clamped);
      setBpmState(clamped);
    },
    [player],
  );

  const setLoop = useCallback((v: boolean) => (player.setLoop(v), setLoopState(v)), [player]);
  const setMetronome = useCallback((v: boolean) => (player.setMetronome(v), setMetronomeState(v)), [player]);
  const toggleMute = useCallback(
    (voice: Voice) =>
      setMutedState((m) => {
        const next = { ...m, [voice]: !m[voice] };
        player.setMuted(voice, next[voice]);
        return next;
      }),
    [player],
  );

  // Barra de espaço = play/pause (fora de campos de texto)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.code !== 'Space' || !arrangement || /INPUT|TEXTAREA|SELECT|BUTTON/.test(t.tagName)) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle, arrangement]);

  return {
    state: { playing, currentStep, bpm, loop, metronome, muted } satisfies PlayerState,
    mix,
    setMix,
    play,
    pause,
    toggle,
    stop,
    setBpm,
    setLoop,
    setMetronome,
    toggleMute,
  };
}
