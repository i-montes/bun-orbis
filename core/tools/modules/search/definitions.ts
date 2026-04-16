import type { OllamaTool } from '../../../providers/ollama/provider'

export const SEARCH_DEFINITIONS: OllamaTool[] = [
  {
    type: 'function',
    function: {
      name: 'glob',
      description:
        'Encuentra archivos en el sistema de archivos usando patrones glob. ' +
        'Útil para descubrir archivos por nombre o extensión antes de leerlos o editarlos. ' +
        'Soporta wildcards como *, **, ? y rangos de caracteres.',
      parameters: {
        type: 'object',
        properties: {
          pattern: {
            type: 'string',
            description:
              'Patrón glob a buscar. Ejemplos: "**/*.ts", "src/**/*.tsx", "*.json", "lib/**/index.{ts,js}".',
          },
          cwd: {
            type: 'string',
            description: 'Directorio base desde el que buscar (default: directorio de trabajo actual).',
          },
          limit: {
            type: 'number',
            description: 'Máximo de resultados a devolver (default: 100).',
          },
        },
        required: ['pattern'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'grep',
      description:
        'Busca un patrón de texto o expresión regular en el contenido de archivos. ' +
        'Devuelve las líneas que coinciden con su número de línea y archivo. ' +
        'Ideal para encontrar usos de funciones, variables, imports o cualquier texto en el código.',
      parameters: {
        type: 'object',
        properties: {
          pattern: {
            type: 'string',
            description: 'Texto literal o expresión regular a buscar.',
          },
          path: {
            type: 'string',
            description: 'Archivo o directorio donde buscar (default: directorio de trabajo actual).',
          },
          glob: {
            type: 'string',
            description: 'Filtro glob para acotar los archivos donde buscar. Ej: "*.ts", "**/*.tsx".',
          },
          case_insensitive: {
            type: 'string',
            enum: ['true', 'false'],
            description: 'Si es "true", la búsqueda ignora mayúsculas/minúsculas (default: "false").',
          },
          context_lines: {
            type: 'number',
            description: 'Líneas de contexto a mostrar antes y después de cada coincidencia (default: 0, max: 5).',
          },
          limit: {
            type: 'number',
            description: 'Máximo de coincidencias a devolver (default: 50).',
          },
        },
        required: ['pattern'],
      },
    },
  },
]
