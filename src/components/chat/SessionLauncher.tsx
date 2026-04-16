import React, { useEffect } from "react";
import { useStore } from "@nanostores/react";
import {
  isSessionsSearchOpen,
  sessions,
  sessionsLoading,
  loadSessions,
  deleteSession,
  loadSessionMessages,
  toggleSessionsSearch
} from "@/stores/chatStore";
import type { ChatSessionPreview } from "@/stores/chatStore";
import { CommandDialog } from "@/components/ui/command";
import { Command as CommandPrimitive } from "cmdk";
import { History, MessageSquare, Clock, Search } from "lucide-react";

export default function SessionLauncher() {
  const open = useStore(isSessionsSearchOpen);
  const sessionList = useStore(sessions);
  const loading = useStore(sessionsLoading);

  // Atajo de teclado global Cmd+K
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        toggleSessionsSearch();
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  // Cargar sesiones al abrir el panel
  useEffect(() => {
    if (open) loadSessions();
  }, [open]);

  return (
    <>
      {/* Botón Integrado en el Navbar */}
      <button
        onClick={() => toggleSessionsSearch()}
        className="relative flex items-center justify-center w-9 h-9 rounded-sm border border-outline-variant bg-surface-container-low/60 backdrop-blur-sm text-[#e5e2e1]/60 hover:text-primary-fixed hover:border-primary-fixed/40 hover:bg-primary-fixed/5 transition-all duration-200 cursor-pointer group"
        title="Buscar Sesiones (Cmd+K)"
        aria-label="Abrir historial de sesiones"
      >
        <span className="material-symbols-outlined text-[20px] transition-transform duration-500 group-hover:-rotate-90 group-hover:scale-110">
          history
        </span>
      </button>

      {/* Overlay de Búsqueda Wabi-Sabi */}
      <CommandDialog 
        open={open} 
        onOpenChange={(val) => isSessionsSearchOpen.set(val)}
        className="p-0 border border-outline-variant/30 bg-surface-container/95 backdrop-blur-3xl shadow-[0_32px_128px_rgba(0,0,0,0.8)] sm:max-w-2xl mx-auto rounded-xl overflow-hidden"
      >
        <div className="flex items-center px-5 py-4 border-b border-outline-variant/10">
          <Search className="w-5 h-5 text-on-surface-variant/40 mr-4" />
          <CommandPrimitive.Input 
            placeholder="Buscar sesiones, agentes o memorias..."
            className="flex-1 bg-transparent border-none outline-none ring-0 text-on-surface placeholder:text-on-surface-variant/30 text-[15px] font-light tracking-wide focus:ring-0"
          />
          <kbd className="hidden sm:inline-flex px-2 py-0.5 rounded border border-outline-variant/30 text-[10px] font-mono text-on-surface-variant/40 tracking-widest uppercase">
            ESC
          </kbd>
        </div>
        
        <CommandPrimitive.List className="max-h-[60vh] overflow-y-auto px-3 py-4 scrollbar-none outline-none">
          <CommandPrimitive.Empty className="py-16 text-center text-sm text-on-surface-variant/30 tracking-wide font-light">
            {loading ? "Cargando sesiones..." : "No se encontraron sesiones previas."}
          </CommandPrimitive.Empty>

          <CommandPrimitive.Group heading={<div className="px-3 pb-3 text-[10px] tracking-[0.2em] uppercase text-on-surface-variant/30 font-semibold mb-1">Sesiones Recientes</div>}>
            {sessionList.map((session: ChatSessionPreview) => (
              <CommandPrimitive.Item
                key={session.id}
                className="flex items-start justify-between gap-4 p-4 my-1.5 rounded-lg cursor-pointer outline-none border border-transparent
                           data-[selected=true]:bg-primary-fixed/5
                           data-[selected=true]:border-primary-fixed/20
                           transition-all duration-200 group"
                onSelect={() => {
                  loadSessionMessages(session.id);
                  isSessionsSearchOpen.set(false);
                }}
              >
                {/* Info Text */}
                <div className="flex flex-col flex-1 min-w-0">
                  <span className="text-[14.5px] font-medium text-on-surface/90 truncate tracking-tight transition-colors group-data-[selected=true]:text-primary-fixed">
                    {session.name ?? "Nueva conversación"}
                  </span>
                  <div className="flex items-center gap-4 mt-2 text-[10px] uppercase tracking-wider text-on-surface-variant/30">
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3 h-3" />
                      {new Date(session.lastActiveAt ?? session.createdAt).toLocaleDateString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MessageSquare className="w-3 h-3" />
                      {session.messageCount} msg
                    </span>
                  </div>
                </div>

                {/* Status dot or icon indicator */}
                <div className="shrink-0 flex items-center justify-center w-8 h-8 rounded-full bg-surface-container-highest/20 group-data-[selected=true]:bg-primary-fixed/10 text-on-surface-variant/50 group-data-[selected=true]:text-primary-fixed transition-colors">
                  <span className="material-symbols-outlined text-[16px] group-hover:translate-x-0.5 transition-transform">arrow_forward</span>
                </div>
              </CommandPrimitive.Item>
            ))}
          </CommandPrimitive.Group>
        </CommandPrimitive.List>
      </CommandDialog>
    </>
  );
}
