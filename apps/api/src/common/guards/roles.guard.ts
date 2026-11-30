import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';
import { PLATFORM_ROLES_KEY, ROLES_KEY } from '../decorators/roles.decorator';
import type { MessRole, PlatformRole } from '@smart-mess/types';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPlatformRoles = this.reflector.getAllAndOverride<PlatformRole[]>(
      PLATFORM_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    const requiredMessRoles = this.reflector.getAllAndOverride<MessRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    if (requiredPlatformRoles && requiredPlatformRoles.length > 0) {
      if (!requiredPlatformRoles.includes(user.platformRole)) {
        throw new ForbiddenException('Super Admin access required');
      }
      return true;
    }

    // Tenant isolation: verify messId membership if messId is in params, query, or body
    const messId =
      request.params?.messId ||
      request.query?.messId ||
      request.body?.messId;

    if (messId) {
      if (user.platformRole === 'SUPER_ADMIN') {
        return true;
      }

      const membership = await this.prisma.messMember.findUnique({
        where: { messId_userId: { messId, userId: user.id } },
      });

      if (!membership || membership.status !== 'ACTIVE') {
        throw new ForbiddenException('You are not an active member of this mess');
      }

      request.messMembership = membership;

      if (requiredMessRoles && requiredMessRoles.length > 0) {
        if (!requiredMessRoles.includes(membership.role as MessRole)) {
          throw new ForbiddenException(
            `Requires one of roles: ${requiredMessRoles.join(', ')}`,
          );
        }
      }
    }

    return true;
  }
}
