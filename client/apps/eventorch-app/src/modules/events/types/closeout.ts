export interface CloseoutChecklistItemDto {
  readonly id: string;
  readonly label: string;
  readonly complete: boolean;
  readonly detail: string | null;
  readonly route: string | null;
}

export interface CloseoutChecklistDto {
  readonly items: readonly CloseoutChecklistItemDto[];
  readonly completedCount: number;
  readonly totalCount: number;
}
