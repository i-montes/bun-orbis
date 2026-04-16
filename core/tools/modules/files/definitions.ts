import type { OllamaTool } from '../../../providers/ollama/provider'

export const FILES_DEFINITIONS: OllamaTool[] = [
  {
    type: 'function',
    function: {
      name: 'read_file',
      description:
        'Lee el contenido de un archivo del sistema de archivos. ' +
        'Devuelve el contenido con números de línea para facilitar referencias precisas. ' +
        'Admite lectura parcial mediante offset y limit para archivos grandes.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Ruta absoluta o relativa al archivo a leer.',
          },
          offset: {
            type: 'number',
            description: 'Número de línea desde el cual empezar a leer (0-indexed, default: 0).',
          },
          limit: {
            type: 'number',
            description: 'Máximo de líneas a devolver (default: 200). Usa valores menores para archivos grandes.',
          },
        },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'edit_file',
      description:
        'Realiza una edición dirigida en un archivo reemplazando un fragmento exacto de texto. ' +
        'El old_string debe aparecer exactamente una vez en el archivo para evitar ambigüedad. ' +
        'Si el archivo no existe y old_string está vacío, lo crea con new_string como contenido.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Ruta absoluta o relativa al archivo a editar.',
          },
          old_string: {
            type: 'string',
            description:
              'Fragmento de texto exacto a reemplazar. ' +
              'Debe ser único en el archivo. Incluye suficiente contexto (líneas vecinas) si el fragmento podría repetirse. ' +
              'Deja vacío ("") para crear un archivo nuevo.',
          },
          new_string: {
            type: 'string',
            description: 'Texto que reemplazará a old_string. Para eliminar texto, pasa una cadena vacía.',
          },
        },
        required: ['path', 'old_string', 'new_string'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'write_file',
      description:
        'Crea o sobrescribe completamente un archivo con el contenido dado, ' +
        'o crea un directorio (con todos los intermedios necesarios). ' +
        'A diferencia de edit_file, no necesita conocer el contenido previo: simplemente escribe. ' +
        'Úsala para crear archivos nuevos o para reemplazar un archivo completo de una vez. ' +
        'Ejecuta diagnósticos LSP automáticamente tras escribir archivos TypeScript.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Ruta absoluta o relativa del archivo o directorio a crear.',
          },
          content: {
            type: 'string',
            description: 'Contenido completo del archivo. Omitir o dejar vacío para archivos vacíos.',
          },
          type: {
            type: 'string',
            enum: ['file', 'directory'],
            description: '"file" (default): crea o sobrescribe un archivo. "directory": crea el directorio y todos los intermedios necesarios.',
          },
        },
        required: ['path'],
      },
    },
  },
]
