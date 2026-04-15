import { useState, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

interface MessageProps {
  role: "user" | "assistant";
  content: string;
  thinking?: string;
  isStreaming?: boolean;
  evalTokens?: number;
  promptTokens?: number;
}

export default function Message({
  role,
  content,
  thinking,
  isStreaming,
  evalTokens,
  promptTokens,
}: MessageProps) {
  const [copied, setCopied] = useState(false);
  const isUser = role === "user";

  const [accordionValue, setAccordionValue] = useState<string>(
    content.length > 0 ? "" : "thinking"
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

  const totalTokens =
    evalTokens !== undefined && promptTokens !== undefined
      ? evalTokens + promptTokens
      : evalTokens;

  return (
    <div className="flex flex-col space-y-4 items-start">
      {/* Header */}
      <div className="flex items-center space-x-3">
        <div className="w-1.5 h-1.5 bg-primary-container rounded-full animate-pulse" />
        <div className="text-[10px] uppercase tracking-[0.2em] text-primary-container/80">
          Orbis Intelligence
        </div>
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
                    className={`w-1 h-1 rounded-full bg-tertiary-fixed-dim/60 ${isStreaming ? "animate-pulse" : ""}`}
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

      {/* Respuesta en markdown */}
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
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
      </div>

      {/* Footer: stats + copy */}
      <div className="flex items-center gap-3 w-full max-w-2xl">
        <div className="flex-1 bg-surface-container-low/50 backdrop-blur-sm border border-outline-variant/5 rounded-lg flex items-center space-x-6 px-4 py-2">
          <div className="flex flex-col">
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
          <div className="h-8 w-px bg-outline-variant/20" />
          <div className="flex flex-col">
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
