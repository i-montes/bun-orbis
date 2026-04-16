import type { OllamaTool } from '../../../providers/ollama/provider'

export const MEMORY_DEFINITIONS: OllamaTool[] = [
  {
    type: 'function',
    function: {
      name: 'directory',
      description:
        'Guarda un recuerdo en la memoria a largo plazo para recordarlo en conversaciones futuras. ' +
        'Úsala cuando el usuario comparte algo importante: un hecho personal, una preferencia, ' +
        'una decisión tomada, una tarea pendiente, o conocimiento relevante del dominio.',
      parameters: {
        type: 'object',
        properties: {
          content: {
            type: 'string',
            description: 'Contenido completo del recuerdo, redactado en tercera persona o como hecho objetivo.',
          },
          memoryType: {
            type: 'string',
            enum: ['FACT', 'EXPERIENCE', 'DECISION', 'TASK', 'WORLD'],
            description:
              'FACT: dato concreto o preferencia. ' +
              'EXPERIENCE: evento vivido. ' +
              'DECISION: elección tomada. ' +
              'TASK: acción pendiente. ' +
              'WORLD: conocimiento general del dominio.',
          },
          summary: {
            type: 'string',
            description: 'Resumen breve en una línea (opcional, para búsquedas rápidas).',
          },
        },
        required: ['content', 'memoryType'],
      },
    },
  },

  {
    type: 'function',
    function: {
      name: 'search_memory',
      description:
        'Busca en la memoria a largo plazo información relacionada con una consulta. ' +
        'Úsala cuando necesites más contexto durante el razonamiento del que ya fue inyectado automáticamente.',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Consulta de búsqueda en lenguaje natural.',
          },
          topK: {
            type: 'number',
            description: 'Número máximo de resultados a devolver (por defecto 5).',
          },
        },
        required: ['query'],
      },
    },
  },

  {
    type: 'function',
    function: {
      name: 'update_memory',
      description:
        'Actualiza el contenido de un recuerdo existente. ' +
        'Úsala cuando el usuario corrija o amplíe información que ya estaba guardada. ' +
        'Solo invoca esta herramienta si tienes el ID exacto del recuerdo.',
      parameters: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            description: 'ID del recuerdo a actualizar (obtenido de search_memory).',
          },
          content: {
            type: 'string',
            description: 'Nuevo contenido completo del recuerdo.',
          },
        },
        required: ['id', 'content'],
      },
    },
  },

  {
    type: 'function',
    function: {
      name: 'delete_memory',
      description:
        'Elimina permanentemente un recuerdo por su ID. ' +
        'Úsala solo cuando el usuario pida explícitamente olvidar algo, ' +
        'o cuando el dato sea claramente obsoleto. ' +
        'Solo invoca esta herramienta si tienes el ID exacto del recuerdo.',
      parameters: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            description: 'ID del recuerdo a eliminar (obtenido de search_memory).',
          },
        },
        required: ['id'],
      },
    },
  },
]
