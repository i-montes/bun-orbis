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
import type { ToolCallEntry, ProcessStep } from "@/stores/chatStore";

// ── Tool name → icono Material Symbols ───────────────────────────────────────

const TOOL_ICONS: Record<string, string> = {
  save_memory:     "bookmark_add",
  search_memory:   "manage_search",
  update_memory:   "edit_note",
  delete_memory:   "bookmark_remove",
  web_search:      "travel_explore",
  inspect_tool:    "info",
  enter_plan_mode: "account_tree",
  read_file:       "draft",
  edit_file:       "edit_document",
  glob:            "folder_search",
  grep:            "search_insights",
  lsp:             "bug_report",
  set_cwd:         "folder_open",
  write_file:      "note_add",
  bash:            "terminal",
};

const TOOL_LABELS: Record<string, string> = {
  save_memory:     "Save memory",
  search_memory:   "Search memory",
  update_memory:   "Update memory",
  delete_memory:   "Delete memory",
  web_search:      "Web search",
  inspect_tool:    "Inspect tool",
  enter_plan_mode: "Plan",
  read_file:       "Read file",
  edit_file:       "Edit file",
  glob:            "Glob",
  grep:            "Grep",
  lsp:             "LSP",
  set_cwd:         "Set cwd",
  write_file:      "Write file",
  bash:            "Bash",
};

// ── StatusStepRow ─────────────────────────────────────────────────────────────

function StatusStepRow({
  label,
  sublabel,
  done,
  isStreaming,
}: {
  label:       string;
  sublabel?:   string;
  done:        boolean;
  isStreaming: boolean;
}) {
  const active = !done && isStreaming;

  return (
    <div className="flex items-center gap-2 py-0.5">
      {/* Indicador */}
      {active ? (
        <span className="w-1.5 h-1.5 rounded-full bg-primary-fixed/60 animate-pulse shrink-0" />
      ) : (
        <span className="material-symbols-outlined text-[12px] text-primary-container/50 shrink-0">
          check
        </span>
      )}

      {/* Label */}
      <span
        className={`text-[10px] uppercase tracking-[0.16em] font-mono transition-colors duration-300 ${
          active
            ? "text-on-surface-variant/60"
            : "text-on-surface-variant/30"
        }`}
      >
        {label}
      </span>

      {/* Sublabel (resultado del paso) */}
      {sublabel && (
        <>
          <span className="text-on-surface-variant/20 text-[10px]">·</span>
          <span className="text-[10px] font-mono text-on-surface-variant/35 truncate max-w-[240px]">
            {sublabel}
          </span>
        </>
      )}
    </div>
  );
}

// ── PlanModeRow ───────────────────────────────────────────────────────────────

function PlanModeRow({
  call,
  isStreaming,
}: {
  call: ToolCallEntry;
  isStreaming?: boolean;
}) {
  const task    = String(call.input?.task    ?? "");
  const steps   = Array.isArray(call.input?.steps) ? (call.input.steps as unknown[]).map(String) : [];
  const hasResult = call.result !== undefined;
  const isOk      = call.result?.ok;

  return (
    <div className="rounded-lg border border-secondary-fixed-dim/20 bg-surface-container-low/30 overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2.5 px-3 py-2.5 border-b border-secondary-fixed-dim/10">
        <span className="material-symbols-outlined text-[15px] text-secondary-fixed-dim/60 shrink-0">
          account_tree
        </span>
        <span className="text-[10px] uppercase tracking-[0.18em] text-secondary-fixed-dim/70 font-mono flex-1">
          Plan de ejecución
        </span>
        {!hasResult && isStreaming && (
          <span className="w-1.5 h-1.5 rounded-full bg-secondary-fixed-dim/40 animate-pulse shrink-0" />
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
      </div>

      {/* Task */}
      {task && (
        <div className="px-3 pt-2.5 pb-1">
          <p className="text-[11px] text-on-surface/60 font-light leading-relaxed">{task}</p>
        </div>
      )}

      {/* Steps */}
      {steps.length > 0 && (
        <ol className="px-3 pt-1 pb-2.5 space-y-1.5">
          {steps.map((step, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span className="shrink-0 w-4 h-4 mt-0.5 rounded-full bg-secondary-fixed-dim/10 border border-secondary-fixed-dim/20 flex items-center justify-center text-[8px] font-mono text-secondary-fixed-dim/60">
                {i + 1}
              </span>
              <span className="text-[11px] text-on-surface/55 font-light leading-relaxed">
                {step}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// ── ReadFileRow ───────────────────────────────────────────────────────────────

function ReadFileRow({
  call,
  isStreaming,
}: {
  call: ToolCallEntry;
  isStreaming?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const hasResult  = call.result !== undefined;
  const isOk       = call.result?.ok;
  const filePath   = String(call.input?.path ?? "");
  const output     = call.result?.output as Record<string, unknown> | undefined;
  const content    = String(output?.content ?? "");
  const totalLines = output?.totalLines as number | undefined;
  const truncated  = Boolean(output?.truncated);

  const shortPath = filePath.split("/").slice(-2).join("/");

  return (
    <div className="rounded-lg bg-surface-container-low/40 border border-outline-variant/10 overflow-hidden">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-surface-container-low/60 transition-colors duration-150"
      >
        <span className="material-symbols-outlined text-[15px] text-primary-fixed/50 shrink-0">
          draft
        </span>
        <span className="text-[10px] uppercase tracking-[0.18em] text-on-surface-variant/50 font-mono flex-1 truncate">
          {shortPath || "Read file"}
        </span>
        {totalLines !== undefined && (
          <span className="text-[9px] font-mono text-on-surface-variant/25 shrink-0">
            {totalLines} lines
          </span>
        )}
        {!hasResult && isStreaming && (
          <span className="w-1.5 h-1.5 rounded-full bg-primary-fixed/40 animate-pulse shrink-0" />
        )}
        {hasResult && (
          <span className={`material-symbols-outlined text-[14px] shrink-0 ${isOk ? "text-primary-container/70" : "text-error/60"}`}>
            {isOk ? "check_circle" : "cancel"}
          </span>
        )}
        <span className={`material-symbols-outlined text-[14px] text-on-surface-variant/25 shrink-0 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}>
          expand_more
        </span>
      </button>

      {expanded && (
        <div className="px-3 pb-3 border-t border-outline-variant/10">
          <div className="pt-2.5">
            <p className="text-[9px] uppercase tracking-widest text-on-surface-variant/30 mb-1 font-mono">
              {filePath}
            </p>
            {isOk && content ? (
              <>
                <pre className="text-[11px] font-mono text-on-surface/55 bg-surface-container-lowest/60 rounded-md px-2.5 py-2 overflow-x-auto whitespace-pre-wrap wrap-break-word max-h-64 overflow-y-auto">
                  {content}
                </pre>
                {truncated && (
                  <p className="text-[9px] text-on-surface-variant/30 font-mono mt-1">
                    {String(output?.hint ?? "Archivo truncado.")}
                  </p>
                )}
              </>
            ) : !isOk ? (
              <p className="text-[11px] text-error/60 font-mono">{call.result?.error}</p>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}

// ── LspDiagnostics (sub-componente reutilizable) ──────────────────────────────

interface LspResult {
  clean:        boolean
  errorCount?:  number
  warningCount?: number
  errors?:      string[]
  warnings?:    string[]
  skipped?:     boolean
  skipReason?:  string
}

function LspDiagnostics({ lsp }: { lsp: LspResult }) {
  const [showWarnings, setShowWarnings] = useState(false);

  if (lsp.skipped) return null;

  if (lsp.clean) {
    return (
      <div className="flex items-center gap-1.5 pt-1">
        <span className="material-symbols-outlined text-[12px] text-primary-container/60">check_circle</span>
        <span className="text-[9px] uppercase tracking-widest font-mono text-primary-container/50">
          Sin errores de tipo
        </span>
      </div>
    );
  }

  const errors   = lsp.errors   ?? [];
  const warnings = lsp.warnings ?? [];

  return (
    <div className="space-y-1.5 pt-1.5 border-t border-outline-variant/10 mt-1.5">
      {/* Errores */}
      {errors.length > 0 && (
        <div>
          <div className="flex items-center gap-1.5 mb-1">
            <span className="material-symbols-outlined text-[12px] text-error/60">error</span>
            <span className="text-[9px] uppercase tracking-widest font-mono text-error/60">
              {errors.length} error{errors.length !== 1 ? "es" : ""} de tipo
            </span>
          </div>
          <ul className="space-y-0.5">
            {errors.map((e, i) => (
              <li key={i} className="text-[10px] font-mono text-error/70 bg-error/5 rounded px-2 py-1 leading-relaxed">
                {e}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Advertencias (colapsables) */}
      {warnings.length > 0 && (
        <div>
          <button
            onClick={() => setShowWarnings((v) => !v)}
            className="flex items-center gap-1.5 hover:opacity-80 transition-opacity"
          >
            <span className="material-symbols-outlined text-[12px] text-yellow-500/50">warning</span>
            <span className="text-[9px] uppercase tracking-widest font-mono text-yellow-500/50">
              {warnings.length} advertencia{warnings.length !== 1 ? "s" : ""}
            </span>
            <span className={`material-symbols-outlined text-[11px] text-on-surface-variant/25 transition-transform duration-150 ${showWarnings ? "rotate-180" : ""}`}>
              expand_more
            </span>
          </button>
          {showWarnings && (
            <ul className="mt-1 space-y-0.5">
              {warnings.map((w, i) => (
                <li key={i} className="text-[10px] font-mono text-yellow-500/60 bg-yellow-500/5 rounded px-2 py-1 leading-relaxed">
                  {w}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

// ── EditFileRow ───────────────────────────────────────────────────────────────

function EditFileRow({
  call,
  isStreaming,
}: {
  call: ToolCallEntry;
  isStreaming?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const hasResult = call.result !== undefined;
  const isOk      = call.result?.ok;
  const filePath  = String(call.input?.path ?? "");
  const oldStr    = String(call.input?.old_string ?? "");
  const newStr    = String(call.input?.new_string ?? "");
  const output    = call.result?.output as Record<string, unknown> | undefined;
  const lsp       = output?.lsp as LspResult | undefined;

  const isCreate  = oldStr === "";
  const isDelete  = newStr === "" && oldStr !== "";
  const shortPath = filePath.split("/").slice(-2).join("/");
  const badge     = isCreate ? "Nuevo" : isDelete ? "Eliminar" : "Editar";
  const hasLspErrors = lsp && !lsp.clean && (lsp.errorCount ?? 0) > 0;
  const badgeColor = hasLspErrors
    ? "text-error/70"
    : isCreate
    ? "text-tertiary-fixed-dim/70"
    : isDelete
    ? "text-error/60"
    : "text-primary-fixed/60";

  return (
    <div className="rounded-lg bg-surface-container-low/40 border border-outline-variant/10 overflow-hidden">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-surface-container-low/60 transition-colors duration-150"
      >
        <span className="material-symbols-outlined text-[15px] text-primary-fixed/50 shrink-0">
          edit_document
        </span>
        <span className="text-[10px] uppercase tracking-[0.18em] text-on-surface-variant/50 font-mono flex-1 truncate">
          {shortPath || "Edit file"}
        </span>
        <span className={`text-[9px] uppercase tracking-[0.12em] font-mono shrink-0 ${badgeColor}`}>
          {hasLspErrors ? `${lsp!.errorCount} error${lsp!.errorCount !== 1 ? "es" : ""}` : badge}
        </span>
        {!hasResult && isStreaming && (
          <span className="w-1.5 h-1.5 rounded-full bg-primary-fixed/40 animate-pulse shrink-0" />
        )}
        {hasResult && (
          <span className={`material-symbols-outlined text-[14px] shrink-0 ${isOk ? "text-primary-container/70" : "text-error/60"}`}>
            {isOk ? "check_circle" : "cancel"}
          </span>
        )}
        <span className={`material-symbols-outlined text-[14px] text-on-surface-variant/25 shrink-0 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}>
          expand_more
        </span>
      </button>

      {expanded && (
        <div className="px-3 pb-3 space-y-2.5 border-t border-outline-variant/10">
          <p className="text-[9px] uppercase tracking-widest text-on-surface-variant/25 font-mono pt-2.5">
            {filePath}
          </p>

          {!isCreate && (
            <div>
              <p className="text-[9px] uppercase tracking-widest text-error/40 mb-1">Eliminar</p>
              <pre className="text-[11px] font-mono text-on-surface/45 bg-error/5 border border-error/10 rounded-md px-2.5 py-2 overflow-x-auto whitespace-pre-wrap wrap-break-word max-h-40 overflow-y-auto">
                {oldStr}
              </pre>
            </div>
          )}

          {newStr !== "" && (
            <div>
              <p className="text-[9px] uppercase tracking-widest text-primary-container/50 mb-1">
                {isCreate ? "Contenido" : "Insertar"}
              </p>
              <pre className="text-[11px] font-mono text-on-surface/55 bg-primary-fixed/5 border border-primary-fixed/10 rounded-md px-2.5 py-2 overflow-x-auto whitespace-pre-wrap wrap-break-word max-h-40 overflow-y-auto">
                {newStr}
              </pre>
            </div>
          )}

          {hasResult && !isOk && (
            <p className="text-[11px] text-error/60 font-mono">{call.result?.error}</p>
          )}
          {hasResult && isOk && output?.created === false && (
            <p className="text-[9px] text-primary-container/50 font-mono uppercase tracking-widest">
              Archivo actualizado
            </p>
          )}
          {hasResult && isOk && output?.created === true && (
            <p className="text-[9px] text-tertiary-fixed-dim/60 font-mono uppercase tracking-widest">
              Archivo creado · {String(output.linesWritten ?? 0)} líneas
            </p>
          )}
          {hasResult && isOk && lsp && <LspDiagnostics lsp={lsp} />}
        </div>
      )}
    </div>
  );
}

// ── GlobRow ───────────────────────────────────────────────────────────────────

function GlobRow({
  call,
  isStreaming,
}: {
  call: ToolCallEntry;
  isStreaming?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const hasResult = call.result !== undefined;
  const isOk      = call.result?.ok;
  const pattern   = String(call.input?.pattern ?? "");
  const output    = call.result?.output as Record<string, unknown> | undefined;
  const files     = Array.isArray(output?.files) ? (output.files as unknown[]).map(String) : [];
  const count     = output?.count as number | undefined;
  const truncated = Boolean(output?.truncated);

  return (
    <div className="rounded-lg bg-surface-container-low/40 border border-outline-variant/10 overflow-hidden">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-surface-container-low/60 transition-colors duration-150"
      >
        <span className="material-symbols-outlined text-[15px] text-primary-fixed/50 shrink-0">
          folder_search
        </span>
        <span className="text-[10px] uppercase tracking-[0.18em] text-on-surface-variant/50 font-mono flex-1 truncate">
          {pattern || "glob"}
        </span>
        {count !== undefined && (
          <span className="text-[9px] font-mono text-on-surface-variant/30 shrink-0">
            {count} {count === 1 ? "archivo" : "archivos"}
          </span>
        )}
        {!hasResult && isStreaming && (
          <span className="w-1.5 h-1.5 rounded-full bg-primary-fixed/40 animate-pulse shrink-0" />
        )}
        {hasResult && (
          <span className={`material-symbols-outlined text-[14px] shrink-0 ${isOk ? "text-primary-container/70" : "text-error/60"}`}>
            {isOk ? "check_circle" : "cancel"}
          </span>
        )}
        <span className={`material-symbols-outlined text-[14px] text-on-surface-variant/25 shrink-0 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}>
          expand_more
        </span>
      </button>

      {expanded && (
        <div className="px-3 pb-3 border-t border-outline-variant/10 pt-2.5">
          {isOk && files.length > 0 ? (
            <>
              <ul className="space-y-0.5 max-h-48 overflow-y-auto">
                {files.map((f, i) => (
                  <li key={i} className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[11px] text-on-surface-variant/25 shrink-0">
                      insert_drive_file
                    </span>
                    <span className="text-[11px] font-mono text-on-surface/50 truncate">{f}</span>
                  </li>
                ))}
              </ul>
              {truncated && (
                <p className="text-[9px] font-mono text-on-surface-variant/25 mt-1.5">
                  Resultados truncados. Ajusta el patrón para ser más específico.
                </p>
              )}
            </>
          ) : isOk ? (
            <p className="text-[11px] text-on-surface-variant/35 font-mono">Sin resultados.</p>
          ) : (
            <p className="text-[11px] text-error/60 font-mono">{call.result?.error}</p>
          )}
        </div>
      )}
    </div>
  );
}

// ── GrepRow ───────────────────────────────────────────────────────────────────

function GrepRow({
  call,
  isStreaming,
}: {
  call: ToolCallEntry;
  isStreaming?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const hasResult = call.result !== undefined;
  const isOk      = call.result?.ok;
  const pattern   = String(call.input?.pattern ?? "");
  const output    = call.result?.output as Record<string, unknown> | undefined;
  const count     = output?.count as number | undefined;
  const matches   = String(output?.matches ?? "");
  const truncated = Boolean(output?.truncated);

  return (
    <div className="rounded-lg bg-surface-container-low/40 border border-outline-variant/10 overflow-hidden">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-surface-container-low/60 transition-colors duration-150"
      >
        <span className="material-symbols-outlined text-[15px] text-primary-fixed/50 shrink-0">
          search_insights
        </span>
        <span className="text-[10px] uppercase tracking-[0.18em] text-on-surface-variant/50 font-mono flex-1 truncate">
          {pattern || "grep"}
        </span>
        {count !== undefined && (
          <span className="text-[9px] font-mono text-on-surface-variant/30 shrink-0">
            {count} {count === 1 ? "coincidencia" : "coincidencias"}
          </span>
        )}
        {!hasResult && isStreaming && (
          <span className="w-1.5 h-1.5 rounded-full bg-primary-fixed/40 animate-pulse shrink-0" />
        )}
        {hasResult && (
          <span className={`material-symbols-outlined text-[14px] shrink-0 ${isOk ? "text-primary-container/70" : "text-error/60"}`}>
            {isOk ? "check_circle" : "cancel"}
          </span>
        )}
        <span className={`material-symbols-outlined text-[14px] text-on-surface-variant/25 shrink-0 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}>
          expand_more
        </span>
      </button>

      {expanded && (
        <div className="px-3 pb-3 border-t border-outline-variant/10 pt-2.5">
          {isOk && matches && matches !== "(sin coincidencias)" ? (
            <>
              <pre className="text-[11px] font-mono text-on-surface/50 bg-surface-container-lowest/60 rounded-md px-2.5 py-2 overflow-x-auto whitespace-pre-wrap wrap-break-word max-h-64 overflow-y-auto">
                {matches}
              </pre>
              {truncated && (
                <p className="text-[9px] font-mono text-on-surface-variant/25 mt-1.5">
                  Resultados truncados. Usa glob filter o un path más específico para acotar.
                </p>
              )}
            </>
          ) : isOk ? (
            <p className="text-[11px] text-on-surface-variant/35 font-mono">Sin coincidencias.</p>
          ) : (
            <p className="text-[11px] text-error/60 font-mono">{call.result?.error}</p>
          )}
        </div>
      )}
    </div>
  );
}

// ── LspRow ────────────────────────────────────────────────────────────────────

function LspRow({
  call,
  isStreaming,
}: {
  call: ToolCallEntry;
  isStreaming?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const hasResult = call.result !== undefined;
  const isOk      = call.result?.ok;
  const action    = String(call.input?.action ?? "diagnostics");
  const output    = call.result?.output as Record<string, unknown> | undefined;
  const lsp       = output as LspResult | undefined;
  const refCount  = output?.count as number | undefined;

  const isDiag    = action === "diagnostics";
  const hasErrors = isDiag && lsp && !lsp.clean && (lsp.errorCount ?? 0) > 0;

  const sublabel  = isDiag
    ? (hasErrors ? `${lsp!.errorCount} errores` : (lsp?.clean ? "limpio" : ""))
    : (refCount !== undefined ? `${refCount} refs` : "");

  return (
    <div className="rounded-lg bg-surface-container-low/40 border border-outline-variant/10 overflow-hidden">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-surface-container-low/60 transition-colors duration-150"
      >
        <span className="material-symbols-outlined text-[15px] text-primary-fixed/50 shrink-0">
          bug_report
        </span>
        <span className="text-[10px] uppercase tracking-[0.18em] text-on-surface-variant/50 font-mono flex-1">
          LSP · {action}
        </span>
        {sublabel && (
          <span className={`text-[9px] font-mono shrink-0 ${hasErrors ? "text-error/60" : "text-primary-container/50"}`}>
            {sublabel}
          </span>
        )}
        {!hasResult && isStreaming && (
          <span className="w-1.5 h-1.5 rounded-full bg-primary-fixed/40 animate-pulse shrink-0" />
        )}
        {hasResult && (
          <span className={`material-symbols-outlined text-[14px] shrink-0 ${isOk ? (hasErrors ? "text-error/60" : "text-primary-container/70") : "text-error/60"}`}>
            {isOk ? (hasErrors ? "error" : "check_circle") : "cancel"}
          </span>
        )}
        <span className={`material-symbols-outlined text-[14px] text-on-surface-variant/25 shrink-0 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}>
          expand_more
        </span>
      </button>

      {expanded && (
        <div className="px-3 pb-3 border-t border-outline-variant/10 pt-2.5">
          {isOk && isDiag && lsp ? (
            <LspDiagnostics lsp={lsp} />
          ) : isOk && !isDiag ? (
            <pre className="text-[11px] font-mono text-on-surface/50 bg-surface-container-lowest/60 rounded-md px-2.5 py-2 overflow-x-auto whitespace-pre-wrap wrap-break-word max-h-64 overflow-y-auto">
              {String(output?.results ?? "(sin resultados)")}
            </pre>
          ) : (
            <p className="text-[11px] text-error/60 font-mono">{call.result?.error}</p>
          )}
        </div>
      )}
    </div>
  );
}

// ── BashRow ───────────────────────────────────────────────────────────────────

function BashRow({
  call,
  isStreaming,
}: {
  call: ToolCallEntry;
  isStreaming?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const hasResult  = call.result !== undefined;
  const isOk       = call.result?.ok;
  const command    = String(call.input?.command ?? "");
  const output     = call.result?.output as Record<string, unknown> | undefined;
  const exitCode   = output?.exitCode as number | undefined;
  const stdout     = output?.stdout   as string | null | undefined;
  const stderr     = output?.stderr   as string | null | undefined;
  const truncated  = Boolean(output?.truncated);

  // Muestra solo la primera línea del comando en el header
  const cmdPreview = command.split('\n')[0]!.slice(0, 72) + (command.length > 72 ? '…' : '');

  return (
    <div className="rounded-lg bg-surface-container-low/40 border border-outline-variant/10 overflow-hidden font-mono">
      {/* Header */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-surface-container-low/60 transition-colors duration-150"
      >
        <span className="material-symbols-outlined text-[15px] text-primary-fixed/50 shrink-0">
          terminal
        </span>
        <span className="text-[10px] text-on-surface-variant/55 flex-1 truncate">
          {cmdPreview}
        </span>
        {exitCode !== undefined && (
          <span className={`text-[9px] uppercase tracking-[0.12em] shrink-0 ${exitCode === 0 ? "text-primary-container/50" : "text-error/60"}`}>
            exit {exitCode}
          </span>
        )}
        {!hasResult && isStreaming && (
          <span className="w-1.5 h-1.5 rounded-full bg-primary-fixed/40 animate-pulse shrink-0" />
        )}
        {hasResult && (
          <span className={`material-symbols-outlined text-[14px] shrink-0 ${isOk ? "text-primary-container/70" : "text-error/60"}`}>
            {isOk ? "check_circle" : "cancel"}
          </span>
        )}
        <span className={`material-symbols-outlined text-[14px] text-on-surface-variant/25 shrink-0 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}>
          expand_more
        </span>
      </button>

      {expanded && (
        <div className="border-t border-outline-variant/10">
          {/* Comando completo si es multilínea */}
          {command.includes('\n') && (
            <div className="px-3 pt-2.5 pb-1.5 border-b border-outline-variant/5">
              <p className="text-[9px] uppercase tracking-widest text-on-surface-variant/25 mb-1">Comando</p>
              <pre className="text-[11px] text-on-surface/50 whitespace-pre-wrap">{command}</pre>
            </div>
          )}

          {/* stdout */}
          {stdout && (
            <div className="px-3 pt-2.5 pb-1.5">
              <p className="text-[9px] uppercase tracking-widest text-primary-container/40 mb-1">stdout</p>
              <pre className="text-[11px] text-on-surface/60 bg-surface-container-lowest/60 rounded-md px-2.5 py-2 overflow-x-auto whitespace-pre-wrap wrap-break-word max-h-64 overflow-y-auto leading-relaxed">
                {stdout}
              </pre>
            </div>
          )}

          {/* stderr */}
          {stderr && (
            <div className="px-3 pt-1.5 pb-2.5">
              <p className="text-[9px] uppercase tracking-widest text-error/40 mb-1">stderr</p>
              <pre className="text-[11px] text-error/60 bg-error/5 border border-error/10 rounded-md px-2.5 py-2 overflow-x-auto whitespace-pre-wrap wrap-break-word max-h-40 overflow-y-auto leading-relaxed">
                {stderr}
              </pre>
            </div>
          )}

          {/* Sin salida */}
          {!stdout && !stderr && hasResult && isOk && (
            <p className="px-3 py-2.5 text-[10px] text-on-surface-variant/30">(sin salida)</p>
          )}

          {/* Error del handler */}
          {hasResult && !isOk && !stderr && (
            <p className="px-3 py-2.5 text-[11px] text-error/60">{call.result?.error}</p>
          )}

          {truncated && (
            <p className="px-3 pb-2 text-[9px] text-on-surface-variant/25 uppercase tracking-widest">
              Salida truncada — usa limit o filtra con grep/head
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// ── WriteFileRow ──────────────────────────────────────────────────────────────

function WriteFileRow({
  call,
  isStreaming,
}: {
  call: ToolCallEntry;
  isStreaming?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const hasResult  = call.result !== undefined;
  const isOk       = call.result?.ok;
  const filePath   = String(call.input?.path ?? "");
  const kind       = String(call.input?.type ?? "file");
  const content    = String(call.input?.content ?? "");
  const output     = call.result?.output as Record<string, unknown> | undefined;
  const lsp        = output?.lsp as LspResult | undefined;
  const overwritten = Boolean(output?.overwritten);
  const isDir      = kind === "directory" || output?.type === "directory";
  const hasLspErrors = lsp && !lsp.clean && (lsp.errorCount ?? 0) > 0;

  const shortPath  = filePath.split("/").slice(-2).join("/");
  const badge      = isDir ? "Directorio" : overwritten ? "Sobrescribir" : "Nuevo";
  const badgeColor = hasLspErrors
    ? "text-error/70"
    : isDir
    ? "text-tertiary-fixed-dim/60"
    : overwritten
    ? "text-yellow-500/60"
    : "text-primary-container/60";

  return (
    <div className="rounded-lg bg-surface-container-low/40 border border-outline-variant/10 overflow-hidden">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-surface-container-low/60 transition-colors duration-150"
      >
        <span className="material-symbols-outlined text-[15px] text-primary-fixed/50 shrink-0">
          {isDir ? "create_new_folder" : "note_add"}
        </span>
        <span className="text-[10px] uppercase tracking-[0.18em] text-on-surface-variant/50 font-mono flex-1 truncate">
          {shortPath || "Write file"}
        </span>
        <span className={`text-[9px] uppercase tracking-[0.12em] font-mono shrink-0 ${badgeColor}`}>
          {hasLspErrors ? `${lsp!.errorCount} error${lsp!.errorCount !== 1 ? "es" : ""}` : badge}
        </span>
        {!hasResult && isStreaming && (
          <span className="w-1.5 h-1.5 rounded-full bg-primary-fixed/40 animate-pulse shrink-0" />
        )}
        {hasResult && (
          <span className={`material-symbols-outlined text-[14px] shrink-0 ${isOk ? (hasLspErrors ? "text-error/60" : "text-primary-container/70") : "text-error/60"}`}>
            {isOk ? (hasLspErrors ? "error" : "check_circle") : "cancel"}
          </span>
        )}
        <span className={`material-symbols-outlined text-[14px] text-on-surface-variant/25 shrink-0 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}>
          expand_more
        </span>
      </button>

      {expanded && (
        <div className="px-3 pb-3 space-y-2.5 border-t border-outline-variant/10">
          <p className="text-[9px] uppercase tracking-widest text-on-surface-variant/25 font-mono pt-2.5">
            {filePath}
          </p>

          {!isDir && content && (
            <div>
              <p className="text-[9px] uppercase tracking-widest text-primary-container/50 mb-1">
                Contenido
              </p>
              <pre className="text-[11px] font-mono text-on-surface/55 bg-primary-fixed/5 border border-primary-fixed/10 rounded-md px-2.5 py-2 overflow-x-auto whitespace-pre-wrap wrap-break-word max-h-48 overflow-y-auto">
                {content}
              </pre>
            </div>
          )}

          {hasResult && !isOk && (
            <p className="text-[11px] text-error/60 font-mono">{call.result?.error}</p>
          )}
          {hasResult && isOk && output && (
            <p className="text-[9px] font-mono uppercase tracking-widest text-on-surface-variant/30">
              {isDir
                ? "Directorio creado"
                : `${overwritten ? "Sobrescrito" : "Creado"} · ${String(output.linesWritten ?? 0)} líneas`}
            </p>
          )}
          {hasResult && isOk && lsp && <LspDiagnostics lsp={lsp} />}
        </div>
      )}
    </div>
  );
}

// ── SetCwdRow ─────────────────────────────────────────────────────────────────

function SetCwdRow({ call }: { call: ToolCallEntry }) {
  const isOk    = call.result?.ok;
  const output  = call.result?.output as Record<string, unknown> | undefined;
  const rel     = String(output?.rel ?? call.input?.path ?? "");
  const hasResult = call.result !== undefined;

  return (
    <div className="flex items-center gap-2 py-0.5">
      <span className="material-symbols-outlined text-[13px] text-on-surface-variant/35 shrink-0">
        folder_open
      </span>
      <span className="text-[10px] font-mono text-on-surface-variant/40 flex-1 truncate">
        cwd → {rel || String(call.input?.path ?? "")}
      </span>
      {hasResult && (
        <span className={`material-symbols-outlined text-[12px] shrink-0 ${isOk ? "text-primary-container/50" : "text-error/50"}`}>
          {isOk ? "check" : "cancel"}
        </span>
      )}
    </div>
  );
}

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

// ── ThinkingBlock ─────────────────────────────────────────────────────────────

function ThinkingBlock({
  content,
  forceClose,
  isStreaming,
}: {
  content: string;
  forceClose: boolean;
  isStreaming: boolean;
}) {
  const [val, setVal] = useState(forceClose ? "" : "thinking");
  const [hasClosed, setHasClosed] = useState(forceClose);

  useEffect(() => {
    if (forceClose && !hasClosed) {
      setVal("");
      setHasClosed(true);
    }
  }, [forceClose, hasClosed]);

  return (
    <Accordion
      type="single"
      collapsible
      value={val}
      onValueChange={setVal}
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
                isStreaming && !forceClose ? "animate-pulse" : ""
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
            {content}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// ── MessageProps ──────────────────────────────────────────────────────────────

interface MessageProps {
  role:           "user" | "assistant";
  content:        string;
  processSteps?:  ProcessStep[];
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
  processSteps,
  memoryCount,
  durationMs,
  model,
  isStreaming,
  evalTokens,
  promptTokens,
}: MessageProps) {
  const [copied, setCopied] = useState(false);
  const isUser = role === "user";

  const hasAutoClosed = content.length > 0;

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

  const hasTools = processSteps?.some(s => s.type === "tool");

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

      {/* Secuencia intercalada de Status / Pensamiento / Herramientas */}
      {processSteps && processSteps.length > 0 && (
        <div className="w-full max-w-2xl space-y-2">
          {processSteps.map((step, idx) => {
            const isLast = idx === processSteps.length - 1;

            if (step.type === "status") {
              return (
                <StatusStepRow
                  key={idx}
                  label={step.label}
                  sublabel={step.sublabel}
                  done={step.done}
                  isStreaming={Boolean(isStreaming && isLast && !step.done)}
                />
              );
            } else if (step.type === "thinking") {
              return (
                <ThinkingBlock
                  key={idx}
                  content={step.content}
                  forceClose={hasAutoClosed}
                  isStreaming={Boolean(isStreaming && isLast)}
                />
              );
            } else if (step.type === "tool") {
              const streaming = Boolean(isStreaming && isLast && !step.call.result);
              if (step.call.name === "enter_plan_mode") {
                return <PlanModeRow key={idx} call={step.call} isStreaming={streaming} />;
              }
              if (step.call.name === "read_file") {
                return <ReadFileRow key={idx} call={step.call} isStreaming={streaming} />;
              }
              if (step.call.name === "edit_file") {
                return <EditFileRow key={idx} call={step.call} isStreaming={streaming} />;
              }
              if (step.call.name === "glob") {
                return <GlobRow key={idx} call={step.call} isStreaming={streaming} />;
              }
              if (step.call.name === "grep") {
                return <GrepRow key={idx} call={step.call} isStreaming={streaming} />;
              }
              if (step.call.name === "lsp") {
                return <LspRow key={idx} call={step.call} isStreaming={streaming} />;
              }
              if (step.call.name === "bash") {
                return <BashRow key={idx} call={step.call} isStreaming={streaming} />;
              }
              if (step.call.name === "write_file") {
                return <WriteFileRow key={idx} call={step.call} isStreaming={streaming} />;
              }
              if (step.call.name === "set_cwd") {
                return <SetCwdRow key={idx} call={step.call} />;
              }
              return <ToolCallRow key={idx} call={step.call} isStreaming={streaming} />;
            }
          })}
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
