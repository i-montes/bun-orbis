import type { ToolResult } from "../../types";
import { toolRegistry } from "../../registry";

export async function handleInspectTool(args: Record<string, unknown>): Promise<ToolResult> {
  const toolName = String(args.tool_name ?? '');

  if (!toolName.trim()) {
    return { ok: false, error: "El nombre de la herramienta es requerido." };
  }

  const schema = toolRegistry.exportToolSchema(toolName);
  
  if (schema === 'Herramienta no encontrada.') {
    return { ok: false, error: schema };
  }

  return { 
    ok: true, 
    output: `Esquema de parámetros de '${toolName}':\n${schema}\n\nAnaliza los parámetros y en el próximo paso vuelve a intentarlo llamándola.` 
  };
}
