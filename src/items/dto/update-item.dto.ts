import { PartialType } from '@nestjs/swagger';
import { CreateSerializedItemDto, CreateBulkItemDto } from './create-item.dto';

export class UpdateSerializedItemDto extends PartialType(
  CreateSerializedItemDto,
) {}
export class UpdateBulkItemDto extends PartialType(CreateBulkItemDto) {}
