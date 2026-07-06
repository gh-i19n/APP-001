import { type ServiceCategory, type WorkspaceTool } from "./types";

class ToolRegistry {
  private tools = new Map<string, WorkspaceTool>();

  register(tool: WorkspaceTool): void {
    this.tools.set(tool.id, tool);
  }

  // Returns the first registered tool whose serviceCategories includes the given category.
  resolveFor(category: ServiceCategory): WorkspaceTool | null {
    for (const tool of this.tools.values()) {
      if (tool.serviceCategories.includes(category)) {
        return tool;
      }
    }
    return null;
  }

  // Returns all registered tools — useful for diagnostics and admin views.
  all(): WorkspaceTool[] {
    return Array.from(this.tools.values());
  }
}

// Singleton — shared across the app at runtime.
export const toolRegistry = new ToolRegistry();
