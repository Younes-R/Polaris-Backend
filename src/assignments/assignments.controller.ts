import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AssignmentsService } from './assignments.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { ReviewAssignmentRequestDto } from './dto/review-assignment.dto';
import { GetAssignmentRequestsQueryDto } from './dto/get-assignment-query.dto';
import { ReturnAssignmentUnitDto } from './dto/return-assignment-unit.dto';
import { AuthGuard } from 'src/auth/auth.guard';
import { RolesGuard } from 'src/auth/roles.guard';
import { Roles } from 'src/auth/roles.decorator';
import { ApiBearerAuth } from '@nestjs/swagger';
import { SupervisorReviewAssignmentDto } from './dto/supervisor-review-assignment.dto';

@UseGuards(AuthGuard, RolesGuard)
@ApiBearerAuth('bearer')
@Controller('assignment-requests')
export class AssignmentsController {
  constructor(private readonly assignmentsService: AssignmentsService) {}

  @Roles('ADMIN', 'LAB_MEMBER', 'INTERN')
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Req() req, @Body() dto: CreateAssignmentDto) {
    const userId = req.user.userId;
    return this.assignmentsService.create(userId, dto);
  }

  @Roles('ADMIN', 'LAB_MEMBER', 'INTERN')
  @Get()
  findAll(@Req() req, @Query() query: GetAssignmentRequestsQueryDto) {
    return this.assignmentsService.findAll(req.user, {
      userId: query.userId,
      status: query.status,
    });
  }
  @Roles('ADMIN', 'LAB_MEMBER', 'INTERN')
  @Get('me')
  findAllByUserId(@Req() req, @Query() query: GetAssignmentRequestsQueryDto) {
    return this.assignmentsService.findAll(req.user, {
      userId: req.user.userId,
      status: query.status,
    });
  }

  @Roles('ADMIN', 'LAB_MEMBER', 'INTERN')
  @Get(':id')
  findOne(@Req() req, @Param('id', ParseIntPipe) id: number) {
    return this.assignmentsService.findOne(id, req.user);
  }

  @Roles('ADMIN')
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.assignmentsService.remove(id);
  }

  @Roles('ADMIN')
  @Post(':id/review')
  review(
    @Param('id', ParseIntPipe) id: number,
    @Req() req,
    @Body() dto: ReviewAssignmentRequestDto,
  ) {
    const reviewerUserId = req.user.userId;
    return this.assignmentsService.review(id, reviewerUserId, dto);
  }

  @Roles('LAB_MEMBER')
  @Patch(':id/supervisor-review')
  supervisorReview(
    @Param('id', ParseIntPipe) id: number,
    @Req() req,
    @Body() dto: SupervisorReviewAssignmentDto,
  ) {
    return this.assignmentsService.supervisorReview(
      id,
      req.user.userId,
      dto,
    );
  }

  @Roles('ADMIN', 'LAB_MEMBER')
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
