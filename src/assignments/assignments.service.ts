import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  ItemStatus,
  Prisma,
  ResourceAssignmentRequestStatus,
  ResourceModelTrackingType,
  SerialiazedStockState,
  UserRole,
} from 'src/generated/prisma/client';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import {
  ReviewAssignmentRequestDto,
  ReviewItemDecision,
} from './dto/review-assignment.dto';
import { DatabaseService } from 'src/database/database.service';
import { ReturnAssignmentUnitDto } from './dto/return-assignment-unit.dto';
import { PgmqService } from 'src/pgmq/pgmq.service';
import { QueueName } from 'src/pgmq/enums/queue-name.enum';
import { ConfigService } from '@nestjs/config';
import {
  SupervisorReviewAssignmentDto,
  SupervisorReviewDecision,
} from './dto/supervisor-review-assignment.dto';
import { EmailJobPayload } from 'src/mail/interfaces/email-job.interface';

@Injectable()
export class AssignmentsService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly pgmqService: PgmqService,
    private readonly configService: ConfigService,
  ) {}

  private readonly logger = new Logger(AssignmentsService.name);

  private async enqueueAssignmentCreated(
    request: {
      ResourceAssignmentRequestId: number;
      purpose: string;
      neededByDate: Date;
      returnDate: Date;
    },
    requesterName: string,
    itemsSummary: string,
    recipientEmail: string,
    stage: NonNullable<EmailJobPayload['stage']>,
  ) {
    try {
      await this.pgmqService.send(QueueName.EMAIL_NOTIFICATIONS_QUEUE, {
        dedupeKey: `assignment-${stage.toLowerCase()}-${request.ResourceAssignmentRequestId}`,
        to: recipientEmail,
        recipientEmail,
        template: 'ASSIGNMENT_CREATED',
        stage,
        context: {
          requesterName,
          resources: itemsSummary,
          purpose: request.purpose,
          neededByDate: request.neededByDate.toISOString().slice(0, 10),
          returnDate: request.returnDate.toISOString().slice(0, 10),
          stage,
        },
      });
    } catch (err) {
      this.logger.error(
        `Failed to enqueue ${stage} ASSIGNMENT_CREATED email notification`,
        err,
      );
    }
  }

  async create(userId: number, dto: CreateAssignmentDto) {
    const neededByDate = new Date(dto.neededByDate);
    const returnDate = new Date(dto.returnDate);

    if (returnDate < neededByDate) {
      throw new BadRequestException(
        'returnDate must be on or after neededByDate.',
      );
    }

    const modelIds = [
      ...new Set(dto.items.map((item) => item.resourceModelId)),
    ];

    const {
      createdRequest,
      requester,
      itemsSummary,
      recipientEmail,
      stage,
    } =
      await this.databaseService.$transaction(async (tx) => {
        const user = await tx.user.findUnique({
          where: { userId },
          select: {
            firstName: true,
            lastName: true,
            email: true,
            role: true,
            supervisorId: true,
          },
        });

        if (!user) {
          throw new BadRequestException('Requester user not found.');
        }

        if (user.role === UserRole.WAITING_ASSIGNMENT) {
          throw new ForbiddenException(
            'Your account must be assigned a role before creating assignment requests.',
          );
        }

        let requestStatus: ResourceAssignmentRequestStatus =
          ResourceAssignmentRequestStatus.PENDING;
        let recipientEmail = this.configService.getOrThrow<string>(
          'ADMIN_NOTIFICATION_EMAIL',
        );
        let stage: NonNullable<EmailJobPayload['stage']> = 'ADMIN_REVIEW';

        if (user.role === UserRole.LAB_MEMBER) {
          requestStatus = ResourceAssignmentRequestStatus.PENDING_ADMIN;
        } else if (user.role === UserRole.INTERN) {
          if (user.supervisorId === null) {
            throw new BadRequestException(
              'Intern accounts must have a supervisor before creating assignment requests.',
            );
          }

          const supervisor = await tx.user.findUnique({
            where: { userId: user.supervisorId },
            select: { role: true, email: true },
          });

          if (!supervisor || supervisor.role !== UserRole.LAB_MEMBER) {
            throw new BadRequestException(
              'The intern supervisor must be an existing LAB_MEMBER.',
            );
          }

          requestStatus =
            ResourceAssignmentRequestStatus.PENDING_SUPERVISOR;
          recipientEmail = supervisor.email;
          stage = 'SUPERVISOR_REVIEW';
        }

        const models = await tx.resourceModel.findMany({
          where: { resourceModelId: { in: modelIds } },
          select: { resourceModelId: true, name: true },
        });

        if (models.length !== modelIds.length) {
          throw new BadRequestException(
            'One or more resourceModelId values do not exist.',
          );
        }

        const modelNameById = new Map(
          models.map((m) => [m.resourceModelId, m.name]),
        );

        const request = await tx.resourceAssignmentRequest.create({
          data: {
            userId,
            purpose: dto.purpose.trim(),
            location: dto.location.trim(),
            neededByDate,
            returnDate,
            status: requestStatus,
            assignmentRequestItems: {
              create: dto.items.map((item) => ({
                resourceModelId: item.resourceModelId,
                requestedQuantity: item.requestedQuantity,
                status: ItemStatus.PENDING,
              })),
            },
          },
          include: { assignmentRequestItems: true },
        });

        const summary = request.assignmentRequestItems
          .map((item) => {
            const resourceName =
              modelNameById.get(item.resourceModelId) ??
              `Resource #${item.resourceModelId}`;
            return `${resourceName} (x${item.requestedQuantity})`;
          })
          .join(', ');

        return {
          createdRequest: request,
          requester: user,
          itemsSummary: summary,
          recipientEmail,
          stage,
        };
      });

    const requesterName = `${requester.firstName} ${requester.lastName}`.trim();
    await this.enqueueAssignmentCreated(
      createdRequest,
      requesterName,
      itemsSummary,
      recipientEmail,
      stage,
    );

    return createdRequest;
  }

  async findAll(
    actor: { userId: number; role: UserRole },
    filters?: {
      userId?: number;
      status?: ResourceAssignmentRequestStatus;
    },
  ) {
    let visibilityWhere: Prisma.ResourceAssignmentRequestWhereInput;

    if (actor.role === UserRole.ADMIN) {
      visibilityWhere = {
        OR: [
          { user: { is: { role: UserRole.LAB_MEMBER } } },
          {
            user: { is: { role: UserRole.INTERN } },
            status: {
              not: ResourceAssignmentRequestStatus.PENDING_SUPERVISOR,
            },
          },
        ],
      };
    } else if (actor.role === UserRole.LAB_MEMBER) {
      visibilityWhere = {
        OR: [
          { userId: actor.userId },
          { user: { is: { supervisorId: actor.userId } } },
        ],
      };
    } else if (actor.role === UserRole.INTERN) {
      visibilityWhere = { userId: actor.userId };
    } else {
      throw new ForbiddenException(
        'Your account cannot view assignment requests.',
      );
    }

    return this.databaseService.resourceAssignmentRequest.findMany({
      where: {
        ...(filters?.userId !== undefined ? { userId: filters.userId } : {}),
        ...(filters?.status !== undefined ? { status: filters.status } : {}),
        AND: [visibilityWhere],
      },
      orderBy: { createdAt: 'desc' },
      include: {
        assignmentRequestItems: {
          include: {
            resourceModel: {
              select: {
                resourceModelId: true,
                name: true,
                trackingType: true,
              },
            },
            assignmentUnits: {
              include: {
                serializedStock: {
                  select: {
                    serialiazedStockId: true,
                    serialNumber: true,
                    location: true,
                    state: true,
                    isAssigned: true,
                  },
                },
                bulkStock: {
                  select: {
                    bulkStockId: true,
                    serialNumber: true,
                    location: true,
                    quantity: true,
                  },
                },
              },
            },
          },
        },
      },
    });
  }

  async findOne(
    id: number,
    actor: {
      userId: number;
      role: UserRole;
    },
  ) {
    const request =
      await this.databaseService.resourceAssignmentRequest.findUnique({
        where: { ResourceAssignmentRequestId: id },
        include: {
          assignmentRequestItems: {
            include: {
              resourceModel: {
                select: {
                  resourceModelId: true,
                  name: true,
                  trackingType: true,
                },
              },
              assignmentUnits: {
                include: {
                  serializedStock: {
                    select: {
                      serialiazedStockId: true,
                      serialNumber: true,
                      location: true,
                      state: true,
                      isAssigned: true,
                    },
                  },
                  bulkStock: {
                    select: {
                      bulkStockId: true,
                      serialNumber: true,
                      location: true,
                      quantity: true,
                    },
                  },
                },
              },
            },
          },
          user: {
            select: { role: true, supervisorId: true },
          },
        },
      });

    if (!request) {
      throw new NotFoundException(`Assignment request #${id} not found.`);
    }

    const isAdmin = actor.role === 'ADMIN';
    const isOwner =
      (actor.role === UserRole.LAB_MEMBER ||
        actor.role === UserRole.INTERN) &&
      request.userId === actor.userId;
    const isSupervisor =
      actor.role === UserRole.LAB_MEMBER &&
      request.user.role === UserRole.INTERN &&
      request.user.supervisorId === actor.userId;

    if (!isAdmin && !isOwner && !isSupervisor) {
      throw new ForbiddenException(
        'You do not have permission to view this assignment request.',
      );
    }

    const { user: _requester, ...requestData } = request;
    return requestData;
  }

  async remove(id: number) {
    return this.databaseService.$transaction(async (tx) => {
      const existing = await tx.resourceAssignmentRequest.findUnique({
        where: { ResourceAssignmentRequestId: id },
        select: { ResourceAssignmentRequestId: true, status: true },
      });

      if (!existing) {
        throw new NotFoundException(`Assignment request #${id} not found.`);
      }

      if (
        existing.status === ResourceAssignmentRequestStatus.APPROVED ||
        existing.status === ResourceAssignmentRequestStatus.PARTIALLY_APPROVED
      ) {
        throw new ConflictException(
          'Approved/Partially approved assignment requests cannot be deleted; cancel it instead.',
        );
      }

      await tx.resourceAssignmentRequest.delete({
        where: { ResourceAssignmentRequestId: id },
      });

      return { deleted: true, ResourceAssignmentRequestId: id };
    });
  }

  async supervisorReview(
    id: number,
    reviewerUserId: number,
    dto: SupervisorReviewAssignmentDto,
  ) {
    const adminNotificationEmail = this.configService.getOrThrow<string>(
      'ADMIN_NOTIFICATION_EMAIL',
    );
    const result = await this.databaseService.$transaction(async (tx) => {
      const request = await tx.resourceAssignmentRequest.findUnique({
        where: { ResourceAssignmentRequestId: id },
        include: {
          user: {
            select: {
              userId: true,
              firstName: true,
              lastName: true,
              role: true,
              supervisorId: true,
            },
          },
          assignmentRequestItems: {
            include: {
              resourceModel: { select: { name: true } },
            },
          },
        },
      });

      if (!request) {
        throw new NotFoundException(`Assignment request #${id} not found.`);
      }

      if (
        request.user.role !== UserRole.INTERN ||
        request.user.supervisorId !== reviewerUserId
      ) {
        throw new ForbiddenException(
          'You can only review requests from interns you supervise.',
        );
      }

      if (
        request.status !==
        ResourceAssignmentRequestStatus.PENDING_SUPERVISOR
      ) {
        throw new ConflictException(
          'Only requests pending supervisor review can be reviewed here.',
        );
      }

      const approved = dto.decision === SupervisorReviewDecision.APPROVE;
      const updatedRequest = await tx.resourceAssignmentRequest.update({
        where: { ResourceAssignmentRequestId: id },
        data: {
          status: approved
            ? ResourceAssignmentRequestStatus.PENDING_ADMIN
            : ResourceAssignmentRequestStatus.REFUSED,
          reviewedByUserId2: reviewerUserId,
        },
        include: {
          assignmentRequestItems: { include: { resourceModel: true } },
        },
      });

      return {
        updatedRequest,
        notification: approved
          ? {
              requesterName:
                `${request.user.firstName} ${request.user.lastName}`.trim(),
              itemsSummary: request.assignmentRequestItems
                .map(
                  (item) =>
                    `${item.resourceModel.name} (x${item.requestedQuantity})`,
                )
                .join(', '),
            }
          : null,
      };
    });

    if (result.notification) {
      await this.enqueueAssignmentCreated(
        result.updatedRequest,
        result.notification.requesterName,
        result.notification.itemsSummary,
        adminNotificationEmail,
        'ADMIN_REVIEW',
      );
    }

    return result.updatedRequest;
  }

  async review(
    id: number,
    reviewerUserId: number,
    dto: ReviewAssignmentRequestDto,
  ) {
    const seenItemIds = new Set<number>();
    for (const decision of dto.decisions) {
      if (seenItemIds.has(decision.assignmentRequestItemId)) {
        throw new BadRequestException(
          `Duplicate decision for item #${decision.assignmentRequestItemId}.`,
        );
      }
      seenItemIds.add(decision.assignmentRequestItemId);
    }

    return this.databaseService.$transaction(async (tx) => {
      const request = await tx.resourceAssignmentRequest.findUnique({
        where: { ResourceAssignmentRequestId: id },
        include: {
          assignmentRequestItems: {
            include: { resourceModel: true },
          },
        },
      });

      if (!request) {
        throw new NotFoundException(`Assignment request #${id} not found.`);
      }

      if (request.status === ResourceAssignmentRequestStatus.CANCELED) {
        throw new ConflictException('Canceled requests cannot be reviewed.');
      }

      if (
        request.status ===
        ResourceAssignmentRequestStatus.PENDING_SUPERVISOR
      ) {
        throw new BadRequestException(
          'This request must be reviewed by its supervisor first.',
        );
      }

      const itemMap = new Map(
        request.assignmentRequestItems.map((item) => [
          item.AssignmentRequestItemId,
          item,
        ]),
      );

      const finalStatuses = new Map<number, ItemStatus>(
        request.assignmentRequestItems.map((item) => [
          item.AssignmentRequestItemId,
          item.status,
        ]),
      );

      for (const decision of dto.decisions) {
        const item = itemMap.get(decision.assignmentRequestItemId);
        if (!item) {
          throw new BadRequestException(
            `Item #${decision.assignmentRequestItemId} does not belong to request #${id}.`,
          );
        }

        if (item.status !== ItemStatus.PENDING) {
          throw new ConflictException(
            `Item #${item.AssignmentRequestItemId} has already been reviewed (${item.status}).`,
          );
        }

        const nextStatus =
          decision.decision === ReviewItemDecision.APPROVED
            ? ItemStatus.APPROVED
            : ItemStatus.REFUSED;

        if (nextStatus === ItemStatus.APPROVED) {
          if (
            item.resourceModel.trackingType ===
            ResourceModelTrackingType.SERIALIZED
          ) {
            const unitIds = decision.serialiazedStockIds ?? [];
            if (unitIds.length !== item.requestedQuantity) {
              throw new BadRequestException(
                `Item #${item.AssignmentRequestItemId} requires ${item.requestedQuantity} serialized unit(s).`,
              );
            }

            const claimed = await tx.serialiazedStock.updateMany({
              where: {
                serialiazedStockId: { in: unitIds },
                resourceModelId: item.resourceModelId,
                state: SerialiazedStockState.IN_SERVICE,
                isAssigned: false,
              },
              data: {
                isAssigned: true,
              },
            });

            if (claimed.count !== unitIds.length) {
              throw new ConflictException(
                `One or more units for item #${item.AssignmentRequestItemId} are missing, not IN_SERVICE, or already assigned.`,
              );
            }

            await tx.assignmentUnit.createMany({
              data: unitIds.map((serializedStockId) => ({
                assignmentReqItemId: item.AssignmentRequestItemId,
                serializedStockId,
                bulkStockId: null,
                allocatedQuantity: 1,
                returnedQuantity: 0,
                returnedByDate: null,
              })),
            });
          } else {
            const qtyToDeduct =
              decision.approvedQuantity ?? item.requestedQuantity;
            if (qtyToDeduct > item.requestedQuantity) {
              throw new BadRequestException(
                `Approved quantity (${qtyToDeduct}) exceeds requested quantity (${item.requestedQuantity}).`,
              );
            }

            const bulkAllocations: Array<{
              bulkStockId: number;
              quantity: number;
            }> = [];

            if (decision.bulkDeductions?.length) {
              const sum = decision.bulkDeductions.reduce(
                (acc, d) => acc + d.quantity,
                0,
              );
              if (sum !== qtyToDeduct) {
                throw new BadRequestException(
                  `bulkDeductions sum (${sum}) must equal approved quantity (${qtyToDeduct}).`,
                );
              }

              for (const d of decision.bulkDeductions) {
                const updated = await tx.bulkStock.updateMany({
                  where: {
                    bulkStockId: d.bulkStockId,
                    resourceModelId: item.resourceModelId,
                    quantity: { gte: d.quantity },
                  },
                  data: { quantity: { decrement: d.quantity } },
                });
                if (updated.count === 0) {
                  throw new ConflictException(
                    `Insufficient stock in bulkStockId #${d.bulkStockId}.`,
                  );
                }
                bulkAllocations.push({
                  bulkStockId: d.bulkStockId,
                  quantity: d.quantity,
                });
              }
            } else {
              let remaining = qtyToDeduct;
              const kits = await tx.bulkStock.findMany({
                where: {
                  resourceModelId: item.resourceModelId,
                  quantity: { gt: 0 },
                },
                orderBy: { createdAt: 'asc' },
              });

              for (const kit of kits) {
                if (remaining === 0) break;
                const take = Math.min(kit.quantity, remaining);
                const updated = await tx.bulkStock.updateMany({
                  where: {
                    bulkStockId: kit.bulkStockId,
                    quantity: { gte: take },
                  },
                  data: { quantity: { decrement: take } },
                });
                if (updated.count === 0) {
                  throw new ConflictException(
                    `Concurrent stock change on bulkStockId #${kit.bulkStockId}.`,
                  );
                }
                bulkAllocations.push({
                  bulkStockId: kit.bulkStockId,
                  quantity: take,
                });
                remaining -= take;
              }

              if (remaining > 0) {
                throw new ConflictException(
                  `Insufficient bulk stock for resourceModelId #${item.resourceModelId}.`,
                );
              }
            }

            await tx.assignmentUnit.createMany({
              data: bulkAllocations.map((alloc) => ({
                assignmentReqItemId: item.AssignmentRequestItemId,
                serializedStockId: null,
                bulkStockId: alloc.bulkStockId,
                allocatedQuantity: alloc.quantity,
                returnedQuantity: 0,
                returnedByDate: null,
              })),
            });
          }
        }

        await tx.assignmentRequestItem.update({
          where: { AssignmentRequestItemId: item.AssignmentRequestItemId },
          data: { status: nextStatus },
        });
        finalStatuses.set(item.AssignmentRequestItemId, nextStatus);
      }

      const statuses = [...finalStatuses.values()];
      const approvedCount = statuses.filter(
        (s) => s === ItemStatus.APPROVED,
      ).length;
      const refusedCount = statuses.filter(
        (s) => s === ItemStatus.REFUSED,
      ).length;
      const pendingCount = statuses.filter(
        (s) => s === ItemStatus.PENDING,
      ).length;

      let nextRequestStatus: ResourceAssignmentRequestStatus;
      if (pendingCount > 0 && (approvedCount > 0 || refusedCount > 0)) {
        nextRequestStatus = ResourceAssignmentRequestStatus.PARTIALLY_APPROVED;
      } else if (approvedCount === statuses.length) {
        nextRequestStatus = ResourceAssignmentRequestStatus.APPROVED;
      } else if (refusedCount === statuses.length) {
        nextRequestStatus = ResourceAssignmentRequestStatus.REFUSED;
      } else if (approvedCount > 0) {
        nextRequestStatus = ResourceAssignmentRequestStatus.PARTIALLY_APPROVED;
      } else {
        nextRequestStatus = ResourceAssignmentRequestStatus.PENDING;
      }

      return tx.resourceAssignmentRequest.update({
        where: { ResourceAssignmentRequestId: id },
        data: {
          status: nextRequestStatus,
          reviewedByUserId: reviewerUserId,
        },
        include: {
          assignmentRequestItems: { include: { resourceModel: true } },
        },
      });
    });
  }
  async returnUnit(
    requestId: number,
    itemId: number,
    unitId: number,
    dto: ReturnAssignmentUnitDto,
  ) {
    return this.databaseService.$transaction(async (tx) => {
      const unit = await tx.assignmentUnit.findUnique({
        where: { unitId },
        include: {
          assignmentRequestItem: {
            include: {
              resourceModel: true,
            },
          },
        },
      });

      if (!unit) {
        throw new NotFoundException(`Assignment unit #${unitId} not found.`);
      }

      if (
        unit.assignmentReqItemId !== itemId ||
        unit.assignmentRequestItem.resourceAssignmentRequestId !== requestId
      ) {
        throw new BadRequestException(
          `Unit #${unitId} does not belong to item #${itemId} on request #${requestId}.`,
        );
      }

      if (unit.assignmentRequestItem.status !== ItemStatus.APPROVED) {
        throw new ConflictException(
          `Cannot return units for item #${itemId} with status ${unit.assignmentRequestItem.status}.`,
        );
      }

      const now = new Date();
      const trackingType =
        unit.assignmentRequestItem.resourceModel.trackingType;

      if (trackingType === ResourceModelTrackingType.SERIALIZED) {
        if (unit.serializedStockId === null) {
          throw new ConflictException(
            `Unit #${unitId} is missing serializedStockId.`,
          );
        }

        if (unit.returnedByDate !== null) {
          throw new ConflictException(
            `Serialized unit #${unitId} has already been returned.`,
          );
        }

        const nextState = dto.state ?? SerialiazedStockState.IN_SERVICE;

        await tx.serialiazedStock.update({
          where: { serialiazedStockId: unit.serializedStockId },
          data: {
            isAssigned: false,
            state: nextState,
          },
        });

        const updatedUnit = await tx.assignmentUnit.update({
          where: { unitId },
          data: {
            returnedQuantity: 1,
            returnedByDate: now,
          },
        });

        return { unit: updatedUnit, state: nextState };
      }

      // BULK tracking
      if (unit.bulkStockId === null) {
        throw new ConflictException(`Unit #${unitId} is missing bulkStockId.`);
      }

      const qtyToReturn = dto.quantityToReturn;
      if (qtyToReturn === undefined) {
        throw new BadRequestException(
          'quantityToReturn is required when returning a BULK assignment unit.',
        );
      }

      const nextReturnedQty = unit.returnedQuantity + qtyToReturn;
      if (nextReturnedQty > unit.allocatedQuantity) {
        throw new ConflictException(
          `Cannot return ${qtyToReturn} piece(s): only ${unit.allocatedQuantity - unit.returnedQuantity} remaining on unit #${unitId}.`,
        );
      }

      await tx.bulkStock.update({
        where: { bulkStockId: unit.bulkStockId },
        data: {
          quantity: { increment: qtyToReturn },
        },
      });

      const isFullyReturned = nextReturnedQty === unit.allocatedQuantity;

      const updatedUnit = await tx.assignmentUnit.update({
        where: { unitId },
        data: {
          returnedQuantity: nextReturnedQty,
          returnedByDate: isFullyReturned ? now : unit.returnedByDate,
        },
      });

      return { unit: updatedUnit, fullyReturned: isFullyReturned };
    });
  }
}
