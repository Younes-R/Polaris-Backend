import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { AcquisitionsService } from './acquisitions.service';
import { CreateAcquisitionDto } from './dto/create-acquisition.dto';

@Controller('acquisitions')
export class AcquisitionsController {
  constructor(private readonly acquisitionsService: AcquisitionsService) {}

  @Post()
  create(@Body() dto: CreateAcquisitionDto) {
    return this.acquisitionsService.create(dto);
  }

  @Get()
  findAll() {
    return this.acquisitionsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.acquisitionsService.findOne(id);
  }
}
