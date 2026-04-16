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
  },
  {
    type: 'function',
    function: {
      name: 'set_cwd',
      description:
        'Establece el directorio de trabajo actual para esta sesión. ' +
        'Todas las herramientas de archivo (read_file, edit_file, glob, grep, lsp) resolverán ' +
        'rutas relativas desde este directorio. Persiste durante toda la sesión.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Ruta absoluta o relativa (desde HOME) al nuevo directorio de trabajo.',
          },
        },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'enter_plan_mode',
      description:
        'Declara un plan estructurado antes de ejecutar una tarea compleja o con múltiples pasos. ' +
        'DEBES llamarla como primer paso cuando la solicitud involucra más de una acción, ' +
        'requiere varias herramientas, tiene pasos dependientes entre sí, o puede fallar sin un orden claro. ' +
        'No empieces a ejecutar nada sin haber definido el plan primero.',
      parameters: {
        type: 'object',
        properties: {
          task: {
            type: 'string',
            description: 'Descripción concisa de la tarea compleja a realizar.',
          },
          steps: {
            type: 'array',
            items: { type: 'string' },
            description: 'Lista ordenada de pasos que se ejecutarán para completar la tarea.',
          },
          reasoning: {
            type: 'string',
            description: 'Breve justificación de por qué este orden de pasos es el correcto.',
          },
        },
        required: ['task', 'steps'],
      },
    },
  },
]
