import { useEffect, useRef } from "react";
import { useStore } from "@nanostores/react";
import {
  chatMessages,
  streamingChunks,
  streamingThinking,
  streamingToolCalls,
  streamingMemory,
  streamingRouting,
} from "@/stores/chatStore";
import MessageBubble from "./message";

export default function MessageList() {
  const messages     = useStore(chatMessages);
  const chunks       = useStore(streamingChunks);
  const thinkChunks  = useStore(streamingThinking);
  const toolCallsMap = useStore(streamingToolCalls);
  const memoryMap    = useStore(streamingMemory);
  const routingMap   = useStore(streamingRouting);
  const bottomRef    = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, chunks, toolCallsMap]);

  return (
    <div className="w-full max-w-3xl flex flex-col space-y-16 py-32 z-10 min-h-screen">
      <div className="flex-1" />
      {/* Empty state */}
      <div
        className={`fixed top-[40vh] left-1/2 -translate-x-1/2 flex flex-col items-center justify-center space-y-4 transition-all duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] pointer-events-none z-0
          ${messages.length === 0
            ? "opacity-50 blur-none scale-100"
            : "opacity-0 blur-xs scale-[0.95] -translate-y-[120px]"
          }`}
      >
        <span className="material-symbols-outlined text-4xl text-[#00F5D4]">
          lens_blur
        </span>
        <p className="text-on-surface-variant text-sm tracking-widest uppercase text-center">
          Orbis Ready
        </p>
      </div>

      {messages.map((msg) => {
        const isStreaming = msg.status === "streaming";

        const content = isStreaming
          ? msg.content + (chunks[msg.id] ?? "")
          : msg.content;

        const thinking = isStreaming
          ? thinkChunks[msg.id]
          : msg.thinking;

        const toolCalls = isStreaming
          ? toolCallsMap[msg.id]
          : msg.toolCalls;

        const memoryCount = isStreaming
          ? memoryMap[msg.id]
          : msg.memoryCount;

        const routingTools = isStreaming
          ? routingMap[msg.id]
          : msg.routingTools;

        const role = msg.role === "user" ? "user" : "assistant";

        return (
          <MessageBubble
            key={msg.id}
            role={role}
            content={content}
            thinking={thinking}
            toolCalls={toolCalls}
            memoryCount={memoryCount}
            routingTools={routingTools}
            durationMs={msg.durationMs}
            model={msg.model}
            isStreaming={isStreaming}
            evalTokens={msg.evalTokens}
            promptTokens={msg.promptTokens}
          />
        );
      })}
      <div ref={bottomRef} className="h-4" />
    </div>
  );
}
