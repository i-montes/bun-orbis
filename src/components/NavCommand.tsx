"use client";

import { useState, useEffect } from "react";
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";

// ── Nav items (kept in sync with navbar.astro) ────────────────────────────────
const NAV_ITEMS = [
  {
    id: "chat",
    label: "Chat",
    icon: "chat_bubble",
    description: "Conversational AI interface",
    href: "/",
    accent: "#00F5D4",
    group: "Modules",
  },
  {
    id: "shell",
    label: "Shell",
    icon: "terminal",
    description: "Integrated command shell",
    href: "/shell",
    accent: "#26fedc",
    group: "Modules",
  },
  {
    id: "systems",
    label: "Systems",
    icon: "hub",
    description: "System monitoring & control",
    href: "/systems",
    accent: "#86c4b5",
    group: "Modules",
  },
  {
    id: "memory",
    label: "Memory",
    icon: "account_tree",
    description: "Graph memory for LLM context",
    href: "/memory",
    accent: "#eac33f",
    group: "Modules",
  },
  {
    id: "agents",
    label: "Agents",
    icon: "smart_toy",
    description: "Autonomous agent management",
    href: "/agents",
    accent: "#afefdf",
    group: "Modules",
  },
  {
    id: "settings",
    label: "Settings",
    icon: "settings",
    description: "Orbis configuration",
    href: "/settings",
    accent: "#b9cac4",
    group: "System",
  },
] as const;

// ── Trigger button ────────────────────────────────────────────────────────────
function LauncherTrigger({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label="Open command palette (⌘K)"
      className="group relative flex items-center gap-2 h-8 px-3
                 rounded-sm border border-[#3a4a46]/70
                 bg-[#1c1b1b]/60 backdrop-blur-sm
                 text-[#b9cac4]/40 text-[11px] uppercase tracking-widest
                 hover:border-[#00F5D4]/30 hover:text-[#00F5D4]/70
                 hover:bg-[#00F5D4]/4
                 transition-all duration-200 cursor-pointer"
    >
      <span
        className="material-symbols-outlined text-[16px] transition-all duration-200 group-hover:rotate-12"
        style={{
          fontVariationSettings: "'FILL' 0, 'wght' 300, 'GRAD' 0, 'opsz' 24",
        }}
      >
        terminal
      </span>
      <span className="hidden sm:inline">Navigate</span>
      <kbd
        className="hidden sm:inline-flex items-center gap-0.5 ml-1
                   text-[9px] font-mono text-[#b9cac4]/25
                   border border-[#3a4a46]/60 rounded-sm px-1 py-0.5"
      >
        ⌘K
      </kbd>
    </button>
  );
}

// ── Command Item row ──────────────────────────────────────────────────────────
function NavCommandItem({
  item,
  isActive,
  onSelect,
}: {
  item: (typeof NAV_ITEMS)[number];
  isActive: boolean;
  onSelect: () => void;
}) {
  return (
    <CommandItem
      key={item.id}
      value={`${item.label} ${item.description} ${item.id}`}
      onSelect={onSelect}
      className="group flex items-center gap-3 px-3 py-2.5 rounded-sm cursor-pointer
                 data-selected:bg-[#1c1b1b]/80
                 transition-all duration-150"
    >
      {/* Icon */}
      <div
        className="shrink-0 flex items-center justify-center w-8 h-8 rounded-sm border"
        style={{
          background: `${item.accent}12`,
          borderColor: `${item.accent}28`,
        }}
      >
        <span
          className="material-symbols-outlined text-[17px]"
          style={{
            color: item.accent,
            fontVariationSettings: `'FILL' ${isActive ? 1 : 0}, 'wght' 300, 'GRAD' 0, 'opsz' 24`,
          }}
        >
          {item.icon}
        </span>
      </div>

      {/* Text */}
      <div className="flex-1 min-w-0">
        <p
          className="text-sm font-medium tracking-wide truncate"
          style={{ color: isActive ? item.accent : "#e5e2e1" }}
        >
          {item.label}
        </p>
        <p className="text-[10px] text-[#b9cac4]/40 truncate leading-snug">
          {item.description}
        </p>
      </div>

      {/* Active badge or shortcut hint */}
      {isActive ? (
        <span
          className="shrink-0 text-[9px] uppercase tracking-[0.18em] px-1.5 py-0.5 rounded-sm border font-semibold"
          style={{
            color: item.accent,
            borderColor: `${item.accent}30`,
            background: `${item.accent}12`,
          }}
        >
          current
        </span>
      ) : (
        <span
          className="material-symbols-outlined text-[14px] opacity-0
                     group-data-selected:opacity-100 transition-opacity duration-150"
          style={{ color: `${item.accent}70` }}
        >
          arrow_forward
        </span>
      )}
    </CommandItem>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function NavCommand({ currentPath }: { currentPath: string }) {
  const [open, setOpen] = useState(false);

  // ⌘K / Ctrl+K to open
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    }
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  function isActive(href: string) {
    if (href === "/") return currentPath === "/" || currentPath === "";
    return currentPath === href || currentPath.startsWith(href + "/");
  }

  function navigate(href: string) {
    setOpen(false);
    window.location.href = href;
  }

  const groups = [...new Set(NAV_ITEMS.map((i) => i.group))];

  return (
    <>
      <LauncherTrigger onClick={() => setOpen(true)} />

      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Orbis Navigation"
        description="Navigate to any module"
        className="
          !rounded-sm border border-[#3a4a46]/60
          bg-[#131313]/96 backdrop-blur-2xl
          shadow-[0_32px_80px_rgba(0,0,0,0.7),0_0_0_1px_rgba(38,254,220,0.04)]
          max-w-lg
        "
      >
        {/* Inner command wrapper */}
        <Command
          className="bg-transparent rounded-sm"
          shouldFilter
        />

        {/* We render Command contents directly inside CommandDialog children  */}
        <div className="flex flex-col">
          {/* Search input */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-[#3a4a46]/30">
            <span
              className="material-symbols-outlined text-[18px] text-[#00F5D4]/40 shrink-0"
              style={{ fontVariationSettings: "'FILL' 0, 'wght' 300, 'GRAD' 0, 'opsz' 24" }}
            >
              search
            </span>
            <CommandInput
              placeholder="Navigate to…"
              className="
                flex-1 bg-transparent border-none outline-none ring-0
                text-sm text-[#e5e2e1] placeholder:text-[#b9cac4]/30
                focus:outline-none focus-visible:ring-0
                tracking-wide
              "
            />
            <kbd className="shrink-0 text-[9px] font-mono text-[#b9cac4]/20 border border-[#3a4a46]/50 rounded-sm px-1.5 py-0.5">
              ESC
            </kbd>
          </div>

          {/* Results */}
          <CommandList className="max-h-80 py-2 px-2">
            <CommandEmpty className="py-8 text-center">
              <span className="material-symbols-outlined text-[32px] text-[#3a4a46] block mb-2">
                search_off
              </span>
              <p className="text-[11px] uppercase tracking-widest text-[#b9cac4]/30">
                No modules found
              </p>
            </CommandEmpty>

            {groups.map((group, gi) => (
              <div key={group}>
                {gi > 0 && (
                  <CommandSeparator className="my-2 bg-[#3a4a46]/30" />
                )}
                <CommandGroup
                  heading={group}
                  className="
                    **:[[cmdk-group-heading]]:text-[9px]
                    **:[[cmdk-group-heading]]:uppercase
                    **:[[cmdk-group-heading]]:tracking-[0.22em]
                    **:[[cmdk-group-heading]]:text-[#b9cac4]/25
                    **:[[cmdk-group-heading]]:px-3
                    **:[[cmdk-group-heading]]:py-1.5
                    **:[[cmdk-group-heading]]:font-normal
                  "
                >
                  {NAV_ITEMS.filter((i) => i.group === group).map((item) => (
                    <NavCommandItem
                      key={item.id}
                      item={item}
                      isActive={isActive(item.href)}
                      onSelect={() => navigate(item.href)}
                    />
                  ))}
                </CommandGroup>
              </div>
            ))}
          </CommandList>

          {/* Footer */}
          <div className="border-t border-[#3a4a46]/30 px-4 py-2.5 flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <kbd className="text-[9px] font-mono text-[#b9cac4]/25 border border-[#3a4a46]/50 rounded-sm px-1 py-0.5">↑↓</kbd>
              <span className="text-[9px] uppercase tracking-widest text-[#b9cac4]/20">navigate</span>
            </div>
            <div className="flex items-center gap-1.5">
              <kbd className="text-[9px] font-mono text-[#b9cac4]/25 border border-[#3a4a46]/50 rounded-sm px-1 py-0.5">↵</kbd>
              <span className="text-[9px] uppercase tracking-widest text-[#b9cac4]/20">open</span>
            </div>
            <div className="ml-auto flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-[#00F5D4] animate-pulse" />
              <span className="text-[9px] uppercase tracking-widest text-[#00F5D4]/40">Orbis Active</span>
            </div>
          </div>
        </div>
      </CommandDialog>
    </>
  );
}

// Re-export a thin "Command" wrapper to avoid import collision in CommandDialog children
function Command({
  className,
  ...props
}: React.ComponentProps<"div"> & { shouldFilter?: boolean }) {
  return null; // CommandDialog renders its own Command internally — this is a no-op placeholder
}
