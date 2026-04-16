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

// No-op: set_cwd es interceptado por AgentSession antes de llegar al registry
export async function handleSetCwd(_args: Record<string, unknown>): Promise<ToolResult> {
  return { ok: true, output: { note: 'set_cwd gestionado por la sesión.' } }
}

export async function handleEnterPlanMode(args: Record<string, unknown>): Promise<ToolResult> {
  const task      = String(args.task ?? '').trim()
  const steps     = Array.isArray(args.steps) ? (args.steps as unknown[]).map(s => String(s)) : []
  const reasoning = args.reasoning ? String(args.reasoning).trim() : null

  if (!task) {
    return { ok: false, error: 'Se requiere una descripción de la tarea (task).' }
  }
  if (steps.length === 0) {
    return { ok: false, error: 'Se requiere al menos un paso en el plan (steps).' }
  }

  const stepsText = steps.map((s, i) => `  ${i + 1}. ${s}`).join('\n')
  const reasoningText = reasoning ? `\nRazonamiento: ${reasoning}` : ''

  return {
    ok: true,
    output:
      `Plan definido para: "${task}"\n` +
      `Pasos a ejecutar:\n${stepsText}` +
      reasoningText +
      `\n\n[INSTRUCCIÓN INTERNA]: Plan confirmado. Ejecuta cada paso en orden, ` +
      `usando las herramientas necesarias. No saltes pasos ni los ejecutes en paralelo a menos que sean independientes entre sí.`,
  }
}
