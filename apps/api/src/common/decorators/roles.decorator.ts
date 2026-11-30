import { SetMetadata } from '@nestjs/common';
import type { MessRole, PlatformRole } from '@smart-mess/types';

export const ROLES_KEY = 'roles';
export const PLATFORM_ROLES_KEY = 'platform_roles';

export const MessRoles = (...roles: MessRole[]) => SetMetadata(ROLES_KEY, roles);
export const PlatformRoles = (...roles: PlatformRole[]) =>
  SetMetadata(PLATFORM_ROLES_KEY, roles);
