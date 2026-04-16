import { toolRegistry } from "./registry";
import { MemoryModule, memor } from "./modules/memory";
import { SystemModule } from "./modules/system";
import { WebModule } from "./modules/web";
import { FilesModule } from "./modules/files";
import { SearchModule } from "./modules/search";
import { LspModule } from "./modules/lsp";
import { BashModule } from "./modules/bash";
import { AskModule } from "./modules/ask";

// Registrar módulos
toolRegistry.registerModule(MemoryModule);
toolRegistry.registerModule(SystemModule);
toolRegistry.registerModule(WebModule);
toolRegistry.registerModule(FilesModule);
toolRegistry.registerModule(SearchModule);
toolRegistry.registerModule(LspModule);
toolRegistry.registerModule(BashModule);
toolRegistry.registerModule(AskModule);

// Exportar configuración global consolidada
export const ORBIS_TOOLS = toolRegistry.definitions;
export { toolRegistry, memor };
export * from "./types";
