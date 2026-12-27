import { IsEnum } from 'class-validator';

export enum SupervisorReviewDecision {
  APPROVE = 'APPROVE',
  REFUSE = 'REFUSE',
}

export class SupervisorReviewAssignmentDto {
  @IsEnum(SupervisorReviewDecision)
  decision!: SupervisorReviewDecision;
}
