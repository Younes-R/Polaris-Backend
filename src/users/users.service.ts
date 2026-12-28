import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from 'src/database/database.service';
import { CreateUserDto } from './dto/create-user.dto';
import * as bcrypt from 'bcryptjs';
import { Prisma } from '../generated/prisma/client';
import { UserRole } from '../generated/prisma/enums';
import { UpdateUserRoleDto } from './dto/update-user-role.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(private databaseService: DatabaseService) {}

  async create(createUserDto: CreateUserDto) {
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(createUserDto.password, salt);

    try {
      return await this.databaseService.user.create({
        data: {
          ...createUserDto,
          password: hash,
          role: UserRole.WAITING_ASSIGNMENT,
        },
        select: {
          userId: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
        },
      });
    } catch (err: any) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException('Email is already used');
      }
      console.error(err);
      throw new InternalServerErrorException();
    }
  }

  async findOneByEmail(email: string) {
    try {
      return await this.databaseService.user.findUnique({
        where: {
          email,
        },
        select: {
          userId: true,
          firstName: true,
          lastName: true,
          role: true,
          password: true,
        },
      });
    } catch (err: any) {
      console.error(err);
      throw new InternalServerErrorException();
    }
  }

  async findAll() {
    return this.databaseService.user.findMany({
      select: {
        userId: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        supervisorId: true,
        supervisor: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
      },
      orderBy: { userId: 'asc' },
    });
  }

  async updateRole(userId: number, dto: UpdateUserRoleDto) {
    let supervisorId: number | null = null;

    if (dto.role === UserRole.INTERN) {
      if (dto.supervisorId == null) {
        throw new BadRequestException(
          'supervisorId is required when assigning the INTERN role.',
        );
      }

      const supervisor = await this.databaseService.user.findUnique({
        where: { userId: dto.supervisorId },
        select: { role: true },
      });

      if (!supervisor || supervisor.role !== UserRole.LAB_MEMBER) {
        throw new BadRequestException(
          'supervisorId must reference an existing LAB_MEMBER.',
        );
      }

      supervisorId = dto.supervisorId;
    }

    try {
      return await this.databaseService.user.update({
        where: { userId },
        data: { role: dto.role, supervisorId },
        select: {
          userId: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
          supervisorId: true,
          supervisor: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
        },
      });
    } catch (err: any) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2025'
      ) {
        throw new NotFoundException(`User #${userId} not found.`);
      }
      throw err;
    }
  }

  async getProfile(userId: number) {
    try {
      return await this.databaseService.user.findUnique({
        where: {
          userId,
        },
        select: {
          userId: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
          phoneNumber: true,
          supervisorId: true,
          supervisor: {
            select: {
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
      });
    } catch (err: any) {
      console.error(err);
      throw new InternalServerErrorException();
    }
  }

  async updateProfile(userId: number, updateProfileDto: UpdateProfileDto) {
    try {
      return await this.databaseService.user.update({
        where: { userId },
        data: updateProfileDto,
        select: {
          userId: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
          phoneNumber: true,
        },
      });
    } catch (err: any) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2025'
      ) {
        throw new NotFoundException(`User #${userId} not found.`);
      }
      console.error(err);
      throw new InternalServerErrorException();
    }
  }
}
