import type { Arrangement, ArrangeOptions } from '../../types/music';

export interface ArrangementRequest {
  /** Texto digitado pelo usuário, ex.: "Despacito" ou "Despacito - Luis Fonsi". */
  query: string;
  options: ArrangeOptions;
}

/**
 * Contrato de um provedor de arranjos. Implemente esta interface para plugar
 * qualquer backend (LLM, modelo de transcrição de áudio, banco de tablaturas…).
 */
export interface ArrangementProvider {
  readonly id: string;
  readonly label: string;
  generate(request: ArrangementRequest, signal?: AbortSignal): Promise<Arrangement>;
}
