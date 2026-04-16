import type { OllamaTool } from '../../../providers/ollama/provider'

export const SYSTEM_DEFINITIONS: OllamaTool[] = [
  {
    type: 'function',
    function: {
      name: 'inspect_tool',
      description: 'Obtiene la documentación y parámetros exactos requeridos de una herramienta registrada.',
      parameters: {
        type: 'object',
        properties: {
          tool_name: {
            type: 'string',
            description: 'Nombre de la herramienta a consultar (ej: memory_manager).',
          }
        },
        required: ['tool_name'],
      },
    },
  }
]
