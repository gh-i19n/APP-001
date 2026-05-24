export interface PlanningBriefField {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly fieldType: "TEXT" | "LONG_TEXT" | "NUMBER" | "MONEY" | "DATE" | "LIST";
  readonly required: boolean;
  readonly sourceLabel: string;
  readonly sourceText: string;
}

export interface PlanningBriefSection {
  readonly key: string;
  readonly title: string;
  readonly description: string;
  readonly fields: readonly PlanningBriefField[];
}

export interface PlanningBriefForm {
  readonly phase: "PLANNING";
  readonly sections: readonly PlanningBriefSection[];
}
