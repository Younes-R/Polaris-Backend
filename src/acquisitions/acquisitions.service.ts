import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateAcquisitionDto } from './dto/create-acquisition.dto';
import { DatabaseService } from 'src/database/database.service';

@Injectable()
export class AcquisitionsService {
  constructor(private readonly databaseService: DatabaseService) {}

  async create(dto: CreateAcquisitionDto) {
    const hasExistingModel = dto.resourceModelId !== undefined;
    const hasNewModel = dto.newModel !== undefined;

    if (hasExistingModel === hasNewModel) {
      throw new BadRequestException(
        'Provide either resourceModelId or newModel, but not both.',
      );
    }

    const acquisitionDate = new Date(dto.acquisitionDate);
    if (Number.isNaN(acquisitionDate.getTime())) {
      throw new BadRequestException('Invalid acquisitionDate.');
    }

    try {
      return await this.databaseService.$transaction(async (tx) => {
        const resourceModel = hasExistingModel
          ? await tx.resourceModel.findUnique({
              where: { resourceModelId: dto.resourceModelId },
            })
          : await tx.resourceModel.create({
              data: {
                name: dto.newModel!.name.trim(),
                description: dto.newModel!.description.trim(),
                trackingType: dto.newModel!.trackingType,
                lowQuantityThreshold: dto.newModel!.lowQuantityThreshold,
              },
            });

        if (!resourceModel) {
          throw new NotFoundException(
            `ResourceModel #${dto.resourceModelId} not found.`,
          );
        }

        if (resourceModel.trackingType === 'SERIALIZED') {
          if (!dto.serializedItems?.length) {
            throw new BadRequestException(
              'serializedItems is required for SERIALIZED resource models.',
            );
          }
          if (dto.bulkKits?.length) {
            throw new BadRequestException(
              'bulkKits is not allowed for SERIALIZED resource models.',
            );
          }

          const acquisition = await tx.acquisition.create({
            data: {
              resourceModelId: resourceModel.resourceModelId,
              supplier: dto.supplier.trim(),
              acquisitionDate,
              quantity: dto.serializedItems.length,
            },
          });

          const serializedRows = dto.serializedItems.map((item) => ({
            resourceModelId: resourceModel.resourceModelId,
            serialNumber: item.serialNumber.trim(),
            location: (item.location ?? dto.defaultLocation).trim(),
            state: 'IN_SERVICE' as const,
            isAssigned: false,
          }));

          await tx.serialiazedStock.createMany({
            data: serializedRows,
          });

          return {
            acquisition,
            resourceModel,
            createdSerializedCount: serializedRows.length,
            createdBulkKitsCount: 0,
            totalPiecesAdded: serializedRows.length,
          };
        }

        if (!dto.bulkKits?.length) {
          throw new BadRequestException(
            'bulkKits is required for BULK resource models.',
          );
        }
        if (dto.serializedItems?.length) {
          throw new BadRequestException(
            'serializedItems is not allowed for BULK resource models.',
          );
        }

        const totalPiecesAdded = dto.bulkKits.reduce(
          (sum, kit) => sum + kit.numberOfPieces,
          0,
        );

        const acquisition = await tx.acquisition.create({
          data: {
            resourceModelId: resourceModel.resourceModelId,
            supplier: dto.supplier.trim(),
            acquisitionDate,
            quantity: totalPiecesAdded,
          },
        });

        const createdBulkStocks: Awaited<
          ReturnType<typeof tx.bulkStock.create>
        >[] = [];
        for (const kit of dto.bulkKits) {
          const stock = await tx.bulkStock.create({
            data: {
              resourceModelId: resourceModel.resourceModelId,
              serialNumber: kit.serialNumber.trim(),
              location: (kit.location ?? dto.defaultLocation).trim(),
              quantity: kit.numberOfPieces,
            },
          });
          createdBulkStocks.push(stock);
        }

        return {
          acquisition,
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
          'A duplicate record prevented completing the acquisition.',
        );
      }
      throw error;
    }
  }

  async findAll() {
    return this.databaseService.acquisition.findMany({
      include: {
        resourceModel: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(acquisitionId: number) {
    const acquisition = await this.databaseService.acquisition.findUnique({
      where: { acquisitionId },
      include: {
        resourceModel: true,
      },
    });

    if (!acquisition) {
      throw new NotFoundException(`Acquisition #${acquisitionId} not found.`);
    }

    return acquisition;
  }
}
