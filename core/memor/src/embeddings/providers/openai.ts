import { EmbeddingError, createLogger, type EmbeddingProviderConfig } from '@orbis/shared';
import type { OrbisEmbeddingProvider } from '../provider.js';

const logger = createLogger('memor:embedding:openai');

export class OpenAIEmbeddingProvider implements OrbisEmbeddingProvider {
  public readonly model: string;
  public readonly dimensions: number;
  private apiKey?: string;
  private baseUrl: string;

  constructor(config: EmbeddingProviderConfig) {
    this.model = config.model;
    this.dimensions = config.dimensions;
    this.apiKey = config.apiKey;
    this.baseUrl = config.baseUrl ?? 'https://api.openai.com';
  }

  async initialize(): Promise<void> {
    const key = this.apiKey || process.env.OPENAI_API_KEY;
    if (!key) {
      throw new EmbeddingError(
        "No se encontró API key para OpenAI. Declara 'apiKey' en el config del provider o define OPENAI_API_KEY en .env",
        'MISSING_API_KEY'
      );
    }
    this.apiKey = key;
  }

  async embed(text: string): Promise<number[]> {
    const [result] = await this.embedMany([text]);
    return result!;
  }

  async embedMany(texts: string[]): Promise<number[][]> {
    if (!this.apiKey) await this.initialize();

    try {
      const res = await fetch(`${this.baseUrl}/v1/embeddings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({ model: this.model, input: texts }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({})) as any;
        this.translateHttpError(res.status, err?.error?.message);
      }

      const data = await res.json() as { data: { embedding: number[]; index: number }[] };
      const embeddings = data.data
        .sort((a, b) => a.index - b.index)
        .map(d => d.embedding);

      for (const embedding of embeddings) {
        if (embedding.length !== this.dimensions) {
          throw new EmbeddingError(
            `OpenAI returned ${embedding.length} dimensions, expected ${this.dimensions}.`,
            'DIMENSION_MISMATCH'
          );
        }
      }

      return embeddings;
    } catch (error: any) {
      if (error instanceof EmbeddingError) throw error;
      throw new EmbeddingError(`OpenAI embed error: ${error.message}`, 'OPENAI_ERROR', error);
    }
  }

  private translateHttpError(status: number, message?: string): never {
    if (status === 401) throw new EmbeddingError('La API key de OpenAI es inválida o ha expirado.', 'UNAUTHORIZED');
    if (status === 429) throw new EmbeddingError('Rate limit de OpenAI alcanzado.', 'RATE_LIMIT');
    throw new EmbeddingError(`OpenAI error ${status}: ${message ?? 'error desconocido'}`, 'OPENAI_ERROR');
  }
}
