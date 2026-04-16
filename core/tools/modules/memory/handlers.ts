import { Memor } from "@orbis/memor";
import { createLogger, type MemorySource } from "@orbis/shared";
import type { ToolResult } from "../../types";

const logger = createLogger("tools:memory");

export const memor = new Memor()

export async function handleMemoryManager(args: Record<string, unknown>): Promise<ToolResult> {
  const action = String(args.action ?? '').toUpperCase();
  const payload = args.payload as Record<string, unknown> | undefined;

  if (!payload) {
    return { ok: false, error: "El objeto 'payload' es requerido." };
  }

  try {
    switch (action) {
      case 'SAVE':
        return await handleSave(payload);
      case 'SEARCH':
        return await handleSearch(payload);
      case 'UPDATE':
        return await handleUpdate(payload);
      case 'DELETE':
        return await handleDelete(payload);
      default:
        return { ok: false, error: `Acción desconocida: ${action}` };
    }
  } catch (err: any) {
    logger.error(`Error en memory_manager (${action}): ${err.message}`);
    return { ok: false, error: err.message };
  }
}

async function handleSave(payload: Record<string, unknown>): Promise<ToolResult> {
  const content = String(payload.content ?? '');
  const memoryType = String(payload.memoryType ?? 'FACT') as 'FACT' | 'EXPERIENCE' | 'DECISION' | 'TASK' | 'WORLD';
  const summary = payload.summary ? String(payload.summary) : undefined;

  if (!content.trim()) return { ok: false, error: 'content vacío' };

  const memory = await memor.addMemory({
    content, summary, source: 'AGENT', memoryType
  });
  logger.info(`Memoria guardada: ${memory.id}`);
  return { ok: true, output: { id: memory.id, memoryType } };
}

async function handleSearch(payload: Record<string, unknown>): Promise<ToolResult> {
  const query = String(payload.query ?? '');
  const topK = typeof payload.topK === 'number' ? payload.topK : 5;

  if (!query.trim()) return { ok: false, error: 'query vacío' };

  const results = await memor.search(query, { topK, expandGraph: true });
  const memories = results.map((r: any) => ({
    id: r.memory.id, content: r.memory.content, summary: r.memory.summary, memoryType: r.memory.memoryType
  }));
  return { ok: true, output: { memories } };
}

async function handleUpdate(payload: Record<string, unknown>): Promise<ToolResult> {
  const id = String(payload.id ?? '');
  const content = String(payload.content ?? '');

  if (!id.trim() || !content.trim()) return { ok: false, error: 'id o content vacío' };

  const updated = await memor.updateMemory(id, { content });
  if (!updated) return { ok: false, error: `Recuerdo no encontrado: ${id}` };
  return { ok: true, output: { id } };
}

async function handleDelete(payload: Record<string, unknown>): Promise<ToolResult> {
  const id = String(payload.id ?? '');
  if (!id.trim()) return { ok: false, error: 'id vacío' };

  const deleted = memor.deleteMemory(id);
  if (!deleted) return { ok: false, error: `Recuerdo no encontrado: ${id}` };
  return { ok: true, output: { id } };
}
