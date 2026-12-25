import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
  Headers,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ItemsService } from './items.service';
import {
  CreateSerializedItemDto,
  CreateBulkItemDto,
} from './dto/create-item.dto';
import {
  UpdateSerializedItemDto,
  UpdateBulkItemDto,
} from './dto/update-item.dto';
import { CreateResourceEventDto } from './dto/create-resource-event.dto';
import { AuthGuard } from 'src/auth/auth.guard';
import { RolesGuard } from 'src/auth/roles.guard';
import { Roles } from 'src/auth/roles.decorator';
import { ApiBearerAuth } from '@nestjs/swagger';

@UseGuards(AuthGuard, RolesGuard)
@ApiBearerAuth('bearer')
@Controller('items')
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @Roles('ADMIN')
  @Post('serialized')
  createSerialized(@Body() createSerializedItem: CreateSerializedItemDto) {
    return this.itemsService.createSerialized(createSerializedItem);
  }

  @Roles('ADMIN')
  @Post('bulk')
  createBulk(@Body() createBulkItem: CreateBulkItemDto) {
    return this.itemsService.createBulk(createBulkItem);
  }

  @Roles('ADMIN', 'LAB_MEMBER')
  @Get()
  findAll() {
    return this.itemsService.findAll();
  }

  @Roles('ADMIN', 'LAB_MEMBER')
  @Get('serialized/:id')
  findOneSerialized(@Param('id', ParseIntPipe) id: number) {
    return this.itemsService.findOneSerialized(id);
  }

  @Roles('ADMIN', 'LAB_MEMBER')
  @Get('bulk/:id')
  findOneBulk(@Param('id', ParseIntPipe) id: number) {
    return this.itemsService.findOneBulk(id);
  }

  @Roles('ADMIN')
  @Patch('serialized/:id')
  updateSerialized(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateSerializedItem: UpdateSerializedItemDto,
  ) {
    return this.itemsService.updateSerialized(id, updateSerializedItem);
  }

  @Roles('ADMIN')
  @Patch('bulk/:id')
  updateBulk(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateBulkItem: UpdateBulkItemDto,
  ) {
    return this.itemsService.updateBulk(id, updateBulkItem);
  }

  @Roles('ADMIN')
  @Delete('serialized/:id')
  removeSerialized(@Param('id', ParseIntPipe) id: number) {
    return this.itemsService.removeSerialized(id);
  }

  @Roles('ADMIN')
  @Delete('bulk/:id')
  removeBulk(@Param('id', ParseIntPipe) id: number) {
    return this.itemsService.removeBulk(id);
  }

  @Roles('ADMIN')
  @Get(':id/events')
  findEvents(@Param('id', ParseIntPipe) id: number) {
    return this.itemsService.findEvents(id);
  }

  @Roles('ADMIN')
  @Post(':id/events')
  @HttpCode(HttpStatus.CREATED)
  createEvent(
    @Param('id', ParseIntPipe) serializedStockId: number,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: CreateResourceEventDto,
    @Req() req,
  ) {
    const userId = req.user.userId;
    return this.itemsService.createEvent(
      serializedStockId,
      userId,
      dto,
      idempotencyKey?.trim() || undefined,
    );
  }
}
