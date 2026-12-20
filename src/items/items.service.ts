import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import {
  CreateSerializedItemDto,
  CreateBulkItemDto,
} from './dto/create-item.dto';
import {
  UpdateSerializedItemDto,
  UpdateBulkItemDto,
} from './dto/update-item.dto';
import { DatabaseService } from 'src/database/database.service';
import { Prisma } from 'src/generated/prisma/client';

@Injectable()
export class ItemsService {
  constructor(private readonly databaseService: DatabaseService) {}

  async createSerialized(createSerializedItem: CreateSerializedItemDto) {
    try {
      return await this.databaseService.serialiazedStock.create({
        data: createSerializedItem,
      });
    } catch (err: any) {
      console.error('that is by us\n', err);
      throw new InternalServerErrorException();
    }
  }

  async createBulk(createBulkItem: CreateBulkItemDto) {
    try {
      return await this.databaseService.bulkStock.create({
        data: createBulkItem,
      });
    } catch (err: any) {
      console.error('that is by us\n', err);
      throw new InternalServerErrorException();
    }
  }

  async findAll() {
    try {
      return await Promise.all([
        this.databaseService.serialiazedStock.findMany(),
        this.databaseService.bulkStock.findMany(),
      ]);
    } catch (err: any) {
      console.error(err);
      throw new InternalServerErrorException();
    }
  }

  async findOneSerialized(id: number) {
    try {
      const res = await this.databaseService.serialiazedStock.findUnique({
        where: {
          serialiazedStockId: id,
        },
      });

      if (!res) throw new NotFoundException();

      return res;
    } catch (err: any) {
      console.error('THIS IS BY IS\n', err);

      if (err instanceof NotFoundException) throw err;

      throw new InternalServerErrorException();
    }
  }

  async findOneBulk(id: number) {
    try {
      const res = await this.databaseService.bulkStock.findUnique({
        where: {
          bulkStockId: id,
        },
      });

      if (!res) throw new NotFoundException();

      return res;
    } catch (err: any) {
      console.error('THIS IS BY IS\n', err);

      if (err instanceof NotFoundException) throw err;

      throw new InternalServerErrorException();
    }
  }

  async updateSerialized(
    id: number,
    updateSerializedItem: UpdateSerializedItemDto,
  ) {
    try {
      return await this.databaseService.serialiazedStock.update({
        where: {
          serialiazedStockId: id,
        },
        data: updateSerializedItem,
      });
    } catch (err: any) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2025'
      ) {
        throw new BadRequestException();
      }
      console.error(err);
      throw new InternalServerErrorException();
    }
  }

  async updateBulk(id: number, updateBulkItem: UpdateBulkItemDto) {
    try {
      return await this.databaseService.bulkStock.update({
        where: {
          bulkStockId: id,
        },
        data: updateBulkItem,
      });
    } catch (err: any) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2025'
      ) {
        throw new BadRequestException();
      }
      console.error(err);
      throw new InternalServerErrorException();
    }
  }

  async removeSerialized(id: number) {
    try {
      return await this.databaseService.serialiazedStock.delete({
        where: {
          serialiazedStockId: id,
        },
      });
    } catch (err: any) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2025'
      ) {
        throw new BadRequestException();
      }
      console.error(err);
      throw new InternalServerErrorException();
    }
  }

  async removeBulk(id: number) {
    try {
      return await this.databaseService.bulkStock.delete({
        where: {
          bulkStockId: id,
        },
      });
    } catch (err: any) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2025'
      ) {
        throw new BadRequestException();
      }
      console.error(err);
      throw new InternalServerErrorException();
    }
  }
}
