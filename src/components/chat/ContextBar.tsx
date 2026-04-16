import React, { useEffect } from "react";
import { useStore } from "@nanostores/react";
import { currentModel, modelContextLength, lastPromptTokens } from "@/stores/chatStore";

export default function ContextBar() {
  const model        = useStore(currentModel);
  const ctxLength    = useStore(modelContextLength);
  const promptTokens = useStore(lastPromptTokens);

  // Fetch model info once on mount
  useEffect(() => {
    fetch("http://localhost:3000/api/model")
      .then(r => r.json())
      .then((d: { model?: string; contextLength?: number }) => {
        if (d.model)         currentModel.set(d.model);
        if (d.contextLength) modelContextLength.set(d.contextLength);
      })
      .catch(() => {});
  }, []);

  const pct = ctxLength && promptTokens > 0
    ? Math.min(100, (promptTokens / ctxLength) * 100)
    : null;

  // Color based on usage
  const barColor =
    pct === null     ? "bg-on-surface-variant/20"
    : pct < 50       ? "bg-primary-fixed/60"
    : pct < 80       ? "bg-yellow-400/60"
                     : "bg-red-400/70";

  const pctColor =
    pct === null     ? "text-on-surface-variant/30"
    : pct < 50       ? "text-primary-fixed/60"
    : pct < 80       ? "text-yellow-400/70"
                     : "text-red-400/80";

  // Shorten model name: "qwen3.5:9b" → "qwen3.5 · 9b", long names get truncated
  const displayModel = model
    ? model.replace(":", " · ")
    : null;

  return (
    <div className="flex items-center gap-3 px-1 mb-2 h-5 select-none">
      {/* Model name */}
      <span className="text-[10px] font-mono uppercase tracking-widest text-on-surface-variant/30 truncate max-w-[180px]">
        {displayModel ?? "—"}
      </span>

      {/* Divider */}
      <span className="text-on-surface-variant/15 text-[10px]">·</span>

      {/* Context bar + label */}
      <div className="flex items-center gap-2 flex-1">
        <div className="relative flex-1 max-w-[120px] h-[3px] rounded-full bg-outline-variant/10 overflow-hidden">
          <div
            className={`absolute inset-y-0 left-0 rounded-full transition-all duration-700 ${barColor}`}
            style={{ width: pct !== null ? `${pct}%` : "0%" }}
          />
        </div>
        <span className={`text-[10px] font-mono tabular-nums transition-colors duration-300 ${pctColor}`}>
          {pct !== null
            ? `${pct.toFixed(1)}%`
            : ctxLength
              ? `0% / ${(ctxLength / 1000).toFixed(0)}k`
              : "ctx —"}
        </span>
      </div>
    </div>
  );
}
