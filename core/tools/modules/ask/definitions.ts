import type { OllamaTool } from '../../../providers/ollama/provider'

export const ASK_DEFINITIONS: OllamaTool[] = [
  {
    type: 'function',
    function: {
      name: 'ask_user',
      description:
        'Hace preguntas de opción múltiple al usuario para recopilar requisitos o aclarar ambigüedades ' +
        'ANTES de entrar al modo plan o comenzar una tarea compleja. ' +
        'La UI mostrará un panel interactivo: el usuario selecciona opciones y envía sus respuestas. ' +
        'El agente queda en pausa hasta recibir las respuestas. ' +
        'Mínimo 3 preguntas. Úsala cuando la solicitud sea ambigua o requiera decisiones de diseño.',
      parameters: {
        type: 'object',
        properties: {
          context: {
            type: 'string',
            description: 'Breve explicación de por qué se necesita esta información (se muestra al usuario).',
          },
          questions: {
            type: 'array',
            items: { type: 'string' },
            description:
              'Array de objetos de pregunta. Cada elemento es un JSON string con la forma: ' +
              '{"id":"q1","text":"¿Pregunta?","options":["Op A","Op B","Op C"],"multiple":false}. ' +
              '"multiple":true permite seleccionar varias opciones. Mínimo 3 preguntas.',
          },
        },
        required: ['questions'],
      },
    },
  },
]
