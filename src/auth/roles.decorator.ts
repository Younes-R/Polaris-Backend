import { applyDecorators, SetMetadata } from '@nestjs/common';
import { ApiForbiddenResponse } from '@nestjs/swagger';
import { UserRole } from 'src/generated/prisma/enums';

// export const Roles = (...roles: UserRole[]) => SetMetadata('roles', roles);

export const ROLES_KEY = 'roles';

export function Roles(...roles: UserRole[]) {
  const decorators: Array<
    ClassDecorator | MethodDecorator | PropertyDecorator
  > = [
    SetMetadata(ROLES_KEY, roles),
    ApiForbiddenResponse({
      description: `Forbidden (allowed roles: ${roles.join(', ')}; may also reflect ownership/policy checks).`,
    }),
  ];

  return applyDecorators(...decorators);
}
