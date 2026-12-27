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
  recipientEmail?: string;
  template: EmailTemplate;
  stage?: 'SUPERVISOR_REVIEW' | 'ADMIN_REVIEW';
  context: Record<string, string | number>;
}
