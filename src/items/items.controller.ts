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

@Controller('items')
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @Post('serialized')
  createSerialized(@Body() createSerializedItem: CreateSerializedItemDto) {
    return this.itemsService.createSerialized(createSerializedItem);
  }

  @Post('bulk')
  createBulk(@Body() createBulkItem: CreateBulkItemDto) {
    return this.itemsService.createBulk(createBulkItem);
  }

  @Get()
  findAll() {
    return this.itemsService.findAll();
  }

  @Get('serialized/:id')
  findOneSerialized(@Param('id', ParseIntPipe) id: number) {
    return this.itemsService.findOneSerialized(id);
  }

  @Get('bulk/:id')
  findOneBulk(@Param('id', ParseIntPipe) id: number) {
    return this.itemsService.findOneBulk(id);
  }

  @Patch('serialized/:id')
  updateSerialized(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateSerializedItem: UpdateSerializedItemDto,
  ) {
    return this.itemsService.updateSerialized(id, updateSerializedItem);
  }

  @Patch('bulk/:id')
  updateBulk(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateBulkItem: UpdateBulkItemDto,
  ) {
    return this.itemsService.updateBulk(id, updateBulkItem);
  }

  @Delete('serialized/:id')
  removeSerialized(@Param('id', ParseIntPipe) id: number) {
    return this.itemsService.removeSerialized(id);
  }

  @Delete('bulk/:id')
  removeBulk(@Param('id', ParseIntPipe) id: number) {
    return this.itemsService.removeBulk(id);
  }

  @Get(':id/events')
  findEvents(@Param('id', ParseIntPipe) id: number) {
    return this.itemsService.findEvents(id);
  }

  @Post(':id/events')
  @HttpCode(HttpStatus.CREATED)
  createEvent(
    @Param('id', ParseIntPipe) serializedStockId: number,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: CreateResourceEventDto,
    // @CurrentUser() user: AuthUser,
  ) {
    const userId = 1; // replace with authenticated user ID
    return this.itemsService.createEvent(
      serializedStockId,
      userId,
      dto,
      idempotencyKey?.trim() || undefined,
    );
  }
}

// [
//   {
//     "resourceModelId": 1,
//     "name": "Arduino Uno R3",
//     "description": "Microcontroller board for embedded systems projects.",
//     "trackingType": "SERIALIZED",
//     "lowQuantityThreshold": 4,
//     "createdAt": "2026-12-20T14:15:00.718Z"
//   },
//   {
//     "resourceModelId": 2,
//     "name": "Raspberry Pi 4",
//     "description": "Single-board computer for robotics and computing projects.",
//     "trackingType": "SERIALIZED",
//     "lowQuantityThreshold": 6,
//     "createdAt": "2026-12-20T14:16:28.277Z"
//   },
//   {
//     "resourceModelId": 4,
//     "name": "Jumper Wire Set",
//     "description": "Male-to-male jumper wires for breadboard experiments.",
//     "trackingType": "BULK",
//     "lowQuantityThreshold": 10,
//     "createdAt": "2026-12-20T14:18:42.667Z"
//   },
//   {
//     "resourceModelId": 5,
//     "name": "Solderless Breadboard",
//     "description": "Reusable 830-point breadboard for circuit assembly.",
//     "trackingType": "SERIALIZED",
//     "lowQuantityThreshold": 20,
//     "createdAt": "2026-12-20T14:19:26.286Z"
//   },
//   {
//     "resourceModelId": 6,
//     "name": "Digital Multimeter",
//     "description": "Portable meter for voltage, current, and resistance measurements.",
//     "trackingType": "SERIALIZED",
//     "lowQuantityThreshold": 8,
//     "createdAt": "2026-12-20T14:19:54.224Z"
//   },
//   {
//     "resourceModelId": 7,
//     "name": "1500-piece Resistor Kit",
//     "description": "Assorted resistor values for circuit prototyping.",
//     "trackingType": "BULK",
//     "lowQuantityThreshold": 24,
//     "createdAt": "2026-12-20T14:29:58.853Z"
//   }
// ]
