export interface EventDocumentDto {
  readonly id: string;
  readonly documentType: string;
  readonly serviceEngagementId: string | null;
  readonly filename: string;
  readonly contentType: string;
  readonly sizeBytes: number;
  readonly uploadedAt: string;
}

export interface EventDocumentDetail extends EventDocumentDto {
  readonly extractedText: string | null;
}
