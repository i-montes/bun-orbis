import { useState, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import type { ToolCallEntry } from "@/stores/chatStore";

// ── Tool name → icono Material Symbols ───────────────────────────────────────

const TOOL_ICONS: Record<string, string> = {
  save_memory:   "bookmark_add",
  search_memory: "manage_search",
  update_memory: "edit_note",
  delete_memory: "bookmark_remove",
  web_search:    "travel_explore",
  inspect_tool:  "info",
};

const TOOL_LABELS: Record<string, string> = {
  save_memory:   "Save memory",
  search_memory: "Search memory",
  update_memory: "Update memory",
  delete_memory: "Delete memory",
  web_search:    "Web search",
  inspect_tool:  "Inspect tool",
};

// ── ToolCallRow ───────────────────────────────────────────────────────────────

function ToolCallRow({
  call,
  isStreaming,
}: {
  call: ToolCallEntry;
  isStreaming?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const hasResult = call.result !== undefined;
  const isOk      = call.result?.ok;
  const icon      = TOOL_ICONS[call.name]  ?? "build";
  const label     = TOOL_LABELS[call.name] ?? call.name.replace(/_/g, " ");

  return (
    <div className="rounded-lg bg-surface-container-low/40 border border-outline-variant/10 overflow-hidden">
      {/* Header row — siempre visible */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-surface-container-low/60 transition-colors duration-150"
      >
        <span className="material-symbols-outlined text-[15px] text-primary-fixed/50 shrink-0">
          {icon}
        </span>
        <span className="text-[10px] uppercase tracking-[0.18em] text-on-surface-variant/50 font-mono flex-1">
          {label}
        </span>

        {/* Estado: cargando / ok / error */}
        {!hasResult && isStreaming && (
          <span className="w-1.5 h-1.5 rounded-full bg-primary-fixed/40 animate-pulse shrink-0" />
        )}
        {hasResult && (
          <span
            className={`material-symbols-outlined text-[14px] shrink-0 ${
              isOk ? "text-primary-container/70" : "text-error/60"
            }`}
          >
            {isOk ? "check_circle" : "cancel"}
          </span>
        )}

        <span
          className={`material-symbols-outlined text-[14px] text-on-surface-variant/25 shrink-0 transition-transform duration-200 ${
            expanded ? "rotate-180" : ""
          }`}
        >
          expand_more
        </span>
      </button>

      {/* Detalle expandido */}
      {expanded && (
        <div className="px-3 pb-3 space-y-2.5 border-t border-outline-variant/10">
          <div className="pt-2.5">
            <p className="text-[9px] uppercase tracking-widest text-on-surface-variant/30 mb-1">
              Input
            </p>
            <pre className="text-[11px] font-mono text-on-surface/55 bg-surface-container-lowest/60 rounded-md px-2.5 py-2 overflow-x-auto whitespace-pre-wrap wrap-break-word">
              {JSON.stringify(call.input, null, 2)}
            </pre>
          </div>

          {hasResult && (
            <div>
              <p
                className={`text-[9px] uppercase tracking-widest mb-1 ${
                  isOk ? "text-primary-container/50" : "text-error/50"
                }`}
              >
                {isOk ? "Output" : "Error"}
              </p>
              <pre className="text-[11px] font-mono text-on-surface/55 bg-surface-container-lowest/60 rounded-md px-2.5 py-2 overflow-x-auto whitespace-pre-wrap wrap-break-word">
                {isOk
                  ? JSON.stringify(call.result!.output, null, 2)
                  : call.result!.error}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── MessageProps ──────────────────────────────────────────────────────────────

interface MessageProps {
  role:           "user" | "assistant";
  content:        string;
  thinking?:      string;
  toolCalls?:     ToolCallEntry[];
  routingTools?:  string[];
  memoryCount?:   number;
  durationMs?:    number;
  model?:         string;
  isStreaming?:   boolean;
  evalTokens?:    number;
  promptTokens?:  number;
}

// ── Componente principal ──────────────────────────────────────────────────────

export default function Message({
  role,
  content,
  thinking,
  toolCalls,
  routingTools,
  memoryCount,
  durationMs,
  model,
  isStreaming,
  evalTokens,
  promptTokens,
}: MessageProps) {
  const [copied, setCopied] = useState(false);
  const isUser = role === "user";

  // Acordeón de thinking: abierto mientras no haya contenido, se cierra al llegar
  const [accordionValue, setAccordionValue] = useState<string>(
    content.length > 0 ? "" : "thinking",
  );
  const [hasAutoClosed, setHasAutoClosed] = useState(content.length > 0);

  useEffect(() => {
    if (content.length > 0 && !hasAutoClosed) {
      setAccordionValue("");
      setHasAutoClosed(true);
    }
  }, [content, hasAutoClosed]);

  function handleCopy() {
    navigator.clipboard.writeText(content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  // ── User message ────────────────────────────────────────────────────────────

  if (isUser) {
    return (
      <div className="flex flex-col space-y-4 items-end animate-fade-in">
        <div className="text-[10px] uppercase tracking-[0.2em] text-on-surface-variant/40 mb-2">
          User Intent
        </div>
        <div className="text-headline-sm font-light leading-relaxed max-w-xl text-right text-on-surface">
          {content}
        </div>
      </div>
    );
  }

  // ── Assistant message ───────────────────────────────────────────────────────

  const totalTokens =
    evalTokens !== undefined && promptTokens !== undefined
      ? evalTokens + promptTokens
      : evalTokens;

  const hasTools = toolCalls && toolCalls.length > 0;

  return (
    <div className="flex flex-col space-y-4 items-start">
      {/* Header */}
      <div className="flex items-center space-x-3">
        <div className="w-1.5 h-1.5 bg-primary-container rounded-full animate-pulse" />
        <div className="text-[10px] uppercase tracking-[0.2em] text-primary-container/80">
          Orbis Intelligence
        </div>
        {model && !isStreaming && (
          <div className="text-[9px] text-on-surface-variant/25 font-mono">
            {model}
          </div>
        )}
      </div>

      {/* Thinking accordion */}
      {thinking && (
        <div className="w-full max-w-2xl">
          <Accordion
            type="single"
            collapsible
            value={accordionValue}
            onValueChange={setAccordionValue}
          >
            <AccordionItem value="thinking" className="border-none">
              <AccordionTrigger
                className="
                  px-3 py-2 rounded-lg
                  bg-surface-container-low/60 border border-tertiary-fixed-dim/15
                  text-[10px] uppercase tracking-[0.18em]
                  text-tertiary-fixed-dim/70 hover:text-tertiary-fixed-dim
                  hover:bg-surface-container-low/80 transition-colors
                "
              >
                <span className="flex items-center gap-2">
                  <span
                    className={`w-1 h-1 rounded-full bg-tertiary-fixed-dim/60 ${
                      isStreaming && !hasTools && !content ? "animate-pulse" : ""
                    }`}
                  />
                  Chain of thought
                </span>
              </AccordionTrigger>
              <AccordionContent className="px-1">
                <div
                  className="
                    mt-2 px-4 py-3 rounded-lg
                    bg-surface-container-lowest/80 border-l-2 border-tertiary-fixed-dim/30
                    text-[13px] font-light leading-relaxed
                    text-on-surface-variant/60 font-mono
                    whitespace-pre-wrap wrap-break-word
                  "
                >
                  {thinking}
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      )}

      {/* Router: tools armed */}
      {routingTools && routingTools.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 w-full max-w-2xl">
          <span className="text-[9px] uppercase tracking-[0.18em] text-on-surface-variant/25 mr-1 shrink-0">
            Router
          </span>
          {routingTools.map((name) => {
            const used  = toolCalls?.some(c => c.name === name);
            const icon  = TOOL_ICONS[name]  ?? "build";
            const label = TOOL_LABELS[name] ?? name.replace(/_/g, " ");
            return (
              <span
                key={name}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] uppercase tracking-[0.14em] border transition-colors duration-200
                  ${used
                    ? "bg-primary-fixed/10 border-primary-fixed/25 text-primary-fixed/70"
                    : "bg-surface-container-low/30 border-outline-variant/10 text-on-surface-variant/30"
                  }`}
              >
                <span className="material-symbols-outlined text-[11px]">{icon}</span>
                {label}
              </span>
            );
          })}
        </div>
      )}

      {/* Tool trace */}
      {hasTools && (
        <div className="w-full max-w-2xl space-y-1.5">
          {toolCalls.map((call, i) => (
            <ToolCallRow
              key={i}
              call={call}
              isStreaming={isStreaming && !call.result}
            />
          ))}
        </div>
      )}

      {/* Respuesta en markdown */}
      {(content || isStreaming) && (
        <div
          className="
            prose prose-sm max-w-2xl
            prose-invert
            prose-p:text-on-surface/90 prose-p:font-light prose-p:leading-relaxed
            prose-headings:text-on-surface prose-headings:font-medium
            prose-strong:text-primary-fixed prose-strong:font-medium
            prose-em:text-on-surface-variant
            prose-code:text-primary-fixed/90 prose-code:bg-surface-container-high/60
            prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-[0.8em]
            prose-pre:bg-surface-container-high/60 prose-pre:border prose-pre:border-outline-variant/10
            prose-blockquote:border-l-primary-fixed/40 prose-blockquote:text-on-surface-variant/70
            prose-li:text-on-surface/85 prose-li:font-light
            prose-a:text-primary-fixed prose-a:no-underline hover:prose-a:underline
            prose-hr:border-outline-variant/20
          "
        >
          <ReactMarkdown
            remarkPlugins={[remarkGfm, remarkMath]}
            rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}
          >
            {content}
          </ReactMarkdown>
        </div>
      )}

      {/* Footer: stats + copy */}
      <div className="flex items-center gap-3 w-full max-w-2xl">
        <div className="flex-1 bg-surface-container-low/50 backdrop-blur-sm border border-outline-variant/5 rounded-lg flex items-center gap-5 px-4 py-2 overflow-x-auto hide-scrollbar">

          {/* Output tokens */}
          <div className="flex flex-col shrink-0">
            <span className="text-[9px] uppercase tracking-widest text-[#e5e2e1]/30">
              Output tokens
            </span>
            <span className="text-sm font-medium text-[#e5e2e1]/80">
              {isStreaming ? (
                <span className="animate-pulse">…</span>
              ) : evalTokens !== undefined ? (
                evalTokens.toLocaleString()
              ) : (
                "—"
              )}
            </span>
          </div>

          <div className="h-8 w-px bg-outline-variant/20 shrink-0" />

          {/* Total tokens */}
          <div className="flex flex-col shrink-0">
            <span className="text-[9px] uppercase tracking-widest text-[#e5e2e1]/30">
              Total tokens
            </span>
            <span className="text-sm font-medium text-primary-fixed">
              {isStreaming ? (
                <span className="animate-pulse">…</span>
              ) : totalTokens !== undefined ? (
                totalTokens.toLocaleString()
              ) : (
                "—"
              )}
            </span>
          </div>

          {/* Duration */}
          {(durationMs !== undefined || isStreaming) && (
            <>
              <div className="h-8 w-px bg-outline-variant/20 shrink-0" />
              <div className="flex flex-col shrink-0">
                <span className="text-[9px] uppercase tracking-widest text-[#e5e2e1]/30">
                  Duration
                </span>
                <span className="text-sm font-medium text-on-surface-variant/60">
                  {isStreaming ? (
                    <span className="animate-pulse">…</span>
                  ) : durationMs !== undefined ? (
                    durationMs >= 1000
                      ? `${(durationMs / 1000).toFixed(1)}s`
                      : `${durationMs}ms`
                  ) : (
                    "—"
                  )}
                </span>
              </div>
            </>
          )}

          {/* Memory nodes */}
          {memoryCount !== undefined && memoryCount > 0 && (
            <>
              <div className="h-8 w-px bg-outline-variant/20 shrink-0" />
              <div className="flex flex-col shrink-0">
                <span className="text-[9px] uppercase tracking-widest text-[#e5e2e1]/30">
                  Memory
                </span>
                <span className="text-sm font-medium text-on-surface-variant/50 flex items-center gap-1">
                  <span className="material-symbols-outlined text-[13px]">
                    auto_awesome
                  </span>
                  {memoryCount}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Copy button */}
        <button
          onClick={handleCopy}
          title="Copiar respuesta"
          className="
            flex items-center justify-center w-8 h-8 rounded-lg shrink-0
            bg-surface-container-low/50 border border-outline-variant/10
            text-on-surface-variant/30 hover:text-primary-fixed
            hover:bg-surface-container-high/60 hover:border-primary-fixed/20
            transition-all duration-200
          "
        >
          <span className="material-symbols-outlined text-[16px]">
            {copied ? "check" : "content_copy"}
          </span>
        </button>
      </div>
    </div>
  );
}
