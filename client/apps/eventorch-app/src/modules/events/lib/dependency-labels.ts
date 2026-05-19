import type { DependencyType } from '../types/orchestration';

export type PlannerRelationship =
  | "must-be-ready-before"
  | "starts-at-same-time"
  | "finishes-at-same-time"
  | "starts-after-other-finishes";

export function dependencyTypeLabel(type: DependencyType): string {
  switch (type) {
    case "FS":
      return "Must be ready before";
    case "SS":
      return "Starts at the same time as";
    case "FF":
      return "Finishes at the same time as";
    case "SF":
      return "Starts after the other finishes";
  }
}

export function dependencyTypePhrase(
  type: DependencyType,
  upstreamName: string,
  downstreamName: string,
): string {
  switch (type) {
    case "FS":
      return `${upstreamName} must be ready before ${downstreamName}`;
    case "SS":
      return `${upstreamName} starts at the same time as ${downstreamName}`;
    case "FF":
      return `${upstreamName} finishes at the same time as ${downstreamName}`;
    case "SF":
      return `${upstreamName} starts after the other finishes`;
  }
}

export function blockingLabel(isBlocking: boolean): string {
  return isBlocking ? "Blocks progress" : "Informational connection";
}

export function blockingDescription(isBlocking: boolean): string {
  return isBlocking
    ? "Required before downstream service can proceed"
    : "Informational connection \u2014 does not block progress";
}

export function criticalLabel(isCritical: boolean): string {
  return isCritical ? "High priority connection" : "Standard connection";
}

export function lagLabel(lagDays: number): string {
  if (lagDays <= 0) return "";
  return `Waiting time: ${lagDays} day${lagDays !== 1 ? "s" : ""}`;
}

export function graphEdgeLabel(
  type: DependencyType,
  isBlocking: boolean,
  lagDays: number,
  isCritical: boolean,
): string {
  const parts: string[] = [dependencyTypeLabel(type)];
  if (isCritical) parts.push("High priority");
  if (isBlocking) parts.push("Blocks progress");
  if (lagDays > 0) parts.push(`${lagDays} day${lagDays !== 1 ? "s" : ""} waiting`);
  return parts.join(" · ");
}

export function plannerRelationshipToDependencyType(
  relationship: PlannerRelationship,
): DependencyType {
  switch (relationship) {
    case "must-be-ready-before":
      return "FS";
    case "starts-at-same-time":
      return "SS";
    case "finishes-at-same-time":
      return "FF";
    case "starts-after-other-finishes":
      return "SF";
  }
}

export const relationshipOptions: ReadonlyArray<{
  readonly value: PlannerRelationship;
  readonly label: string;
  readonly description: string;
}> = [
  {
    value: "must-be-ready-before",
    label: "Must be ready before",
    description:
      "The upstream service must be ready before the downstream service can start",
  },
  {
    value: "starts-at-same-time",
    label: "Starts at the same time",
    description: "Both services start at the same time",
  },
  {
    value: "finishes-at-same-time",
    label: "Finishes at the same time",
    description: "The upstream finishes at the same time as the downstream",
  },
  {
    value: "starts-after-other-finishes",
    label: "Starts after other finishes",
    description:
      "The upstream finishes, then the downstream starts immediately after",
  },
];
