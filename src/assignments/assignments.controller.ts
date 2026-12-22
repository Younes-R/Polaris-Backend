import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ResourceAssignmentRequestStatus as RequestStatus } from 'src/generated/prisma/enums';
import { AssignmentsService } from './assignments.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { ReviewAssignmentRequestDto } from './dto/review-assignment.dto';
import { GetAssignmentRequestsQueryDto } from './dto/get-assignment-query.dto';
import { ReturnAssignmentUnitDto } from './dto/return-assignment-unit.dto';

@Controller('assignment-requests')
export class AssignmentsController {
  constructor(private readonly assignmentsService: AssignmentsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @Req() req: { user?: { userId?: number } },
    @Body() dto: CreateAssignmentDto,
  ) {
    // Replace fallback with your authenticated user guard once auth is wired
    const userId = req.user?.userId ?? 1;
    return this.assignmentsService.create(userId, dto);
  }

  @Get()
  findAll(@Query() query: GetAssignmentRequestsQueryDto) {
    return this.assignmentsService.findAll({
      userId: query.userId,
      status: query.status,
    });
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.assignmentsService.findOne(id);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.assignmentsService.remove(id);
  }

  @Post(':id/review')
  review(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user?: { userId?: number } },
    @Body() dto: ReviewAssignmentRequestDto,
  ) {
    // Replace fallback with your authenticated reviewer guard once auth is wired
    const reviewerUserId = req.user?.userId ?? 1;
    return this.assignmentsService.review(id, reviewerUserId, dto);
  }

  @Post(':requestId/items/:itemId/units/:unitId/return')
  returnUnit(
    @Param('requestId', ParseIntPipe) requestId: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Param('unitId', ParseIntPipe) unitId: number,
    @Body() dto: ReturnAssignmentUnitDto,
  ) {
    return this.assignmentsService.returnUnit(requestId, itemId, unitId, dto);
  }
}
