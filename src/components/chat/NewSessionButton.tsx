import React from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { clearChat } from "@/stores/chatStore";

export default function NewSessionButton() {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={() => {
              clearChat();
              localStorage.removeItem("orbis_session_id");
            }}
            className="relative flex items-center justify-center w-9 h-9 rounded-sm border border-outline-variant bg-surface-container-low/60 backdrop-blur-sm text-[#e5e2e1]/60 hover:text-primary-fixed hover:border-primary-fixed/40 hover:bg-primary-fixed/5 transition-all duration-200 cursor-pointer group"
            aria-label="Nueva sesión"
          >
            <span className="material-symbols-outlined text-[20px] transition-transform duration-300 group-hover:rotate-90">
              add
            </span>
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={8}>
          Nueva sesión
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
