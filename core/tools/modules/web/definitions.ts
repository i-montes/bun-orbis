import type { OllamaTool } from '../../../providers/ollama/provider'

export const WEB_DEFINITIONS: OllamaTool[] = [
  {
    type: 'function',
    function: {
      name: 'web_search',
      description:
        'Busca información actualizada en internet usando DuckDuckGo. ' +
        'Úsala cuando el usuario pregunte por eventos recientes, datos que pueden haber cambiado, ' +
        'o cualquier cosa que requiera información más allá de tu conocimiento de entrenamiento. ' +
        'Devuelve títulos, URLs y descripciones de los resultados más relevantes.',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'La consulta de búsqueda en lenguaje natural o palabras clave.',
          },
          topK: {
            type: 'number',
            description: 'Número máximo de resultados a devolver (default: 5, max: 10).',
          },
        },
        required: ['query'],
      },
    },
  },
]
