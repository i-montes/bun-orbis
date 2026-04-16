import type { ToolModule } from "../../types";
import { SYSTEM_DEFINITIONS } from "./definitions";
import { handleInspectTool } from "./handlers";

export const SystemModule: ToolModule = {
  name: "system",
  definitions: SYSTEM_DEFINITIONS,
  handlers: {
    inspect_tool: handleInspectTool,
  },
};
