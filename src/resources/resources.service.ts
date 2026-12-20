import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { CreateResourceDto } from './dto/create-resource.dto';
import { UpdateResourceDto } from './dto/update-resource.dto';
import { DatabaseService } from 'src/database/database.service';
import { Prisma } from 'src/generated/prisma/client';

@Injectable()
export class ResourcesService {
  constructor(private readonly databaseService: DatabaseService) {}

  async create(createResourceDto: CreateResourceDto) {
    try {
      return await this.databaseService.resourceModel.create({
        data: createResourceDto,
      });
    } catch (err: any) {
      console.error(err);
      throw new InternalServerErrorException();
    }
  }

  async findAll() {
    try {
      return await this.databaseService.resourceModel.findMany();
    } catch (err: any) {
      console.error(err);
      throw new InternalServerErrorException();
    }
  }

  async findOne(id: number) {
    try {
      const res = await this.databaseService.resourceModel.findUnique({
        where: {
          resourceModelId: id,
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

  async update(id: number, updateResourceDto: UpdateResourceDto) {
    try {
      return await this.databaseService.resourceModel.update({
        where: {
          resourceModelId: id,
        },
        data: updateResourceDto,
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

  async remove(id: number) {
    try {
      return await this.databaseService.resourceModel.delete({
        where: {
          resourceModelId: id,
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
