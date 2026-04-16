import { useState, useEffect } from "react";
import { useStore } from "@nanostores/react";
import { activeQuestions, currentSessionId, submitAnswers } from "@/stores/chatStore";
import type { AskQuestion } from "@/stores/chatStore";

// ── QuestionItem ──────────────────────────────────────────────────────────────

function QuestionItem({
  question,
  selected,
  onToggle,
}: {
  question:  AskQuestion;
  selected:  string[];
  onToggle:  (opt: string) => void;
}) {
  return (
    <div className="space-y-2.5">
      <p className="text-sm font-light text-on-surface/90 leading-relaxed">
        {question.text}
      </p>
      <div className="space-y-1.5">
        {question.options.map((opt) => {
          const active = selected.includes(opt);
          return (
            <button
              key={opt}
              onClick={() => onToggle(opt)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg border text-left
                transition-all duration-150 group
                ${
                  active
                    ? "bg-primary-fixed/10 border-primary-fixed/40 text-on-surface/90"
                    : "bg-surface-container-low/30 border-outline-variant/10 text-on-surface/50 hover:border-outline-variant/25 hover:text-on-surface/70"
                }`}
            >
              {/* Indicator */}
              <span
                className={`shrink-0 flex items-center justify-center transition-all duration-150
                  ${question.multiple
                    ? `w-4 h-4 rounded border ${active ? "bg-primary-fixed/70 border-primary-fixed/70" : "border-outline-variant/30"}`
                    : `w-4 h-4 rounded-full border-2 ${active ? "border-primary-fixed/70" : "border-outline-variant/30"}`
                  }`}
              >
                {question.multiple && active && (
                  <span className="material-symbols-outlined text-[10px] text-surface">check</span>
                )}
                {!question.multiple && active && (
                  <span className="w-1.5 h-1.5 rounded-full bg-primary-fixed/80 block" />
                )}
              </span>
              <span className="text-[13px] font-light">{opt}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── QuestionPanel ─────────────────────────────────────────────────────────────

export default function QuestionPanel() {
  const aq        = useStore(activeQuestions);
  const sessionId = useStore(currentSessionId);

  // Map questionId → selected options
  const [selections, setSelections] = useState<Record<string, string[]>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]           = useState<string | null>(null);

  // Reset selections when new questions arrive
  useEffect(() => {
    if (aq) {
      const init: Record<string, string[]> = {};
      aq.questions.forEach(q => { init[q.id] = []; });
      setSelections(init);
      setError(null);
    }
  }, [aq]);

  if (!aq) return null;
  const activeAq = aq;

  function toggleOption(questionId: string, opt: string, multiple: boolean) {
    setSelections(prev => {
      const current = prev[questionId] ?? [];
      if (multiple) {
        return {
          ...prev,
          [questionId]: current.includes(opt)
            ? current.filter(o => o !== opt)
            : [...current, opt],
        };
      } else {
        return { ...prev, [questionId]: [opt] };
      }
    });
  }

  const allAnswered = activeAq.questions.every(q => (selections[q.id]?.length ?? 0) > 0);

  async function handleSubmit() {
    if (!allAnswered) {
      setError("Por favor responde todas las preguntas antes de continuar.");
      return;
    }
    const sid = activeAq.sessionId || sessionId;
    if (!sid) {
      setError("No hay sesión activa.");
      return;
    }

    setSubmitting(true);
    setError(null);

    const ok = await submitAnswers(sid, selections);
    if (ok) {
      activeQuestions.set(null);
    } else {
      setError("Error al enviar respuestas. Intenta de nuevo.");
      setSubmitting(false);
    }
  }

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-40 bg-surface/60 backdrop-blur-sm" />

      {/* Panel */}
      <div
        className="
          fixed bottom-0 left-0 w-full z-50
          flex justify-center px-6 pb-6 pt-4
          animate-in slide-in-from-bottom-4 duration-300
        "
      >
        <div
          className="
            w-full max-w-3xl
            bg-surface-container/95 backdrop-blur-2xl
            border border-outline-variant/15
            rounded-2xl shadow-[0_-8px_64px_rgba(0,0,0,0.6)]
            overflow-hidden
          "
        >
          {/* Header */}
          <div className="px-6 pt-5 pb-4 border-b border-outline-variant/10">
            <div className="flex items-center gap-2.5 mb-1">
              <span className="material-symbols-outlined text-[16px] text-primary-fixed/60">
                help
              </span>
              <span className="text-[10px] uppercase tracking-[0.2em] text-primary-fixed/60 font-mono">
                Orbis necesita más información
              </span>
            </div>
            {activeAq.context && (
              <p className="text-[13px] text-on-surface-variant/60 font-light leading-relaxed">
                {activeAq.context}
              </p>
            )}
          </div>

          {/* Questions */}
          <div className="px-6 py-5 space-y-6 max-h-[60vh] overflow-y-auto">
            {activeAq.questions.map((q, idx) => (
              <div key={q.id} className="space-y-2">
                {/* Question number */}
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="w-5 h-5 rounded-full bg-surface-container-high flex items-center justify-center text-[9px] font-mono text-on-surface-variant/40 shrink-0">
                    {idx + 1}
                  </span>
                  {q.multiple && (
                    <span className="text-[9px] uppercase tracking-widest text-on-surface-variant/30 font-mono">
                      Múltiple
                    </span>
                  )}
                </div>
                <QuestionItem
                  question={q}
                  selected={selections[q.id] ?? []}
                  onToggle={(opt) => toggleOption(q.id, opt, q.multiple ?? false)}
                />
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-outline-variant/10 flex items-center justify-between gap-4">
            {/* Progress */}
            <div className="flex items-center gap-1.5">
              {activeAq.questions.map(q => {
                const answered = (selections[q.id]?.length ?? 0) > 0;
                return (
                  <span
                    key={q.id}
                    className={`w-1.5 h-1.5 rounded-full transition-colors duration-200 ${
                      answered ? "bg-primary-fixed/60" : "bg-outline-variant/30"
                    }`}
                  />
                );
              })}
              <span className="text-[9px] font-mono text-on-surface-variant/30 ml-1.5 uppercase tracking-widest">
                {activeAq.questions.filter(q => (selections[q.id]?.length ?? 0) > 0).length}
                {" / "}{activeAq.questions.length}
              </span>
            </div>

            <div className="flex items-center gap-3">
              {error && (
                <p className="text-[11px] text-error/70">{error}</p>
              )}
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className={`
                  flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-light
                  transition-all duration-200
                  ${allAnswered && !submitting
                    ? "bg-primary-fixed/15 border border-primary-fixed/30 text-primary-fixed hover:bg-primary-fixed/25"
                    : "bg-surface-container-high/50 border border-outline-variant/10 text-on-surface-variant/30 cursor-not-allowed"
                  }
                `}
              >
                {submitting ? (
                  <>
                    <span className="w-3 h-3 rounded-full border-2 border-primary-fixed/40 border-t-primary-fixed animate-spin" />
                    Enviando…
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[15px]">send</span>
                    Enviar respuestas
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
