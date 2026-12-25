import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { CreateResourceDto } from './dto/create-resource.dto';
import { UpdateResourceDto } from './dto/update-resource.dto';
import { CreateResourceWithStockDto } from './dto/create-resource-with-stock.dto';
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

  async createWithStock(dto: CreateResourceWithStockDto) {
    const hasSerialized = Boolean(dto.serializedItems?.length);
    const hasBulk = Boolean(dto.bulkKits?.length);

    if (dto.trackingType === 'SERIALIZED' && hasBulk) {
      throw new BadRequestException(
        'bulkKits is not allowed for SERIALIZED resource models.',
      );
    }

    if (dto.trackingType === 'BULK' && hasSerialized) {
      throw new BadRequestException(
        'serializedItems is not allowed for BULK resource models.',
      );
    }

    if ((hasSerialized || hasBulk) && !dto.defaultLocation?.trim()) {
      const missingLocation =
        dto.trackingType === 'SERIALIZED'
          ? dto.serializedItems!.some((item) => !item.location?.trim())
          : dto.bulkKits!.some((kit) => !kit.location?.trim());

      if (missingLocation) {
        throw new BadRequestException(
          'defaultLocation is required when initial stock rows omit location.',
        );
      }
    }

    try {
      return await this.databaseService.$transaction(async (tx) => {
        const resourceModel = await tx.resourceModel.create({
          data: {
            name: dto.name.trim(),
            description: dto.description.trim(),
            trackingType: dto.trackingType,
            lowQuantityThreshold: dto.lowQuantityThreshold,
          },
        });

        if (dto.trackingType === 'SERIALIZED') {
          const items = dto.serializedItems ?? [];
          if (items.length > 0) {
            await tx.serialiazedStock.createMany({
              data: items.map((item) => ({
                resourceModelId: resourceModel.resourceModelId,
                serialNumber: item.serialNumber.trim(),
                location: (item.location ?? dto.defaultLocation!).trim(),
                state: 'IN_SERVICE' as const,
                isAssigned: false,
              })),
            });
          }

          return {
            resourceModel,
            createdSerializedCount: items.length,
            createdBulkKitsCount: 0,
            totalPiecesAdded: items.length,
          };
        }

        const kits = dto.bulkKits ?? [];
        let totalPiecesAdded = 0;

        const createdBulkStocks: Awaited<
          ReturnType<typeof tx.bulkStock.create>
        >[] = [];

        for (const kit of kits) {
          const stock = await tx.bulkStock.create({
            data: {
              resourceModelId: resourceModel.resourceModelId,
              serialNumber: kit.serialNumber.trim(),
              location: (kit.location ?? dto.defaultLocation!).trim(),
              quantity: kit.numberOfPieces,
            },
          });
          createdBulkStocks.push(stock);
          totalPiecesAdded += kit.numberOfPieces;
        }

        return {
          resourceModel,
          createdSerializedCount: 0,
          createdBulkKitsCount: createdBulkStocks.length,
          totalPiecesAdded,
          bulkStocks: createdBulkStocks,
        };
      });
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: string }).code === 'P2002'
      ) {
        throw new ConflictException(
          'A duplicate record prevented creating the resource with initial stock.',
        );
      }
      throw error;
    }
  }

  async findAllWithStock() {
    const models = await this.databaseService.resourceModel.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        serialiazedStocks: {
          select: {
            serialiazedStockId: true,
            state: true,
            isAssigned: true,
          },
        },
        bulkStocks: {
          select: {
            bulkStockId: true,
            quantity: true,
          },
        },
      },
    });

    return models.map((model) => {
      const { serialiazedStocks, bulkStocks, ...base } = model;

      if (model.trackingType === 'SERIALIZED') {
        const totalUnits = serialiazedStocks.length;
        const availableUnits = serialiazedStocks.filter(
          (unit) => !unit.isAssigned && unit.state === 'IN_SERVICE',
        ).length;
        const assignedUnits = serialiazedStocks.filter(
          (unit) => unit.isAssigned,
        ).length;
        const outOfServiceUnits = serialiazedStocks.filter(
          (unit) => unit.state === 'OUT_OF_SERVICE',
        ).length;
        const inMaintenanceUnits = serialiazedStocks.filter(
          (unit) => unit.state === 'IN_MAINTENANCE',
        ).length;

        return {
          ...base,
          stock: {
            totalUnits,
            availableUnits,
            assignedUnits,
            outOfServiceUnits,
            inMaintenanceUnits,
            isLowStock: availableUnits <= model.lowQuantityThreshold,
          },
        };
      }

      const totalQuantity = bulkStocks.reduce(
        (sum, bin) => sum + bin.quantity,
        0,
      );

      return {
        ...base,
        stock: {
          totalQuantity,
          totalBins: bulkStocks.length,
          isLowStock: totalQuantity <= model.lowQuantityThreshold,
        },
      };
    });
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
