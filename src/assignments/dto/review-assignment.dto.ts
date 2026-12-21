import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export enum ReviewItemDecision {
  APPROVED = 'APPROVED',
  REFUSED = 'REFUSED',
}

export class BulkDeductionDto {
  @IsInt()
  @Min(1)
  bulkStockId!: number;

  @IsInt()
  @Min(1)
  quantity!: number;
}

export class ReviewAssignmentItemDto {
  @IsInt()
  @Min(1)
  assignmentRequestItemId!: number;

  @IsEnum(ReviewItemDecision)
  decision!: ReviewItemDecision;

  /** Serialized unit IDs to verify when approving a SERIALIZED item */
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @IsInt({ each: true })
  serialiazedStockIds?: number[];

  /** Optional explicit kit/box deductions; if omitted, deducts FIFO across BulkStock rows */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BulkDeductionDto)
  bulkDeductions?: BulkDeductionDto[];

  @IsOptional()
  @IsInt()
  @Min(1)
  approvedQuantity?: number;

  @IsOptional()
  @IsString()
  refusalReason?: string;
}

export class ReviewAssignmentRequestDto {
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => ReviewAssignmentItemDto)
  decisions!: ReviewAssignmentItemDto[];
}
