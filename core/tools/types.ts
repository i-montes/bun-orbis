import type { OllamaTool } from '../providers/ollama/provider'

export interface ToolResult {
  ok: boolean;
  output?: unknown;
  error?: string;
}

export type ToolHandler = (args: Record<string, unknown>) => Promise<ToolResult>;

export interface ToolModule {
  name: string;
  definitions: OllamaTool[];
  handlers: Record<string, ToolHandler>;
}
