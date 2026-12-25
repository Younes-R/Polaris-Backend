import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export enum ResourceTrackingType {
  SERIALIZED = 'SERIALIZED',
  BULK = 'BULK',
}

export class InitialSerializedItemDto {
  @IsString()
  @IsNotEmpty()
  serialNumber!: string;

  @IsOptional()
  @IsString()
  location?: string;
}

export class InitialBulkKitDto {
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

export class CreateResourceWithStockDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  description!: string;

  @IsEnum(ResourceTrackingType)
  trackingType!: ResourceTrackingType;

  @IsInt()
  @Min(0)
  lowQuantityThreshold!: number;

  @IsOptional()
  @IsString()
  defaultLocation?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => InitialSerializedItemDto)
  serializedItems?: InitialSerializedItemDto[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => InitialBulkKitDto)
  bulkKits?: InitialBulkKitDto[];
}
