import { IsNotEmpty, IsNumber, IsString } from 'class-validator';

export class CreateSerializedItemDto {
  @IsNotEmpty()
  @IsString()
  serialNumber!: string;

  @IsNotEmpty()
  @IsString()
  location!: string;

  @IsNotEmpty()
  @IsNumber()
  resourceModelId!: number;
}

export class CreateBulkItemDto {
  @IsNotEmpty()
  @IsString()
  serialNumber!: string;

  @IsNotEmpty()
  @IsString()
  location!: string;

  @IsNotEmpty()
  @IsNumber()
  quantity!: number;

  @IsNotEmpty()
  @IsNumber()
  resourceModelId!: number;
}
