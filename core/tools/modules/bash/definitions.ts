import type { OllamaTool } from '../../../providers/ollama/provider'

export const BASH_DEFINITIONS: OllamaTool[] = [
  {
    type: 'function',
    function: {
      name: 'bash',
      description:
        'Ejecuta un comando de shell en el directorio de trabajo activo. ' +
        'Usa bun como runtime. Cada llamada es un proceso independiente: ' +
        'las variables de entorno y los cambios de directorio (cd) NO persisten entre llamadas. ' +
        'Para encadenar pasos usa && o ; en un único comando. ' +
        'Ideal para instalar dependencias, compilar, ejecutar tests, listar directorios o cualquier operación de sistema.',
      parameters: {
        type: 'object',
        properties: {
          command: {
            type: 'string',
            description: 'Comando de shell a ejecutar. Puede contener pipes, redirects y operadores lógicos.',
          },
          timeout: {
            type: 'number',
            description: 'Tiempo máximo de ejecución en milisegundos (default: 30000, máximo: 120000).',
          },
        },
        required: ['command'],
      },
    },
  },
]
