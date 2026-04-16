import type { ToolModule } from "../../types";
import { SYSTEM_DEFINITIONS } from "./definitions";
import { handleInspectTool, handleSetCwd, handleEnterPlanMode } from "./handlers";

export const SystemModule: ToolModule = {
  name: "system",
  definitions: SYSTEM_DEFINITIONS,
  handlers: {
    inspect_tool:    handleInspectTool,
    set_cwd:         handleSetCwd,
    enter_plan_mode: handleEnterPlanMode,
  },
};
