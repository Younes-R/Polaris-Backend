import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  ResourceEventType,
  SerialiazedStockState,
} from '../../generated/prisma/client';

export class CreateResourceEventDto {
  @IsEnum(ResourceEventType)
  type!: ResourceEventType;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  /** Optional state sync after logging the event (e.g. BREAKDOWN -> OUT_OF_SERVICE) */
  @IsOptional()
  @IsEnum(SerialiazedStockState)
  nextState?: SerialiazedStockState;
}
