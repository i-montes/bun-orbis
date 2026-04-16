import type { OllamaTool } from '../../../providers/ollama/provider'

export const MEMORY_DEFINITIONS: OllamaTool[] = [
  {
    type: 'function',
    function: {
      name: 'memory_manager',
      description:
        'Gestiona la memoria a largo plazo del agente. Úsala para recuperar contexto de conversaciones anteriores o almacenar nuevos datos importantes. ' +
        'Acciones: ' +
        'SAVE (guarda un recuerdo), ' +
        'SEARCH (busca en la memoria), ' +
        'UPDATE (actualiza un recuerdo existente usando su ID), ' +
        'DELETE (elimina permanentemente un recuerdo usando su ID).',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['SAVE', 'SEARCH', 'UPDATE', 'DELETE'],
            description: 'La acción a realizar.',
          },
          payload: {
            type: 'object',
            properties: {
              content: { type: 'string', description: 'Contenido a guardar o actualizar (para SAVE y UPDATE).' },
              memoryType: { type: 'string', enum: ['FACT', 'EXPERIENCE', 'DECISION', 'TASK', 'WORLD'], description: 'Tipo de memoria (solo para SAVE).' },
              summary: { type: 'string', description: 'Resumen o título corto (solo para SAVE).' },
              query: { type: 'string', description: 'Consulta de búsqueda en lenguaje natural (solo para SEARCH).' },
              topK: { type: 'number', description: 'Cantidad de resultados deseados en SEARCH (default: 5).' },
              id: { type: 'string', description: 'ID del recuerdo (requerido para UPDATE y DELETE).' }
            },
            description: 'Datos necesarios según la acción.'
          }
        },
        required: ['action', 'payload'],
      },
    },
  }
]
