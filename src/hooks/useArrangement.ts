import { useCallback, useMemo, useRef, useState } from 'react';
import { createArrangementService } from '../services/ai';
import type { Arrangement, ArrangeOptions } from '../types/music';

type State =
  | { status: 'idle' }
  | { status: 'loading'; query: string }
  | { status: 'ready'; arrangement: Arrangement; query: string }
  | { status: 'error'; message: string; query: string };

export function useArrangement() {
  const service = useMemo(() => createArrangementService(), []);
  const [state, setState] = useState<State>({ status: 'idle' });
  const abortRef = useRef<AbortController>();

  const generate = useCallback(
    async (query: string, options: ArrangeOptions) => {
      const q = query.trim();
      if (!q) return;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setState((s) => (s.status === 'ready' && s.query === q ? s : { status: 'loading', query: q }));
      try {
        const arrangement = await service.generate({ query: q, options }, controller.signal);
        if (!controller.signal.aborted) setState({ status: 'ready', arrangement, query: q });
      } catch (err) {
        if (controller.signal.aborted) return;
        setState({ status: 'error', query: q, message: err instanceof Error ? err.message : 'Erro desconhecido' });
      }
    },
    [service],
  );

  return { state, generate, providerLabel: service.providerLabel };
}
