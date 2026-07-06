import { type ComponentType, type LazyExoticComponent } from "react";

// Mirrors ServiceCategory on the backend — string-typed so the registry
// does not couple to any app-level enum definition.
export type ServiceCategory = string;

export interface ServiceBriefField {
  key: string;
  label: string;
  value: string | number | boolean | null;
}

// The structured output a tool produces when the planner finalises the service spec.
// This is the only thing that crosses the tool ↔ workspace shell boundary.
export interface ServiceBrief {
  serviceId: string;
  category: ServiceCategory;
  title: string;
  fields: ServiceBriefField[];
  generatedAt: string; // ISO timestamp
}

export interface WorkspaceToolProps {
  serviceId: string;
  planId: string;
  eventId: string;
  // 'planner'     — planner configuring an external service spec
  // 'team-member' — internal team member executing a virtual service
  mode: "planner" | "team-member";
  onBriefGenerated: (brief: ServiceBrief) => void;
  // Deterministic seed data extracted from the planning snapshot before the
  // tool mounts. Shape is tool-specific; each tool casts to its own type.
  initialData?: Record<string, unknown>;
}

export interface WorkspaceTool {
  id: string;
  // One or more service categories this tool handles.
  // First registered tool wins when multiple tools match the same category.
  serviceCategories: ServiceCategory[];
  component: LazyExoticComponent<ComponentType<WorkspaceToolProps>>;
}
