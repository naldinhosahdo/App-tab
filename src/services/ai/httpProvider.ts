import { arrange } from '../../engine/arranger';
import type { ArrangementProvider, ArrangementRequest } from './types';
import { parseArrangement, parseSongSpec } from './validate';

/**
 * Provedor HTTP genérico para uma API de IA musical.
 *
 * Requisição:  POST {baseUrl}/arrangements
 *   { "query": "Despacito", "style": "auto", "difficulty": "medio" }
 *
 * Resposta (uma das duas formas):
 *   { "song": SongSpec }            → o motor local monta a tablatura
 *   { "arrangement": Arrangement }  → tablatura pronta, exibida como veio
 *
 * Mantenha chaves de API no SEU backend; o navegador nunca deve vê-las.
 */
export class HttpArrangementProvider implements ArrangementProvider {
  readonly id = 'http';
  readonly label = 'API de IA';

  constructor(
    private readonly baseUrl: string,
    private readonly timeoutMs = 30000,
  ) {}

  async generate({ query, options }: ArrangementRequest, signal?: AbortSignal) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    signal?.addEventListener('abort', () => controller.abort());
    try {
      const res = await fetch(`${this.baseUrl.replace(/\/$/, '')}/arrangements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, style: options.style, difficulty: options.difficulty }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`API respondeu ${res.status}`);
      const data = (await res.json()) as { song?: unknown; arrangement?: unknown };
      if (data.arrangement) return parseArrangement(data.arrangement);
      return arrange(parseSongSpec(data.song), options, { source: 'ia' });
    } finally {
      clearTimeout(timer);
    }
  }
}
