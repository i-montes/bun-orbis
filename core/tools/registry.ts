import { createLogger } from "@orbis/shared";
import type { OllamaTool } from "../providers/ollama/provider";
import type { ToolHandler, ToolModule, ToolResult } from "./types";

const logger = createLogger("tools:registry");

export interface ToolStub {
  name: string;
  description: string;
}

class ToolRegistry {
  private handlers = new Map<string, ToolHandler>();
  public definitions: OllamaTool[] = [];
  
  // Caché de descripciones rápidas para el enrutador
  private stubs: ToolStub[] = [];

  registerModule(module: ToolModule): void {
    logger.debug(`Registrando módulo de herramientas: ${module.name}`);
    for (const def of module.definitions) {
      this.definitions.push(def);
      this.stubs.push({
        name: def.function.name,
        description: def.function.description.split('.')[0] + '.', // Solo la primera oración
      });
    }
    for (const [name, handler] of Object.entries(module.handlers)) {
      if (this.handlers.has(name)) {
        logger.warn(`Sobrescribiendo herramienta existente: "${name}"`);
      }
      this.handlers.set(name, handler);
    }
  }

  async execute(
    name: string,
    args: Record<string, unknown>,
  ): Promise<ToolResult> {
    const handler = this.handlers.get(name);
    if (!handler) {
      logger.warn(`Tool desconocida: "${name}"`);
      return { ok: false, error: `Herramienta "${name}" no registrada.` };
    }
    try {
      return await handler(args);
    } catch (err: any) {
      logger.error(`Error en tool "${name}": ${err.message}`);
      return { ok: false, error: err.message };
    }
  }

  has(name: string): boolean {
    return this.handlers.has(name);
  }

  // Obtiene la metadata ultraligera para el LLM enrutador
  getStubDescriptions(): ToolStub[] {
    return this.stubs;
  }

  // Retorna solo las definiciones solicitadas por sus nombres
  getToolsByNames(names: string[]): OllamaTool[] {
    return this.definitions.filter(def => names.includes(def.function.name));
  }

  // Sirve para el Lazy Loading ('inspect_tool')
  exportToolSchema(name: string): string {
    const def = this.definitions.find(d => d.function.name === name);
    return def ? JSON.stringify(def.function.parameters, null, 2) : `Herramienta no encontrada.`;
  }
}

export const toolRegistry = new ToolRegistry();
