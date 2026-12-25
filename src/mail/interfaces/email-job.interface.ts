export type EmailTemplate =
  | 'ASSIGNMENT_CREATED'
  | 'ASSIGNMENT_APPROVED'
  | 'ASSIGNMENT_REJECTED'
  | 'ASSIGNMENT_PARTIALLY_APPROVED'
  | 'RESOURCE_RETURNED'
  | 'RESOURCE_BREAKDOWN';

export interface EmailJobPayload {
  dedupeKey: string;
  to: string;
  template: EmailTemplate;
  context: Record<string, string | number>;
}
