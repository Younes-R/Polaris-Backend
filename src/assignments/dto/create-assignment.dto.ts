import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsDateString,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsString,
  ValidateNested,
} from 'class-validator';

export class CreateAssignmentDto {
  @IsNotEmpty()
  @IsString()
  purpose!: string;

  @IsNotEmpty()
  @IsString()
  location!: string;

  @IsISO8601()
  neededByDate!: string;

  @IsISO8601()
  returnDate!: string;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => Item)
  items!: Item[];
}

class Item {
  @IsNotEmpty()
  @IsNumber()
  resourceModelId!: number;

  @IsNotEmpty()
  @IsNumber()
  requestedQuantity!: number;
}
