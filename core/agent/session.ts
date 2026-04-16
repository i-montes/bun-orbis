import { ollamaChatStream, ollamaChat, type OllamaMessage, type OllamaToolCall } from '../providers/ollama/provider'
import { toolRegistry, memor } from '../tools/index'
import { routerAgent } from './router'
import soulPrompt from '../prompts/soul'
import { createLogger, generateId } from '@orbis/shared'
import { homedir } from 'node:os'
import { resolve, relative } from 'node:path'
import { stat } from 'node:fs/promises'
import type { AgentEvent, AgentSessionConfig, AskQuestion } from './types'
import type { SessionMessageRow } from '../memor/src/store/store'
import { waitForAnswers } from './questions'

const HOME = homedir()

const logger = createLogger('agent:session')

const DEFAULT_MAX_ITER    = 1000
const DEFAULT_INACTIVITY  = 30 * 60 * 1000  // 30 minutos

// ── AgentSession ──────────────────────────────────────────────────────────────

/**
 * Sesión de agente persistente por conversación.
 *
 * - Mantiene el historial completo (mensajes usuario + asistente + tool results).
 * - Procesa mensajes en serie: si llega uno mientras se está procesando otro,
 *   espera a que termine (cadena de promesas).
 * - Ejecuta un loop ReAct: pensar → (tool_call → tool_result)* → respuesta final.
 * - Emite todos los pasos via ReadableStream SSE.
 */
export class AgentSession {
  readonly id: string
  private history: OllamaMessage[] = []
  private lastActivity: number = Date.now()
  private chain: Promise<void> = Promise.resolve()
  private cwd: string = HOME

  constructor(id: string, isNew = true) {
    this.id = id
    if (isNew) {
      try {
        memor.insertSession(id, Date.now())
      } catch (err: any) {
        logger.warn(`No se pudo registrar sesión ${id} en DB: ${err.message}`)
      }
    }
    logger.info(`${isNew ? 'Nueva' : 'Restaurada'} sesión: ${id}`)
  }

  /** Carga el historial desde la DB (síncrono). Llamar desde AgentManager al restaurar. */
  loadHistory(): void {
    try {
      const rows = memor.getSessionMessages(this.id)
      this.history = rows.map((r: SessionMessageRow) => ({
        role: r.role as OllamaMessage['role'],
        content: r.content,
        ...(r.toolCalls ? { tool_calls: r.toolCalls } : {}),
      }))
      logger.info(`Sesión ${this.id}: ${this.history.length} mensajes restaurados`)
    } catch (err: any) {
      logger.warn(`No se pudo restaurar historial de sesión ${this.id}: ${err.message}`)
    }
  }

  /** Genera un nombre para la sesión basado en el primer mensaje (no bloquea). */
  private generateName(firstMessage: string): void {
    ollamaChat({
      messages: [
        { role: 'system', content: 'Responde SOLO con un título corto (máximo 6 palabras) que resuma el tema de esta conversación. Sin puntuación final ni comillas.' },
        { role: 'user', content: firstMessage },
      ],
      stream: false,
    }).then(res => {
      const name = res.message.content.trim().replace(/^["']|["']$/g, '').slice(0, 80)
      memor.updateSession(this.id, { name })
      logger.info(`Sesión ${this.id} renombrada: "${name}"`)
    }).catch(err => {
      logger.warn(`No se pudo generar nombre para sesión ${this.id}: ${err.message}`)
    })
  }

  get lastActiveAt(): number {
    return this.lastActivity
  }

  /**
   * Encola un mensaje de usuario y devuelve el ReadableStream SSE para este turno.
   * El stream se abre inmediatamente; los datos llegan conforme el agente procesa.
   */
  send(userMessage: string, config: AgentSessionConfig = {}): ReadableStream<Uint8Array> {
    const encoder = new TextEncoder()
    let controller: ReadableStreamDefaultController<Uint8Array>

    const stream = new ReadableStream<Uint8Array>({
      start(c) { controller = c },
    })

    // Encadenar este turno después del anterior para procesar en serie
    this.chain = this.chain.then(() =>
      this.reactLoop(userMessage, config, encoder, controller!)
    )

    return stream
  }

  // ── Loop ReAct ──────────────────────────────────────────────────────────────

  private async reactLoop(
    userMessage: string,
    config: AgentSessionConfig,
    encoder: TextEncoder,
    controller: ReadableStreamDefaultController<Uint8Array>,
  ): Promise<void> {
    this.lastActivity = Date.now()
    const maxIter = config.maxIterations ?? DEFAULT_MAX_ITER

    const emit = (event: AgentEvent) => {
      controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`))
    }

    try {
      // Generar nombre en el primer turno (no bloquea)
      if (this.history.length === 0) {
        this.generateName(userMessage)
      }

      // 1. Pre-búsqueda de memoria con el mensaje del usuario
      emit({ type: 'status', phase: 'memory_search', label: 'Buscando en memoria' })
      const memResults = await memor.search(userMessage, { topK: 5, expandGraph: true }).catch(() => [])
      emit({ type: 'memory', count: memResults.length })

      // 2. Enrutar herramientas antes de construir el system message
      emit({ type: 'status', phase: 'routing', label: 'Ejecutando enrutador' })
      const toolsToUse = await routerAgent.route(userMessage, config.model)

      // Herramientas que siempre deben estar disponibles independientemente del router
      for (const name of ['inspect_tool', 'web_search', 'enter_plan_mode', 'ask_user']) {
        if (!toolsToUse.find(t => t.function.name === name)) {
          const def = toolRegistry.getToolsByNames([name])[0]
          if (def) toolsToUse.push(def)
        }
      }

      emit({ type: 'routing', tools: toolsToUse.map(t => t.function.name) })

      // 3. Construir system message con memoria + herramientas activadas inyectadas
      const toolsSection = toolsToUse.length > 0
        ? `\n\n# HERRAMIENTAS ACTIVADAS ESTE TURNO\nLas siguientes herramientas están disponibles. Úsalas cuando sean apropiadas:\n${toolsToUse.map(t => `- **${t.function.name}**: ${t.function.description.split('.')[0]}.`).join('\n')}`
        : ''

      const systemContent =
        memResults.length > 0
          ? `${soulPrompt}${toolsSection}\n\n# CONTEXTO DE MEMORIA\n${memResults.map((r: { memory: { content: any } }) => `- ${r.memory.content}`).join('\n')}`
          : `${soulPrompt}${toolsSection}`

      // 4. Armar mensajes para este turno: system + historial + mensaje nuevo
      const messages: OllamaMessage[] = [
        { role: 'system', content: systemContent },
        ...this.history,
        { role: 'user', content: userMessage },
      ]

      // 5. Loop ReAct
      emit({ type: 'status', phase: 'generating', label: 'Generando respuesta' })
      let iterations = 0
      let emptyRetries = 0
      let hasSuccessfulAction = false

      while (iterations++ < maxIter) {
        let { toolCalls, content, model, durationMs, evalTokens, promptTokens } =
          await this.streamIteration(messages, toolsToUse, config, emit)

        const hasContent = content.trim().length > 0
        const hasTools = toolCalls && toolCalls.length > 0

        if (hasContent || hasTools) {
          hasSuccessfulAction = true
          emptyRetries = 0 // reinicia los reintentos si hubo éxito
        }

        if (!hasTools) {
          if (!hasContent) {
            if (emptyRetries < 2) {
              emptyRetries++
              logger.warn(`Sesión ${this.id}: el modelo no generó contenido ni tool_calls (reintento ${emptyRetries}).`)
              messages.push({
                role: 'user',
                content: '[Sistema]: Tu última respuesta no contuvo texto ni llamadas a herramientas válidas. Es probable que hayas intentado generar un JSON mal formado para una herramienta. Por favor, revisa tus herramientas y vuelve a intentarlo. ',
              })
              continue
            }

            if (!hasSuccessfulAction) {
              // Si nunca generó nada válido a pesar de los reintentos
              logger.warn(`Sesión ${this.id}: el modelo falló múltiples veces en generar salida válida.`)
              emit({
                type: 'error',
                message: 'Error: El modelo no logró generar una respuesta válida (posible JSON mal formado). Si intentabas usar una herramienta (como ask_user), el modelo puede no soportarla correctamente o requiere un prompteo distinto.',
              })
              break
            } else {
               // Si es > 1 y ya habíamos hecho cosas útiles, el modelo simplemente decidió callar. Solo cerramos gracefully.
               content = "He completado la tarea en base a mis herramientas pero no generé texto adicional."
            }
          } else {
            // Tiene contenido, no tiene tools
            const isDone = content.includes('<DONE>') || /tarea\s*completada/i.test(content) || /\bdone\b/i.test(content)
            if (!isDone) {
               logger.info(`Sesión ${this.id}: el modelo generó texto sin tools ni estado DONE. Forzando continuación.`);
               messages.push({ role: 'assistant', content });
               messages.push({ 
                 role: 'user', 
                 content: '[Sistema]: Has dado una respuesta de texto, pero no has marcado la tarea como terminada. Eres un agente autónomo y debes persistir hasta resolver el problema iterativamente. Si un comando falló o hizo timeout (generalmente porque requería interacción humana), busca otra forma de ejecutarlo en modo no-interactivo (ej. flags -y) o propón una alternativa. NO esperes que el usuario ejecute comandos por ti ni respondas solo con el comando en texto. Sigue invocando las herramientas necesarias para avanzar. \n\nSi ya finalizaste definitivamente la tarea, incluye explícitamente la palabra "DONE" o "TAREA COMPLETADA" en tu respuesta para finalizar la ejecución.'
               });
               continue;
            }
          }

          // Respuesta final — guardar en historial, persistir y cerrar
          emit({ type: 'done', model, durationMs, evalTokens, promptTokens })
          this.history.push({ role: 'user',      content: userMessage })
          this.history.push({ role: 'assistant', content })
          this.persistTurn(userMessage, content)
          break
        }

        // Hay tool calls — registrar la llamada del asistente en el hilo
        messages.push({ role: 'assistant', content, tool_calls: toolCalls })

        for (const call of toolCalls || []) {
          const name  = call.function.name
          const input = call.function.arguments

          emit({ type: 'tool_call', name, input })

          // ── Intercepción de set_cwd ──────────────────────────────────────
          if (name === 'set_cwd') {
            const rawPath = String(input.path ?? '').trim()
            const resolved = rawPath ? resolve(HOME, rawPath) : HOME
            let cwdResult: import('./types').AgentEvent

            try {
              const s = await stat(resolved)
              if (!s.isDirectory()) throw new Error(`No es un directorio: ${resolved}`)
              if (!resolved.startsWith(HOME)) throw new Error(`Ruta fuera del home: ${resolved}`)
              this.cwd = resolved
              const rel = relative(HOME, this.cwd)
              cwdResult = { type: 'tool_result', name, ok: true, output: { cwd: this.cwd, rel: rel || '~' } }
            } catch (e: any) {
              cwdResult = { type: 'tool_result', name, ok: false, error: e.message }
            }
            emit(cwdResult)
            messages.push({
              role:    'tool',
              content: cwdResult.ok
                ? `Directorio de trabajo establecido: ${this.cwd}`
                : `Error: ${(cwdResult as any).error}`,
            })
            continue
          }

          // ── Intercepción de ask_user ─────────────────────────────────────
          if (name === 'ask_user') {
            logger.info(`[ask_user] Interceptando invocación. raw input: ${JSON.stringify(input)}`)
            const context   = input.context ? String(input.context) : undefined
            const rawItems  = Array.isArray(input.questions) ? input.questions : []

            logger.info(`[ask_user] rawItems extraidos (es array: ${Array.isArray(input.questions)}): ${JSON.stringify(rawItems)}`)

            // El modelo puede enviar las preguntas como objetos o como JSON strings
            const questions: AskQuestion[] = rawItems.map((item: unknown, i: number) => {
              try {
                const q = typeof item === 'string' ? JSON.parse(item) : item as Record<string, unknown>
                logger.info(`[ask_user] Parseando item ${i}: ${JSON.stringify(q)}`)
                return {
                  id:       String(q.id       ?? `q${i + 1}`),
                  text:     String(q.text      ?? q.question ?? ''),
                  options:  Array.isArray(q.options) ? q.options.map(String) : [],
                  multiple: Boolean(q.multiple ?? false),
                }
              } catch (e: any) {
                logger.error(`[ask_user] Error parseando item ${i}: ${e.message}`, { item })
                return { id: `q${i + 1}`, text: String(item), options: [], multiple: false }
              }
            }).filter((q: AskQuestion) => q.text)

            logger.info(`[ask_user] Preguntas procesadas finales: ${JSON.stringify(questions)}`)

            if (questions.length === 0) {
              logger.warn(`[ask_user] Validación fallida, arreglo questions vacío.`)
              emit({ type: 'tool_result', name, ok: false, error: 'No se proporcionaron preguntas válidas.' })
              messages.push({ role: 'tool', content: 'Error: no se proporcionaron preguntas válidas.' })
              continue
            }

            emit({ type: 'questions', context, questions })
            logger.info(`[ask_user] Evento 'questions' emitido. Esperando respuestas (sessionId: ${this.id})`)

            let answers: Record<string, string[]>
            try {
              answers = await waitForAnswers(this.id)
              logger.info(`[ask_user] Respuestas recibidas de waitForAnswers: ${JSON.stringify(answers)}`)
            } catch (err: any) {
              logger.error(`[ask_user] Error de waitForAnswers: ${err.message}`)
              emit({ type: 'tool_result', name, ok: false, error: err.message })
              messages.push({ role: 'tool', content: `Error: ${err.message}` })
              continue
            }

            // Formatear respuestas como texto para el modelo
            const formatted = questions
              .map(q => {
                const selected = (answers[q.id] ?? []).join(', ') || '(sin respuesta)'
                return `- ${q.text}\n  Respuesta: ${selected}`
              })
              .join('\n')

            const toolContent = `Respuestas del usuario:\n${formatted}`
            emit({ type: 'tool_result', name, ok: true, output: { answers, formatted } })
            messages.push({ role: 'tool', content: toolContent })
            continue
          }

          // Inyectar cwd actual en los argumentos de todas las demás tools
          const enrichedInput = { ...input, _cwd: this.cwd }
          const result = await toolRegistry.execute(name, enrichedInput)

          emit({ type: 'tool_result', name, ok: result.ok, output: result.output, error: result.error })

          // Añadir resultado al hilo para que el modelo lo vea en la siguiente iteración
          messages.push({
            role:    'tool',
            content: result.ok
              ? JSON.stringify(result.output)
              : `Error: ${result.error}\n\n[INSTRUCCIÓN INTERNA]: El uso de la herramienta falló. Analiza el error, corrige los argumentos basándote en el esquema de la herramienta y vuelve a invocarla. No te rindas ni informes al usuario del fallo hasta haberlo intentado al menos 3 veces.`,
          })

          // ── Re-enrutamiento dinámico tras planificación ────────────────
          if (name === 'enter_plan_mode' && result.ok) {
            emit({ type: 'status', phase: 'routing', label: 'Reevaluando herramientas para el plan' })

            // Re-evaluar herramientas pasando el contexto del plan (tarea + pasos)
            const planContext = `Tarea planificada: ${input.task}\nPasos: ${Array.isArray(input.steps) ? input.steps.join('; ') : ''}`
            const newTools = await routerAgent.route(planContext, config.model)

            const addedTools: string[] = []
            for (const t of newTools) {
              if (!toolsToUse.find(existing => existing.function.name === t.function.name)) {
                toolsToUse.push(t)
                addedTools.push(t.function.name)
              }
            }

            if (addedTools.length > 0) {
              emit({ type: 'routing', tools: toolsToUse.map(t => t.function.name) })
              messages.push({
                role: 'system',
                content: `[SISTEMA]: Se han desbloqueado nuevas herramientas basadas en tu plan: ${addedTools.join(', ')}. Tienes el contexto necesario, procede ejecutándolas de forma autónoma hasta finalizar tu flujo. NO pidas al usuario que ejecute los pasos por ti, hazlo tú mismo usando estas herramientas.`
              })
            }
          }
        }

        if (iterations === maxIter) {
          emit({ type: 'error', message: `Límite de ${maxIter} iteraciones alcanzado.` })
        }
      }
    } catch (err: any) {
      logger.error(`Error en sesión ${this.id}: ${err.message}`)
      emit({ type: 'error', message: err.message ?? 'Error desconocido en el agente.' })
    } finally {
      controller.enqueue(encoder.encode('data: [DONE]\n\n'))
      controller.close()
      this.lastActivity = Date.now()
    }
  }

  // ── Una iteración del stream ─────────────────────────────────────────────────

  private async streamIteration(
    messages: OllamaMessage[],
    tools: import('../providers/ollama/provider').OllamaTool[],
    config: AgentSessionConfig,
    emit: (event: AgentEvent) => void,
  ): Promise<{
    toolCalls?: OllamaToolCall[]
    content: string
    model: string
    durationMs?: number
    evalTokens?: number
    promptTokens?: number
  }> {
    let content     = ''
    let model       = ''
    let durationMs: number | undefined
    let evalTokens: number | undefined
    let promptTokens: number | undefined
    let toolCalls: OllamaToolCall[] | undefined

    for await (const chunk of ollamaChatStream({
      messages,
      tools,
      think:  config.think ?? true,
      model:  config.model,
    })) {
      if (chunk.message.thinking) {
        emit({ type: 'thinking', delta: chunk.message.thinking })
      }
      if (chunk.message.content) {
        content += chunk.message.content
        emit({ type: 'content', delta: chunk.message.content })
      }
      if (chunk.message?.tool_calls) {
        console.log(chunk.message?.tool_calls)
        toolCalls = chunk.message.tool_calls
      }
      if (chunk.done) {
        model        = chunk.model
        evalTokens   = chunk.eval_count
        promptTokens = chunk.prompt_eval_count
        if (chunk.total_duration) {
          durationMs = Math.round(chunk.total_duration / 1_000_000)
        }
      }
    }

    return { toolCalls, content, model, durationMs, evalTokens, promptTokens }
  }

  /** Persiste el turno usuario+asistente en la DB. */
  private persistTurn(userMessage: string, assistantContent: string): void {
    const now = Date.now()
    try {
      memor.insertSessionMessage({ id: generateId(), sessionId: this.id, role: 'user',      content: userMessage,       createdAt: now })
      memor.insertSessionMessage({ id: generateId(), sessionId: this.id, role: 'assistant', content: assistantContent,  createdAt: now + 1 })
      memor.updateSession(this.id, { lastActiveAt: now })
    } catch (err: any) {
      logger.warn(`No se pudo persistir turno en sesión ${this.id}: ${err.message}`)
    }
  }

  /** Limpia el historial de la sesión sin destruirla. */
  reset(): void {
    this.history = []
    logger.info(`Sesión ${this.id} reseteada.`)
  }
}

export { DEFAULT_INACTIVITY }
