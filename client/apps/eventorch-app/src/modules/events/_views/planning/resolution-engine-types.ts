export type ResolutionQueueStatus = 'ALL' | 'OPEN' | 'RESOLVED';

interface OpenItemBase {
  readonly id: string;
  readonly label: string;
  readonly reason?: string | null;
  readonly severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  readonly status?: string;
  readonly source?: string;
  readonly readinessWeight?: number;
  readonly answerJson?: string | null;
  readonly resolvedAt?: string | null;
}

export type OpenItem =
  | (OpenItemBase & {
      readonly kind: 'missing-field';
      readonly fieldPath: string;
    })
  | (OpenItemBase & {
      readonly kind: 'issue';
      readonly answerSchemaJson?: string | null;
    })
  | (OpenItemBase & {
      readonly kind: 'empty-workstream';
      readonly workstreamId: string;
    });

export type ResolvableOpenItem = Exclude<
  OpenItem,
  { readonly kind: 'empty-workstream' }
>;

export interface ResolutionEngineProps {
  readonly items: readonly OpenItem[];
  readonly saving: boolean;
  readonly clientContactsJson?: string | null;
  readonly onResolveField: (input: {
    fieldPath: string;
    resolvedValue: string;
  }) => void | Promise<unknown>;
  readonly onResolveIssue: (input: {
    issueId: string;
    answer: Record<string, unknown>;
  }) => void | Promise<unknown>;
  readonly onAddService: (input: { workstreamId: string }) => void;
  readonly onEscalateIssue?: (input: {
    issueId: string;
    kind: 'issue' | 'missing-field';
    clientEmail: string;
    clientName: string;
    answerSchemaJson?: string | null;
  }) => void | Promise<unknown>;
}

export function isResolvedItem(item: OpenItem): boolean {
  return !['OPEN', 'REOPENED', 'ESCALATED'].includes(item.status ?? 'OPEN');
}
