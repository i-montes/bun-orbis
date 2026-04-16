import type { ToolModule } from "../../types";
import { MEMORY_DEFINITIONS } from "./definitions";
import { handleMemoryManager, memor } from "./handlers";

export const MemoryModule: ToolModule = {
  name: "memory",
  definitions: MEMORY_DEFINITIONS,
  handlers: {
    memory_manager: handleMemoryManager,
  },
};

export { memor };
