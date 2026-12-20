import { PartialType } from '@nestjs/mapped-types';
import { CreateSerializedItemDto, CreateBulkItemDto } from './create-item.dto';

export class UpdateSerializedItemDto extends PartialType(
  CreateSerializedItemDto,
) {}
export class UpdateBulkItemDto extends PartialType(CreateBulkItemDto) {}
