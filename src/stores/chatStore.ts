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

export type ProcessStep =
  | { type: 'status';   label: string; sublabel?: string; done: boolean }
  | { type: 'thinking'; content: string }
  | { type: 'tool';     call: ToolCallEntry }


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
  status:        MessageStatus
  timestamp:     number
  evalTokens?:   number          // tokens generados
  promptTokens?: number          // tokens del prompt
  durationMs?:   number          // duración total del turno
  model?:        string          // modelo usado
  memoryCount?:  number          // nodos de memoria consultados
  routingTools?: string[]        // herramientas armadas por el router
  processSteps?: ProcessStep[]   // hilo secuencial de herramientas y pensamiento
  steps?:        AgentStep[]
  attachments?:  Attachment[]
}

export interface Attachment {
  id:   string
  name: string
  type: 'image' | 'file'
  url:  string
}

// --- Ask questions ---

export interface AskQuestion {
  id:       string
  text:     string
  options:  string[]
  multiple?: boolean
}

export interface ActiveQuestions {
  sessionId: string
  context?:  string
  questions: AskQuestion[]
}

export const activeQuestions = atom<ActiveQuestions | null>(null)

// --- Stores ---

export const chatMessages    = atom<Message[]>([])
export const currentSessionId = atom<string | null>(null)

// --- Model / context window ---
export const currentModel        = atom<string | null>(null)
export const modelContextLength  = atom<number | null>(null)   // max tokens del modelo
export const lastPromptTokens    = atom<number>(0)             // tokens del último turno

export const streamingChunks    = map<Record<string, string>>({})
export const streamingSteps     = map<Record<string, ProcessStep[]>>({})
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

export function setStreamingMemory(messageId: string, count: number) {
  streamingMemory.setKey(messageId, count)
}

export function setStreamingRouting(messageId: string, tools: string[]) {
  streamingRouting.setKey(messageId, tools)
}

export function appendStatusStep(messageId: string, label: string): void {
  const steps = streamingSteps.get()[messageId] ?? []
  streamingSteps.setKey(messageId, [...steps, { type: 'status', label, done: false }])
}

export function completeLastStatusStep(messageId: string, sublabel?: string): void {
  const steps = [...(streamingSteps.get()[messageId] ?? [])]
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i]
    if (step!.type === 'status' && !step!.done) {
      steps[i] = { type: 'status', label: step.label, sublabel, done: true }
      break
    }
  }
  streamingSteps.setKey(messageId, steps)
}

export function appendThinkingChunk(messageId: string, delta: string) {
  const steps = streamingSteps.get()[messageId] ?? []
  const last = steps[steps.length - 1]
  
  if (last?.type === 'thinking') {
    // Append to existing thinking block
    const updated = [...steps]
    updated[updated.length - 1] = { type: 'thinking', content: last.content + delta }
    streamingSteps.setKey(messageId, updated)
  } else {
    // Start new thinking block
    streamingSteps.setKey(messageId, [...steps, { type: 'thinking', content: delta }])
  }
}

export function appendToolCall(messageId: string, call: Omit<ToolCallEntry, 'result'>) {
  const steps = streamingSteps.get()[messageId] ?? []
  streamingSteps.setKey(messageId, [...steps, { type: 'tool', call }])
}

export function updateToolResult(
  messageId: string,
  name: string,
  result: { ok: boolean; output?: unknown; error?: string },
) {
  const steps = [...(streamingSteps.get()[messageId] ?? [])]
  // Update the last tool call with that name
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i]
    if (step!.type === 'tool' && step!.call.name === name && !step!.call.result) {
      steps[i] = { type: 'tool', call: { ...step.call, result } }
      break
    }
  }
  streamingSteps.setKey(messageId, steps)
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
  const processSteps = streamingSteps.get()[messageId]
  const memoryCount  = streamingMemory.get()[messageId]
  const routingTools = streamingRouting.get()[messageId]

  updateMessage(messageId, {
    content: full,
    status:  'done',
    ...(processSteps?.length              ? { processSteps }          : {}),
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
  del(streamingSteps)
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

export async function submitAnswers(
  sessionId: string,
  answers: Record<string, string[]>,
): Promise<boolean> {
  try {
    const res = await fetch(`http://localhost:3000/api/sessions/${sessionId}/answers`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ answers }),
    })
    return res.ok
  } catch {
    return false
  }
}

export function clearChat() {
  chatMessages.set([])
  currentSessionId.set(null)
  streamingChunks.set({})
  streamingSteps.set({})
  streamingMemory.set({})
  streamingRouting.set({})
}
