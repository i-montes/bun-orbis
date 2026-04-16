import { toolRegistry } from "./registry";
import { MemoryModule, memor } from "./modules/memory";
import { SystemModule } from "./modules/system";
import { WebModule } from "./modules/web";

// Registrar módulos
toolRegistry.registerModule(MemoryModule);
toolRegistry.registerModule(SystemModule);
toolRegistry.registerModule(WebModule);

// Exportar configuración global consolidada
export const ORBIS_TOOLS = toolRegistry.definitions;
export { toolRegistry, memor };
export * from "./types";
