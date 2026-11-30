import { BadRequestException, ConflictException } from '@nestjs/common';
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
