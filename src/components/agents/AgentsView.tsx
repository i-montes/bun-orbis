import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";

// ── Types ─────────────────────────────────────────────────────────────────────
interface Agent {
  id: string;
  name: string;
  role: string;
  model: string;
  status: "active" | "idle" | "paused" | "error";
  lastRun: string;
  tasksCompleted: number;
  tokensConsumed: string;
  capabilities: string[];
  accent: string;
}

// ── Data ──────────────────────────────────────────────────────────────────────
const agents: Agent[] = [
  {
    id: "orb-01",
    name: "Synthesizer",
    role: "Research & Synthesis",
    model: "orbis-large",
    status: "active",
    lastRun: "2m ago",
    tasksCompleted: 142,
    tokensConsumed: "4.2M",
    capabilities: ["web_search", "summarize", "memory_write"],
    accent: "#00F5D4",
  },
  {
    id: "orb-02",
    name: "Executor",
    role: "Shell & Automation",
    model: "orbis-code",
    status: "active",
    lastRun: "8m ago",
    tasksCompleted: 87,
    tokensConsumed: "1.9M",
    capabilities: ["shell_exec", "file_ops", "git"],
    accent: "#26fedc",
  },
  {
    id: "orb-03",
    name: "Archivist",
    role: "Memory & Graph",
    model: "orbis-embed",
    status: "idle",
    lastRun: "1h ago",
    tasksCompleted: 310,
    tokensConsumed: "8.7M",
    capabilities: ["memory_read", "memory_write", "graph_traversal"],
    accent: "#eac33f",
  },
  {
    id: "orb-04",
    name: "Observer",
    role: "System Monitor",
    model: "orbis-small",
    status: "idle",
    lastRun: "3h ago",
    tasksCompleted: 55,
    tokensConsumed: "0.6M",
    capabilities: ["metrics", "alerts", "health_check"],
    accent: "#86c4b5",
  },
  {
    id: "orb-05",
    name: "Courier",
    role: "API Integration",
    model: "orbis-small",
    status: "paused",
    lastRun: "1d ago",
    tasksCompleted: 23,
    tokensConsumed: "0.3M",
    capabilities: ["http_fetch", "webhook", "transform"],
    accent: "#afefdf",
  },
];

// ── Status config ─────────────────────────────────────────────────────────────
const statusConfig = {
  active: { label: "Active", color: "#00F5D4", pulse: true },
  idle: { label: "Idle", color: "#b9cac4", pulse: false },
  paused: { label: "Paused", color: "#eac33f", pulse: false },
  error: { label: "Error", color: "#ffb4ab", pulse: true },
} as const;

// ── Sub-components ────────────────────────────────────────────────────────────
function StatusDot({ status, accent }: { status: Agent["status"]; accent: string }) {
  const cfg = statusConfig[status];
  return (
    <span
      className={`inline-block w-2 h-2 rounded-full shrink-0 ${cfg.pulse ? "animate-pulse" : ""}`}
      style={{ background: cfg.color }}
    />
  );
}

function CapabilityChip({ label, accent }: { label: string; accent: string }) {
  return (
    <span
      className="text-[9px] uppercase tracking-[0.14em] px-2.5 py-1 rounded-sm border font-medium"
      style={{
        color: accent,
        borderColor: `${accent}30`,
        background: `${accent}10`,
      }}
    >
      {label.replace(/_/g, " ")}
    </span>
  );
}

function MetricBlock({
  label,
  value,
  color,
}: {
  label: string;
  value: string | number;
  color?: string;
}) {
  return (
    <div className="flex flex-col gap-1 p-4 border border-[#3a4a46]/40 rounded-sm bg-[#1c1b1b]/50">
      <span className="text-[9px] uppercase tracking-widest text-[#b9cac4]/30">{label}</span>
      <span
        className="text-xl font-semibold"
        style={{ color: color ?? "#e5e2e1" }}
      >
        {value}
      </span>
    </div>
  );
}

// ── Agent row ─────────────────────────────────────────────────────────────────
function AgentRow({
  agent,
  onClick,
}: {
  agent: Agent;
  onClick: (a: Agent) => void;
}) {
  const st = statusConfig[agent.status];

  return (
    <article
      onClick={() => onClick(agent)}
      className="group relative flex items-center gap-5 px-6 py-5
                 border border-[#3a4a46]/60 rounded-sm
                 bg-[#1c1b1b]/30 backdrop-blur-sm
                 hover:border-[#3a4a46] hover:bg-[#1c1b1b]/60
                 transition-all duration-200 cursor-pointer overflow-hidden"
      style={{ ["--accent" as string]: agent.accent }}
    >
      {/* Hover gradient */}
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-sm"
        style={{
          background: `linear-gradient(100deg, ${agent.accent}08 0%, transparent 55%)`,
        }}
      />

      {/* Icon + status bubble */}
      <div
        className="relative shrink-0 flex items-center justify-center w-10 h-10 rounded-sm border"
        style={{
          background: `${agent.accent}10`,
          borderColor: `${agent.accent}28`,
        }}
      >
        <span
          className="material-symbols-outlined text-[20px]"
          style={{
            color: agent.accent,
            fontVariationSettings: "'FILL' 0, 'wght' 300, 'GRAD' 0, 'opsz' 24",
          }}
        >
          smart_toy
        </span>
        <span
          className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full border-2 border-[#131313] ${
            st.pulse ? "animate-pulse" : ""
          }`}
          style={{ background: st.color }}
        />
      </div>

      {/* Identity */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <p className="text-[#e5e2e1] font-semibold text-sm tracking-wide truncate">
            {agent.name}
          </p>
          <Badge
            className="text-[9px] uppercase tracking-[0.14em] px-1.5 py-0 rounded-sm border-0 font-medium"
            style={{
              color: st.color,
              background: `${st.color}15`,
            }}
          >
            {st.label}
          </Badge>
        </div>
        <p className="text-[11px] text-[#b9cac4]/50 truncate">{agent.role}</p>
      </div>

      {/* Capabilities (hidden on mobile) */}
      <div className="hidden sm:flex items-center gap-1.5 shrink-0">
        {agent.capabilities.map((cap) => (
          <span
            key={cap}
            className="text-[9px] uppercase tracking-[0.1em] px-1.5 py-0.5 rounded-sm border border-[#3a4a46]/50 text-[#b9cac4]/35"
          >
            {cap.replace(/_/g, " ")}
          </span>
        ))}
      </div>

      {/* Stats */}
      <div className="hidden md:flex items-center gap-5 shrink-0">
        <div className="flex flex-col items-end">
          <span className="text-[9px] uppercase tracking-widest text-[#b9cac4]/30">Last run</span>
          <span className="text-xs text-[#b9cac4]/70">{agent.lastRun}</span>
        </div>
        <div className="w-px h-6 bg-[#3a4a46]/50" />
        <div className="flex flex-col items-end">
          <span className="text-[9px] uppercase tracking-widest text-[#b9cac4]/30">Tasks</span>
          <span className="text-xs font-medium text-[#e5e2e1]/80">{agent.tasksCompleted}</span>
        </div>
        <div className="w-px h-6 bg-[#3a4a46]/50" />
        <div className="flex flex-col items-end">
          <span className="text-[9px] uppercase tracking-widest text-[#b9cac4]/30">Tokens</span>
          <span className="text-xs font-medium" style={{ color: `${agent.accent}` }}>
            {agent.tokensConsumed}
          </span>
        </div>
      </div>

      {/* Model + chevron */}
      <div className="shrink-0 flex items-center gap-3 ml-1">
        <span className="hidden lg:inline text-[9px] uppercase tracking-[0.15em] text-[#b9cac4]/25 font-mono">
          {agent.model}
        </span>
        <span
          className="material-symbols-outlined text-[16px] opacity-0 group-hover:opacity-100
                     -translate-x-1 group-hover:translate-x-0 transition-all duration-200"
          style={{ color: `${agent.accent}80` }}
        >
          chevron_right
        </span>
      </div>
    </article>
  );
}

// ── Agent detail sheet ────────────────────────────────────────────────────────
function AgentSheet({
  agent,
  open,
  onOpenChange,
}: {
  agent: Agent | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  if (!agent) return null;
  const st = statusConfig[agent.status];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:w-[420px] bg-[#131313]/98 backdrop-blur-2xl border-l border-[#3a4a46]/40 p-0 flex flex-col gap-0"
      >
        <ScrollArea className="flex-1">
          {/* Header */}
          <SheetHeader className="px-8 pt-8 pb-6 border-b border-[#3a4a46]/30">
            <p className="text-[9px] uppercase tracking-[0.22em] text-[#00F5D4]/50 mb-1">
              Agent Detail
            </p>
            <SheetTitle className="text-xl font-bold text-[#e5e2e1] tracking-tight">
              {agent.name}
            </SheetTitle>
            <SheetDescription className="text-[11px] text-[#b9cac4]/50 mt-0.5">
              {agent.role}
            </SheetDescription>
          </SheetHeader>

          <div className="px-8 py-6 space-y-7">
            {/* Status + model row */}
            <div className="flex items-center gap-3">
              <StatusDot status={agent.status} accent={agent.accent} />
              <span className="text-[11px] uppercase tracking-widest text-[#b9cac4]/60">
                {st.label}
              </span>
              <Separator orientation="vertical" className="h-3 bg-[#3a4a46]/60" />
              <span className="text-[11px] font-mono text-[#b9cac4]/35 uppercase tracking-widest">
                {agent.model}
              </span>
              <Separator orientation="vertical" className="h-3 bg-[#3a4a46]/60" />
              <span className="text-[11px] font-mono text-[#b9cac4]/35 uppercase tracking-widest">
                {agent.id}
              </span>
            </div>

            <Separator className="bg-[#3a4a46]/30" />

            {/* Metrics */}
            <div>
              <p className="text-[9px] uppercase tracking-[0.22em] text-[#b9cac4]/30 mb-3">
                Metrics
              </p>
              <div className="grid grid-cols-3 gap-3">
                <MetricBlock label="Tasks" value={agent.tasksCompleted} />
                <MetricBlock label="Tokens" value={agent.tokensConsumed} color={agent.accent} />
                <MetricBlock label="Last run" value={agent.lastRun} color="#b9cac4" />
              </div>
            </div>

            {/* Capabilities */}
            <div>
              <p className="text-[9px] uppercase tracking-[0.22em] text-[#b9cac4]/30 mb-3">
                Capabilities
              </p>
              <div className="flex flex-wrap gap-2">
                {agent.capabilities.map((cap) => (
                  <CapabilityChip key={cap} label={cap} accent={agent.accent} />
                ))}
              </div>
            </div>

            <Separator className="bg-[#3a4a46]/30" />

            {/* Actions */}
            <div>
              <p className="text-[9px] uppercase tracking-[0.22em] text-[#b9cac4]/30 mb-3">
                Actions
              </p>
              <div className="flex flex-col gap-2">
                <Button
                  variant="outline"
                  className="w-full justify-start gap-3 border-[#3a4a46]/60 bg-transparent
                             text-[#b9cac4]/60 hover:border-[#00F5D4]/30 hover:text-[#00F5D4]
                             hover:bg-[#00F5D4]/5 text-[11px] uppercase tracking-widest rounded-sm"
                >
                  <span className="material-symbols-outlined text-[16px]">play_circle</span>
                  Run Agent
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start gap-3 border-[#3a4a46]/60 bg-transparent
                             text-[#b9cac4]/60 hover:border-[#eac33f]/30 hover:text-[#eac33f]
                             hover:bg-[#eac33f]/5 text-[11px] uppercase tracking-widest rounded-sm"
                >
                  <span className="material-symbols-outlined text-[16px]">pause_circle</span>
                  Pause Agent
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start gap-3 border-[#3a4a46]/60 bg-transparent
                             text-[#b9cac4]/30 hover:border-[#ffb4ab]/30 hover:text-[#ffb4ab]
                             hover:bg-[#ffb4ab]/5 text-[11px] uppercase tracking-widest rounded-sm"
                >
                  <span className="material-symbols-outlined text-[16px]">delete_outline</span>
                  Remove Agent
                </Button>
              </div>
            </div>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

// ── Main view ─────────────────────────────────────────────────────────────────
export default function AgentsView() {
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const totalActive = agents.filter((a) => a.status === "active").length;
  const totalTasks = agents.reduce((s, a) => s + a.tasksCompleted, 0);

  function handleAgentClick(agent: Agent) {
    setSelectedAgent(agent);
    setSheetOpen(true);
  }

  return (
    <main className="relative min-h-screen w-full flex flex-col void-gradient px-6 pt-32 pb-24">
      {/* ── Page header ── */}
      <div className="w-full max-w-4xl mx-auto mb-12">
        <p className="text-[10px] tracking-[0.28em] uppercase text-[#00F5D4]/50 mb-2">
          Orbis / Agents
        </p>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h1 className="text-3xl font-bold tracking-tight text-[#e5e2e1]">
            Agent Fleet
          </h1>

          {/* Summary + action */}
          <div className="flex items-center gap-5 pb-1">
            <div className="flex flex-col items-end">
              <span className="text-[9px] uppercase tracking-widest text-[#b9cac4]/40">Active</span>
              <span className="text-lg font-semibold text-[#00F5D4]">
                {totalActive}
                <span className="text-[#b9cac4]/30 text-sm font-normal"> / {agents.length}</span>
              </span>
            </div>
            <div className="w-px h-8 bg-[#3a4a46]/60" />
            <div className="flex flex-col items-end">
              <span className="text-[9px] uppercase tracking-widest text-[#b9cac4]/40">Tasks run</span>
              <span className="text-lg font-semibold text-[#e5e2e1]">{totalTasks}</span>
            </div>

            <Button
              variant="outline"
              className="flex items-center gap-2 px-4 py-2 rounded-sm border border-[#3a4a46]
                         bg-transparent text-[#b9cac4]/60
                         hover:border-[#00F5D4]/30 hover:text-[#00F5D4] hover:bg-[#00F5D4]/5
                         text-[11px] uppercase tracking-widest"
            >
              <span className="material-symbols-outlined text-[16px]">add</span>
              New Agent
            </Button>
          </div>
        </div>

        {/* Divider */}
        <div className="mt-6 h-px bg-gradient-to-r from-[#00F5D4]/20 via-[#3a4a46]/30 to-transparent" />
      </div>

      {/* ── Agent list ── */}
      <div className="w-full max-w-4xl mx-auto flex flex-col gap-3">
        {agents.map((agent, i) => (
          <div
            key={agent.id}
            style={{
              animation: `row-in 0.3s cubic-bezier(0.4,0,0.2,1) ${i * 55}ms both`,
            }}
          >
            <AgentRow agent={agent} onClick={handleAgentClick} />
          </div>
        ))}
      </div>

      {/* ── Footer count ── */}
      <div className="w-full max-w-4xl mx-auto mt-10 flex items-center gap-3">
        <div className="h-px flex-1 bg-[#3a4a46]/20" />
        <p className="text-[10px] uppercase tracking-widest text-[#b9cac4]/20">
          {agents.length} agent{agents.length !== 1 ? "s" : ""} registered
        </p>
        <div className="h-px flex-1 bg-[#3a4a46]/20" />
      </div>

      {/* ── Detail Sheet ── */}
      <AgentSheet
        agent={selectedAgent}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
      />

      <style>{`
        @keyframes row-in {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </main>
  );
}
