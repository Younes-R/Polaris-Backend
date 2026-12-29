import { ResourceModelTrackingType } from '../../generated/prisma/enums';
import { IsNotEmpty, IsString, IsEnum, IsNumber } from 'class-validator';

export class CreateResourceDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  description!: string;

  @IsNotEmpty()
  @IsEnum(ResourceModelTrackingType)
  trackingType!: ResourceModelTrackingType;

  @IsNumber()
  @IsNotEmpty()
  lowQuantityThreshold!: number;
}
