import type { OllamaTool } from '../../../providers/ollama/provider'

export const LSP_DEFINITIONS: OllamaTool[] = [
  {
    type: 'function',
    function: {
      name: 'lsp',
      description:
        'Proporciona inteligencia de código desde el compilador de TypeScript. ' +
        'Úsalo para obtener errores de tipo y advertencias de un archivo o proyecto, ' +
        'o para buscar todas las referencias a un símbolo en el código.',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['diagnostics', 'references'],
            description:
              '"diagnostics": obtiene errores de tipo y advertencias (ejecuta tsc --noEmit). ' +
              '"references": busca todos los usos de un símbolo en el proyecto.',
          },
          path: {
            type: 'string',
            description:
              'Para "diagnostics": ruta del archivo que se acaba de editar (requerido). ' +
              'Para "references": directorio raíz donde buscar (default: home).',
          },
          symbol: {
            type: 'string',
            description: 'Para "references": nombre exacto del símbolo a buscar (función, clase, variable, tipo).',
          },
          glob: {
            type: 'string',
            description: 'Para "references": patrón glob para acotar los archivos donde buscar (ej: "**/*.ts").',
          },
        },
        required: ['action'],
      },
    },
  },
]
