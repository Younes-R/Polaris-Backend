import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export enum AcquisitionTrackingType {
  SERIALIZED = 'SERIALIZED',
  BULK = 'BULK',
}

export class NewResourceModelDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  description!: string;

  @IsEnum(AcquisitionTrackingType)
  trackingType!: AcquisitionTrackingType;

  @IsInt()
  @Min(0)
  lowQuantityThreshold!: number;
}

export class SerializedAcquisitionItemDto {
  @IsString()
  @IsNotEmpty()
  serialNumber!: string;

  @IsOptional()
  @IsString()
  location?: string;
}

export class BulkAcquisitionKitDto {
  @IsString()
  @IsNotEmpty()
  serialNumber!: string;

  @IsInt()
  @Min(1)
  numberOfPieces!: number;

  @IsOptional()
  @IsString()
  location?: string;
}

export class CreateAcquisitionDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  resourceModelId?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => NewResourceModelDto)
  newModel?: NewResourceModelDto;

  @IsString()
  @IsNotEmpty()
  supplier!: string;

  @IsDateString()
  acquisitionDate!: string;

  @IsString()
  @IsNotEmpty()
  defaultLocation!: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SerializedAcquisitionItemDto)
  serializedItems?: SerializedAcquisitionItemDto[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => BulkAcquisitionKitDto)
  bulkKits?: BulkAcquisitionKitDto[];
}
