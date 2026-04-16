import { ollamaChat } from '../../../providers/ollama/provider'
import { getConfig, createLogger } from '@orbis/shared'
import { systemPrompt, buildUserPrompt } from '../../../prompts/web-summarize'
import type { ToolResult } from '../../types'

const logger = createLogger('tools:web')

const MAX_RESULTS  = 10
const DEFAULT_TOPK = 5
const MIN_INTERVAL = 2000  // ms mínimo entre peticiones a DDG

const DDG_HTML_URL = 'https://html.duckduckgo.com/html/'

// Headers que imitan Firefox en Linux — el endpoint HTML no requiere el VQD
// y es mucho menos agresivo con la detección de bots que links.duckduckgo.com
const HEADERS = {
  'Accept':          'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
  'Content-Type':    'application/x-www-form-urlencoded',
  'User-Agent':      'Mozilla/5.0 (X11; Linux x86_64; rv:126.0) Gecko/20100101 Firefox/126.0',
  'Referer':         'https://duckduckgo.com/',
}

interface SearchResult {
  title:       string
  url:         string
  hostname:    string
  description: string
  content?:    string
}

// ── Rate limiter global ───────────────────────────────────────────────────────

let lastRequestAt = 0
let queue: Promise<void> = Promise.resolve()

function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const result = queue.then(async () => {
    const elapsed = Date.now() - lastRequestAt
    const wait = Math.max(0, MIN_INTERVAL - elapsed)
    if (wait > 0) {
      logger.debug(`DDG rate limiter: esperando ${wait}ms`)
      await new Promise(r => setTimeout(r, wait))
    }
    lastRequestAt = Date.now()
    return fn()
  })
  queue = result.then(() => {}, () => {})
  return result
}

// ── Scraper HTML ──────────────────────────────────────────────────────────────

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').trim()
}

async function fetchPageContent(url: string): Promise<string> {
  try {
    const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(5000) })
    if (!res.ok) return ''
    const html = await res.text()
    
    // Extraer solo body si existe
    const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)
    let body = bodyMatch ? bodyMatch[1]! : html
    
    // Eliminar scripts y styles
    body = body.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
    body = body.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
    
    // Eliminar tags y decodificar
    body = stripTags(body)
    
    // Limpiar whitespace
    body = body.replace(/\s+/g, ' ').trim()
    
    // Truncar para no desbordar contexto (6000 chars ≈ 1500 tokens)
    return body.substring(0, 6000)
  } catch (err) {
    return ''
  }
}

async function ddgSearch(query: string, topK: number): Promise<SearchResult[]> {
  const body = new URLSearchParams({ q: query, kl: 'wt-wt', s: '0' }).toString()

  const res = await fetch(DDG_HTML_URL, { method: 'POST', headers: HEADERS, body })
  if (!res.ok) throw new Error(`DDG respondió ${res.status}`)

  const html = await res.text()

  const results: SearchResult[] = []

  // Cada resultado orgánico vive en un bloque <div class="links_main ... result__body">
  // Extraemos bloques individuales por el comentario característico
  const blockRe = /class="links_main[^"]*result__body"[^>]*>[\s\S]*?(?=class="links_main[^"]*result__body"|<div class="nav-link">|$)/g
  const blocks = html.match(blockRe) ?? []

  for (const block of blocks) {
    if (results.length >= topK) break

    // Título y URL de result__a (primera ocurrencia)
    const aMatch = block.match(/class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/)
    if (!aMatch) continue

    const rawUrl = aMatch[1]!
    // Saltar anuncios — sus URLs pasan por y.js?ad_domain=
    if (rawUrl.includes('y.js?') || rawUrl.includes('ad_domain=')) continue

    const url      = rawUrl.startsWith('http') ? rawUrl : `https://duckduckgo.com${rawUrl}`
    const title    = stripTags(aMatch[2]!)
    const hostname = new URL(url).hostname.replace(/^www\./, '')

    // Descripción de result__snippet
    const snipMatch = block.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/)
    const description = snipMatch ? stripTags(snipMatch[1]!) : ''

    if (!title || !url) continue
    results.push({ title, url, hostname, description })
  }

  return results
}

// ── Summarizer ────────────────────────────────────────────────────────────────

async function summarize(query: string, results: SearchResult[]): Promise<string> {
  const resultBlock = results
    .map((r, i) => `[Resultado ${i + 1}]\nTítulo: ${r.title}\nURL: ${r.url}\nContenido extraído:\n${r.content || r.description}`)
    .join('\n\n---\n\n')

  const res = await ollamaChat({
    model:    getConfig().chat?.model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user',   content: buildUserPrompt(query, resultBlock) },
    ],
    stream: false,
    think:  false,
  })

  return res.message.content.trim()
}

// ── Handler ───────────────────────────────────────────────────────────────────

export async function handleWebSearch(args: Record<string, unknown>): Promise<ToolResult> {
  const query = String(args.query ?? '').trim()
  if (!query) return { ok: false, error: 'El parámetro query es requerido.' }

  const topK = Math.min(
    typeof args.topK === 'number' ? Math.floor(args.topK) : DEFAULT_TOPK,
    MAX_RESULTS,
  )

  logger.info(`Buscando en web: "${query}" (topK=${topK})`)

  return enqueue(async () => {
    try {
      const results = await ddgSearch(query, topK)

      if (results.length === 0) {
        return { ok: true, output: { summary: 'No se encontraron resultados para esta búsqueda.', results: [] } }
      }

      logger.info(`${results.length} resultado(s) encontrados, extrayendo contenido de páginas...`)
      
      const enrichedResults = await Promise.all(
        results.map(async (r) => {
          logger.debug(`Fetching ${r.url}`)
          const content = await fetchPageContent(r.url)
          return { ...r, content: content || r.description }
        })
      )

      logger.info(`Generando resumen final con el contenido extraído...`)
      const summary = await summarize(query, enrichedResults)

      // Evitamos pasar el contenido extraído gigante al orquestador principal
      const cleanResults = enrichedResults.map(({ content, ...rest }) => rest)

      return { ok: true, output: { summary, results: cleanResults } }
    } catch (err: any) {
      logger.error(`Error en web_search: ${err.message}`)
      return { ok: false, error: `Error al buscar en internet: ${err.message}` }
    }
  })
}
