import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { UserRole } from '../../generated/prisma/enums';

export class UpdateUserRoleDto {
  @IsEnum(UserRole)
  role!: UserRole;

  @IsOptional()
  @IsInt()
  @Min(1)
  supervisorId?: number | null;
}
