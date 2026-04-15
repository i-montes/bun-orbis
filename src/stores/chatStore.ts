import { atom, map } from 'nanostores'

// --- Tipos base ---

export type MessageRole = 'user' | 'orchestrator' | 'agent' | 'system'
export type MessageStatus = 'pending' | 'streaming' | 'done' | 'error'
export type AgentStatus = 'idle' | 'running' | 'done' | 'error'

export interface AgentStep {
  id: string
  agentId: string
  agentName: string
  input: string
  output: string
  status: AgentStatus
  expanded: boolean
  startedAt?: number
  finishedAt?: number
}

export interface Message {
  id: string
  role: MessageRole
  content: string               // markdown / texto plano
  thinking?: string             // cadena de razonamiento (si think: true)
  status: MessageStatus
  timestamp: number
  evalTokens?: number           // tokens generados por el modelo
  promptTokens?: number         // tokens del prompt enviado
  steps?: AgentStep[]           // solo en mensajes del orquestador
  attachments?: Attachment[]
}

export interface Attachment {
  id: string
  name: string
  type: 'image' | 'file'
  url: string
}

// --- Stores ---

export const chatMessages = atom<Message[]>([])

export const streamingChunks = map<Record<string, string>>({})
// key = messageId, value = texto de contenido acumulado del stream

export const streamingThinking = map<Record<string, string>>({})
// key = messageId, value = texto de razonamiento acumulado del stream

// --- Acciones para chatMessages ---

export function addMessage(msg: Omit<Message, 'id' | 'timestamp'>): Message {
  const newMsg: Message = {
    ...msg,
    id: crypto.randomUUID(),
    timestamp: Date.now(),
  }
  chatMessages.set([...chatMessages.get(), newMsg])
  return newMsg
}

export function updateMessage(id: string, patch: Partial<Message>) {
  chatMessages.set(
    chatMessages.get().map(m => (m.id === id ? { ...m, ...patch } : m))
  )
}

export function appendStreamChunk(messageId: string, delta: string) {
  const current = streamingChunks.get()[messageId] ?? ''
  streamingChunks.setKey(messageId, current + delta)
}

export function appendThinkingChunk(messageId: string, delta: string) {
  const current = streamingThinking.get()[messageId] ?? ''
  streamingThinking.setKey(messageId, current + delta)
}

export function finalizeStream(
  messageId: string,
  tokens?: { evalTokens?: number; promptTokens?: number }
) {
  const full = streamingChunks.get()[messageId] ?? ''
  const thinking = streamingThinking.get()[messageId]

  updateMessage(messageId, {
    content: full,
    status: 'done',
    ...(thinking ? { thinking } : {}),
    ...(tokens?.evalTokens !== undefined ? { evalTokens: tokens.evalTokens } : {}),
    ...(tokens?.promptTokens !== undefined ? { promptTokens: tokens.promptTokens } : {}),
  })

  // limpia los chunks temporales
  const updatedChunks = { ...streamingChunks.get() }
  delete updatedChunks[messageId]
  streamingChunks.set(updatedChunks)

  const updatedThinking = { ...streamingThinking.get() }
  delete updatedThinking[messageId]
  streamingThinking.set(updatedThinking)
}

export function toggleStep(messageId: string, stepId: string) {
  chatMessages.set(
    chatMessages.get().map(m => {
      if (m.id !== messageId) return m
      return {
        ...m,
        steps: m.steps?.map(s =>
          s.id === stepId ? { ...s, expanded: !s.expanded } : s
        ),
      }
    })
  )
}

export function clearChat() {
  chatMessages.set([])
  streamingChunks.set({})
  streamingThinking.set({})
}