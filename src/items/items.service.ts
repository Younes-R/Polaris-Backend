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
import {
  Prisma,
  ResourceEventType,
  SerialiazedStockState,
} from 'src/generated/prisma/client';
import { CreateResourceEventDto } from './dto/create-resource-event.dto';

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
  async createEvent(
    serializedStockId: number,
    userId: number,
    dto: CreateResourceEventDto,
    idempotencyKey?: string,
  ) {
    const item = await this.databaseService.serialiazedStock.findUnique({
      where: { serialiazedStockId: serializedStockId },
      select: { serialiazedStockId: true, state: true },
    });

    if (!item) {
      throw new NotFoundException(
        `Serialized item #${serializedStockId} not found.`,
      );
    }

    if (idempotencyKey) {
      const existing = await this.databaseService.resourceEvent.findFirst({
        where: {
          userId,
          serialiazedStockId: serializedStockId,
          idempotencyKey,
        },
      });
      if (existing) {
        return { event: existing, replayed: true };
      }
    }

    try {
      return await this.databaseService.$transaction(async (tx) => {
        const currentItem = await tx.serialiazedStock.findUnique({
          where: { serialiazedStockId: serializedStockId },
          select: { state: true },
        });

        if (!currentItem) {
          throw new NotFoundException(
            `Serialized item #${serializedStockId} not found.`,
          );
        }

        const event = await tx.resourceEvent.create({
          data: {
            type: dto.type,
            description: dto.description,
            idempotencyKey,
            serialiazedStockId: serializedStockId,
            userId,
          },
        });

        const DEFAULT_EVENT_NEXT_STATE: Partial<
          Record<ResourceEventType, SerialiazedStockState>
        > = {
          [ResourceEventType.BREAKDOWN]: SerialiazedStockState.OUT_OF_SERVICE,
          [ResourceEventType.REPAIR]: SerialiazedStockState.IN_SERVICE,
        };

        const resolvedNextState =
          dto.nextState ?? DEFAULT_EVENT_NEXT_STATE[dto.type];

        if (resolvedNextState && resolvedNextState !== currentItem.state) {
          await tx.serialiazedStock.update({
            where: { serialiazedStockId: serializedStockId },
            data: { state: resolvedNextState },
          });
        }

        return { event, replayed: false };
      });
    } catch (err: unknown) {
      if (
        idempotencyKey &&
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        err.code === 'P2002'
      ) {
        const existing = await this.databaseService.resourceEvent.findFirst({
          where: {
            userId,
            serialiazedStockId: serializedStockId,
            idempotencyKey,
          },
        });
        if (existing) {
          return { event: existing, replayed: true };
        }
      }
      throw err;
    }
  }

  // src/items/items.service.ts
  async findEvents(serialiazedStockId: number) {
    const item = await this.databaseService.serialiazedStock.findUnique({
      where: { serialiazedStockId },
      select: { serialiazedStockId: true },
    });

    if (!item) {
      throw new NotFoundException(
        `Serialized stock item ${serialiazedStockId} not found`,
      );
    }

    return this.databaseService.resourceEvent.findMany({
      where: { serialiazedStockId: serialiazedStockId },
      orderBy: { createdAt: 'desc' },
    });
  }
}
