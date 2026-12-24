import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AcquisitionsService } from './acquisitions.service';
import { CreateAcquisitionDto } from './dto/create-acquisition.dto';
import { AuthGuard } from 'src/auth/auth.guard';
import { RolesGuard } from 'src/auth/roles.guard';
import { Roles } from 'src/auth/roles.decorator';
import { ApiBearerAuth } from '@nestjs/swagger';

@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMIN')
@ApiBearerAuth('bearer')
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
