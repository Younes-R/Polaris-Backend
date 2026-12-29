import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { SerialiazedStockState } from '../../generated/prisma/client';

export class ReturnAssignmentUnitDto {
  /** Required for BULK units; ignored/omitted for SERIALIZED units (always 1) */
  @IsOptional()
  @IsInt()
  @Min(1)
  quantityToReturn?: number;

  /** Optional post-return condition for SERIALIZED units (defaults to IN_SERVICE) */
  @IsOptional()
  @IsEnum(SerialiazedStockState)
  state?: SerialiazedStockState;
}
