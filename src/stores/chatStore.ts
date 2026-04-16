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

export const streamingChunks   = map<Record<string, string>>({})
export const streamingThinking = map<Record<string, string>>({})
export const streamingToolCalls = map<Record<string, ToolCallEntry[]>>({})
export const streamingMemory    = map<Record<string, number>>({})

// --- Session Launcher UI ---
export interface ChatSessionPreview {
  id: string;
  title: string;
  createdAt: string;
  messageCount: number;
}
export const isSessionsSearchOpen = atom<boolean>(false)
export const mockSessions = atom<ChatSessionPreview[]>([
  { id: 'sess-123', title: 'Análisis de Código y Refactorización del Router', createdAt: 'Hace 2 ho.', messageCount: 14 },
  { id: 'sess-456', title: 'Investigación sobre Quantum Computing', createdAt: 'Ayer', messageCount: 7 },
  { id: 'sess-789', title: 'Discusión: Patrones de Diseño UI Minimalistas', createdAt: 'Hace 3 días', messageCount: 22 }
])
export function toggleSessionsSearch() {
  isSessionsSearchOpen.set(!isSessionsSearchOpen.get())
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
  const full       = streamingChunks.get()[messageId]    ?? ''
  const thinking   = streamingThinking.get()[messageId]
  const toolCalls  = streamingToolCalls.get()[messageId]
  const memoryCount = streamingMemory.get()[messageId]

  updateMessage(messageId, {
    content: full,
    status:  'done',
    ...(thinking                          ? { thinking }              : {}),
    ...(toolCalls?.length                 ? { toolCalls }             : {}),
    ...(memoryCount !== undefined         ? { memoryCount }           : {}),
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
}
