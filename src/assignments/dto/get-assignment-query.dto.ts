import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { ResourceAssignmentRequestStatus } from '../../generated/prisma/client';

export class GetAssignmentRequestsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId?: number;

  @IsOptional()
  @IsEnum(ResourceAssignmentRequestStatus, {
    message: `status must be one of: ${Object.values(ResourceAssignmentRequestStatus).join(', ')}`,
  })
  status?: ResourceAssignmentRequestStatus;
}
