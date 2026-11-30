import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

describe('RolesGuard (RBAC & Tenant Isolation)', () => {
  const makeContext = (user: any, params: any = {}) =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user, params, query: {}, body: {} }),
      }),
    }) as any;

  it('blocks non-members from accessing another mess', async () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) } as unknown as Reflector;
    const prisma = { messMember: { findUnique: jest.fn().mockResolvedValue(null) } } as any;
    const guard = new RolesGuard(reflector, prisma);

    await expect(
      guard.canActivate(makeContext({ id: 'u1', platformRole: 'USER' }, { messId: 'mess-2' })),
    ).rejects.toThrow(ForbiddenException);
  });

  it('blocks MESS_MEMBER from MESS_MANAGER-only endpoints', async () => {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValueOnce(undefined)
        .mockReturnValueOnce(['MESS_MANAGER']),
    } as unknown as Reflector;
    const prisma = {
      messMember: {
        findUnique: jest.fn().mockResolvedValue({ id: 'mm1', role: 'MESS_MEMBER', status: 'ACTIVE' }),
      },
    } as any;
    const guard = new RolesGuard(reflector, prisma);

    await expect(
      guard.canActivate(makeContext({ id: 'u1', platformRole: 'USER' }, { messId: 'mess-1' })),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows active MESS_MANAGER on MESS_MANAGER endpoints', async () => {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValueOnce(undefined)
        .mockReturnValueOnce(['MESS_MANAGER']),
    } as unknown as Reflector;
    const prisma = {
      messMember: {
        findUnique: jest.fn().mockResolvedValue({ id: 'mm1', role: 'MESS_MANAGER', status: 'ACTIVE' }),
      },
    } as any;
    const guard = new RolesGuard(reflector, prisma);

    await expect(
      guard.canActivate(makeContext({ id: 'u1', platformRole: 'USER' }, { messId: 'mess-1' })),
    ).resolves.toBe(true);
  });
});
