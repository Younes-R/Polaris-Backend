import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseIntPipe,
} from '@nestjs/common';
import { ResourcesService } from './resources.service';
import { CreateResourceDto } from './dto/create-resource.dto';
import { UpdateResourceDto } from './dto/update-resource.dto';
import { CreateResourceWithStockDto } from './dto/create-resource-with-stock.dto';
import { UseGuards } from '@nestjs/common';
import { AuthGuard } from 'src/auth/auth.guard';
import { RolesGuard } from 'src/auth/roles.guard';
import { Roles } from 'src/auth/roles.decorator';
import { ApiBearerAuth } from '@nestjs/swagger';

@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMIN')
@ApiBearerAuth('bearer')
@Controller('resources')
export class ResourcesController {
  constructor(private readonly resourcesService: ResourcesService) {}

  @Post()
  create(@Body() createResourceDto: CreateResourceDto) {
    return this.resourcesService.create(createResourceDto);
  }

  @Roles('ADMIN', 'LAB_MEMBER', 'INTERN')
  @Get()
  findAll() {
    return this.resourcesService.findAll();
  }

  @Roles('ADMIN', 'LAB_MEMBER', 'INTERN')
  @Get('with-stock')
  findAllWithStock() {
    return this.resourcesService.findAllWithStock();
  }

  @Post('with-stock')
  createWithStock(@Body() dto: CreateResourceWithStockDto) {
    return this.resourcesService.createWithStock(dto);
  }

  @Roles('ADMIN', 'LAB_MEMBER', 'INTERN')
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.resourcesService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateResourceDto: UpdateResourceDto,
  ) {
    return this.resourcesService.update(id, updateResourceDto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.resourcesService.remove(id);
  }
}
