import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { AuthService } from './auth.service';

describe('AuthService.updateProfile', () => {
  const createService = () => {
    const prisma = {
      user: {
        findFirst: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-1',
          fullName: 'Tanvir Ahmed',
          fullNameBn: 'তানভীর',
          email: 'tanvir@satata-mess.bd',
          phone: '+8801711000002',
          platformRole: 'USER',
          avatarUrl: '/api/blob?pathname=avatars%2Fuser-1%2Fpic.png',
          memberships: [],
        }),
      },
    } as any;

    const service = new AuthService(prisma, {} as any, {} as any);
    return { service, prisma };
  };

  it('persists a valid private Vercel Blob avatarUrl', async () => {
    const { service, prisma } = createService();
    const res = await service.updateProfile('user-1', {
      fullName: 'Tanvir Ahmed',
      avatarUrl: '/api/blob?pathname=avatars%2Fuser-1%2Fpic.png',
    });

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: {
        fullName: 'Tanvir Ahmed',
        avatarUrl: '/api/blob?pathname=avatars%2Fuser-1%2Fpic.png',
      },
    });
    expect(res.avatarUrl).toBe('/api/blob?pathname=avatars%2Fuser-1%2Fpic.png');
  });

  it('clears avatarUrl when null or empty string is passed', async () => {
    const { service, prisma } = createService();
    await service.updateProfile('user-1', { avatarUrl: '' });

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { avatarUrl: null },
    });
  });

  it('rejects unsafe avatarUrl protocols', async () => {
    const { service } = createService();
    await expect(
      service.updateProfile('user-1', { avatarUrl: 'javascript:alert(1)' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects duplicate phone numbers across users', async () => {
    const { service, prisma } = createService();
    prisma.user.findFirst.mockResolvedValue({ id: 'other-user' });

    await expect(
      service.updateProfile('user-1', { phone: '+8801711000009' }),
    ).rejects.toThrow(ConflictException);
  });
});

describe('AuthService.register role provisioning', () => {
  it('blocks SUPER_ADMIN self-registration without ADMIN_REGISTRATION_SECRET', async () => {
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue(null) },
    } as any;
    const service = new AuthService(prisma, {} as any, {} as any);

    await expect(
      service.register({
        fullName: 'Test Admin',
        email: 'admin2@example.com',
        phone: '+8801711999999',
        password: 'Password@123',
        role: 'SUPER_ADMIN',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('creates an active mess and MESS_MANAGER membership when registering as MESS_MANAGER', async () => {
    const tx = {
      user: {
        create: jest.fn().mockResolvedValue({
          id: 'user-mgr',
          email: 'mgr@example.com',
          platformRole: 'USER',
        }),
      },
      mess: {
        create: jest.fn().mockResolvedValue({ id: 'mess-1' }),
      },
      messMember: {
        create: jest.fn().mockResolvedValue({ id: 'mm-1' }),
      },
    };
    const prisma = {
      user: {
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-mgr',
          fullName: 'New Manager',
          fullNameBn: null,
          email: 'mgr@example.com',
          phone: '+8801711888888',
          platformRole: 'USER',
          avatarUrl: null,
          memberships: [
            {
              id: 'mm-1',
              messId: 'mess-1',
              role: 'MESS_MANAGER',
              status: 'ACTIVE',
              mess: {
                id: 'mess-1',
                name: 'Padma Mess',
                nameBn: 'Padma Mess',
                code: 'PADMA-AB12',
                area: null,
                address: 'Dhaka, Bangladesh',
                subscriptionTier: 'BASIC',
                maxMembers: 20,
              },
            },
          ],
        }),
      },
      refreshToken: { create: jest.fn().mockResolvedValue({ id: 'rt-1' }) },
      $transaction: jest.fn((cb) => cb(tx)),
    } as any;
    const jwt = { signAsync: jest.fn().mockResolvedValue('jwt-token') } as any;
    const config = { get: jest.fn().mockReturnValue('test-secret') } as any;

    const service = new AuthService(prisma, jwt, config);
    const result = await service.register({
      fullName: 'New Manager',
      email: 'mgr@example.com',
      phone: '+8801711888888',
      password: 'Password@123',
      role: 'MESS_MANAGER',
      messName: 'Padma Mess',
    });

    expect(tx.mess.create).toHaveBeenCalled();
    expect(tx.messMember.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          messId: 'mess-1',
          userId: 'user-mgr',
          role: 'MESS_MANAGER',
          status: 'ACTIVE',
        }),
      }),
    );
    expect(result.user.memberships[0].role).toBe('MESS_MANAGER');
  });
});
