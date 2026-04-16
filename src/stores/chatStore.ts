import { atom, map } from 'nanostores'

// --- Tipos base ---

export type MessageRole   = 'user' | 'orchestrator' | 'agent' | 'system'
export type MessageStatus = 'pending' | 'streaming' | 'done' | 'error'
export type AgentStatus   = 'idle' | 'running' | 'done' | 'error'

export interface ToolCallEntry {
  name:    string
  input:   Record<string, unknown>
  result?: {
    ok:      boolean
    output?: unknown
    error?:  string
  }
}

export interface AgentStep {
  id:          string
  agentId:     string
  agentName:   string
  input:       string
  output:      string
  status:      AgentStatus
  expanded:    boolean
  startedAt?:  number
  finishedAt?: number
}

export interface Message {
  id:            string
  role:          MessageRole
  content:       string          // markdown / texto plano
  thinking?:     string          // cadena de razonamiento
  status:        MessageStatus
  timestamp:     number
  evalTokens?:   number          // tokens generados
  promptTokens?: number          // tokens del prompt
  durationMs?:   number          // duración total del turno
  model?:        string          // modelo usado
  memoryCount?:  number          // nodos de memoria consultados
  routingTools?: string[]        // herramientas armadas por el router
  toolCalls?:    ToolCallEntry[] // herramientas invocadas en este turno
  steps?:        AgentStep[]
  attachments?:  Attachment[]
}

export interface Attachment {
  id:   string
  name: string
  type: 'image' | 'file'
  url:  string
}

// --- Stores ---

export const chatMessages    = atom<Message[]>([])
export const currentSessionId = atom<string | null>(null)

// --- Model / context window ---
export const currentModel        = atom<string | null>(null)
export const modelContextLength  = atom<number | null>(null)   // max tokens del modelo
export const lastPromptTokens    = atom<number>(0)             // tokens del último turno

export const streamingChunks    = map<Record<string, string>>({})
export const streamingThinking  = map<Record<string, string>>({})
export const streamingToolCalls = map<Record<string, ToolCallEntry[]>>({})
export const streamingMemory    = map<Record<string, number>>({})
export const streamingRouting   = map<Record<string, string[]>>({})

// --- Session Launcher UI ---
export interface ChatSessionPreview {
  id: string;
  name: string | null;
  createdAt: number;
  lastActiveAt: number | null;
  messageCount: number;
}
export const isSessionsSearchOpen = atom<boolean>(false)
export const sessions = atom<ChatSessionPreview[]>([])
export const sessionsLoading = atom<boolean>(false)

export function toggleSessionsSearch() {
  isSessionsSearchOpen.set(!isSessionsSearchOpen.get())
}

export async function loadSessions(): Promise<void> {
  sessionsLoading.set(true)
  try {
    const res = await fetch('http://localhost:3000/api/sessions')
    if (!res.ok) return
    const data = await res.json() as ChatSessionPreview[]
    sessions.set(data)
  } catch {
    // servidor no disponible — ignorar
  } finally {
    sessionsLoading.set(false)
  }
}

export async function deleteSession(id: string): Promise<void> {
  await fetch(`http://localhost:3000/api/sessions/${id}`, { method: 'DELETE' }).catch(() => {})
  sessions.set(sessions.get().filter(s => s.id !== id))
  if (currentSessionId.get() === id) currentSessionId.set(null)
}

interface SessionMessageRow {
  id: string
  sessionId: string
  role: string
  content: string
  toolCalls: unknown[] | null
  createdAt: number
}

export async function loadSessionMessages(id: string): Promise<void> {
  try {
    const res = await fetch(`/api/sessions/${id}/messages`)
    if (!res.ok) return
    const rows = await res.json() as SessionMessageRow[]

    // Filtrar mensajes system/tool (internos del agente) y mapear al tipo Message
    const messages: Message[] = rows
      .filter(r => r.role === 'user' || r.role === 'assistant')
      .map(r => ({
        id:        r.id,
        role:      r.role === 'assistant' ? 'orchestrator' : 'user' as MessageRole,
        content:   r.content,
        status:    'done' as MessageStatus,
        timestamp: r.createdAt,
      }))

    chatMessages.set(messages)
    currentSessionId.set(id)
    localStorage.setItem('orbis_session_id', id)
  } catch {
    // ignorar si el servidor no responde
  }
}

// --- Acciones ---

export function setSessionId(id: string) {
  currentSessionId.set(id)
}

export function addMessage(msg: Omit<Message, 'id' | 'timestamp'>): Message {
  const newMsg: Message = { ...msg, id: crypto.randomUUID(), timestamp: Date.now() }
  chatMessages.set([...chatMessages.get(), newMsg])
  return newMsg
}

export function updateMessage(id: string, patch: Partial<Message>) {
  chatMessages.set(chatMessages.get().map(m => (m.id === id ? { ...m, ...patch } : m)))
}

export function appendStreamChunk(messageId: string, delta: string) {
  const current = streamingChunks.get()[messageId] ?? ''
  streamingChunks.setKey(messageId, current + delta)
}

export function appendThinkingChunk(messageId: string, delta: string) {
  const current = streamingThinking.get()[messageId] ?? ''
  streamingThinking.setKey(messageId, current + delta)
}

export function setStreamingMemory(messageId: string, count: number) {
  streamingMemory.setKey(messageId, count)
}

export function setStreamingRouting(messageId: string, tools: string[]) {
  streamingRouting.setKey(messageId, tools)
}

export function appendToolCall(messageId: string, call: Omit<ToolCallEntry, 'result'>) {
  const current = streamingToolCalls.get()[messageId] ?? []
  streamingToolCalls.setKey(messageId, [...current, call])
}

export function updateToolResult(
  messageId: string,
  name: string,
  result: { ok: boolean; output?: unknown; error?: string },
) {
  const calls = [...(streamingToolCalls.get()[messageId] ?? [])]
  // Actualiza la última llamada con ese nombre que no tenga resultado aún
  for (let i = calls.length - 1; i >= 0; i--) {
    if (calls[i]!.name === name && !calls[i]!.result) {
      calls[i] = { ...calls[i]!, result }
      break
    }
  }
  streamingToolCalls.setKey(messageId, calls)
}

export function finalizeStream(
  messageId: string,
  meta?: {
    evalTokens?:   number
    promptTokens?: number
    durationMs?:   number
    model?:        string
  },
) {
  const full         = streamingChunks.get()[messageId]    ?? ''
  const thinking     = streamingThinking.get()[messageId]
  const toolCalls    = streamingToolCalls.get()[messageId]
  const memoryCount  = streamingMemory.get()[messageId]
  const routingTools = streamingRouting.get()[messageId]

  updateMessage(messageId, {
    content: full,
    status:  'done',
    ...(thinking                          ? { thinking }              : {}),
    ...(toolCalls?.length                 ? { toolCalls }             : {}),
    ...(memoryCount !== undefined         ? { memoryCount }           : {}),
    ...(routingTools                      ? { routingTools }          : {}),
    ...(meta?.evalTokens   !== undefined  ? { evalTokens:   meta.evalTokens }   : {}),
    ...(meta?.promptTokens !== undefined  ? { promptTokens: meta.promptTokens } : {}),
    ...(meta?.durationMs   !== undefined  ? { durationMs:   meta.durationMs }   : {}),
    ...(meta?.model                       ? { model:        meta.model }         : {}),
  })

  // Limpiar streams temporales
  const del = <T>(store: ReturnType<typeof map<Record<string, T>>>) => {
    const updated = { ...store.get() }
    delete updated[messageId]
    store.set(updated)
  }
  del(streamingChunks)
  del(streamingThinking)
  del(streamingToolCalls)
  del(streamingMemory)
  del(streamingRouting)
}

export function toggleStep(messageId: string, stepId: string) {
  chatMessages.set(
    chatMessages.get().map(m => {
      if (m.id !== messageId) return m
      return { ...m, steps: m.steps?.map(s => s.id === stepId ? { ...s, expanded: !s.expanded } : s) }
    }),
  )
}

export function clearChat() {
  chatMessages.set([])
  currentSessionId.set(null)
  streamingChunks.set({})
  streamingThinking.set({})
  streamingToolCalls.set({})
  streamingMemory.set({})
  streamingRouting.set({})
}
