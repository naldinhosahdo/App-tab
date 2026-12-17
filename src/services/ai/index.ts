import { HttpArrangementProvider } from './httpProvider';
import { LocalArrangementProvider } from './localProvider';
import type { ArrangementProvider, ArrangementRequest } from './types';

export type { ArrangementProvider, ArrangementRequest } from './types';

/**
 * Serviço de arranjos: usa o provedor configurado em VITE_ARRANGER_PROVIDER e,
 * se a API de IA falhar, recorre ao motor local para o app nunca ficar sem resposta.
 */
export class ArrangementService {
  constructor(
    private readonly primary: ArrangementProvider,
    private readonly fallback?: ArrangementProvider,
  ) {}

  get providerLabel() {
    return this.primary.label;
  }

  async generate(req: ArrangementRequest, signal?: AbortSignal) {
    try {
      return await this.primary.generate(req, signal);
    } catch (err) {
      if (!this.fallback || signal?.aborted) throw err;
      const arr = await this.fallback.generate(req, signal);
      const reason = err instanceof Error ? err.message : String(err);
      return { ...arr, notes: [`${this.primary.label} indisponível (${reason}); usando o motor local.`, ...arr.notes] };
    }
  }
}

export function createArrangementService(env: Record<string, string | undefined> = import.meta.env): ArrangementService {
  const local = new LocalArrangementProvider();
  if (env.VITE_ARRANGER_PROVIDER === 'http' && env.VITE_AI_API_URL) {
    const http = new HttpArrangementProvider(env.VITE_AI_API_URL, Number(env.VITE_AI_TIMEOUT_MS) || 30000);
    return new ArrangementService(http, local);
  }
  return new ArrangementService(local);
}
