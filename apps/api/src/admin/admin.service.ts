import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AdminService {
  constructor(private prisma: PrismaService) {}

  async getPlatformOverview() {
    const [
      totalMesses,
      activeMesses,
      totalMembers,
      totalUsers,
      subscriptions,
      recentMesses,
      recentLogs,
    ] = await Promise.all([
      this.prisma.mess.count({ where: { deletedAt: null } }),
      this.prisma.mess.count({ where: { status: 'ACTIVE', deletedAt: null } }),
      this.prisma.messMember.count({ where: { status: 'ACTIVE' } }),
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.messSubscription.findMany({ where: { status: 'ACTIVE' } }),
      this.prisma.mess.findMany({
        where: { deletedAt: null },
        include: {
          _count: { select: { members: true } },
          createdBy: { select: { fullName: true, fullNameBn: true, phone: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      this.prisma.auditLog.findMany({
        include: {
          user: { select: { fullName: true, email: true } },
          mess: { select: { name: true, code: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
    ]);

    const monthlyRecurringRevenue = subscriptions.reduce(
      (sum, s) => sum + Number(s.amountBdt),
      0,
    );

    return {
      totalMesses,
      activeMesses,
      totalMembers,
      totalUsers,
      monthlyRecurringRevenue: monthlyRecurringRevenue.toFixed(2),
      recentMesses,
      recentLogs,
    };
  }

  async listAllMesses(search?: string, division?: string) {
    return this.prisma.mess.findMany({
      where: {
        deletedAt: null,
        ...(division && division !== 'ALL' ? { division } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { nameBn: { contains: search, mode: 'insensitive' } },
                { code: { contains: search, mode: 'insensitive' } },
                { area: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        _count: { select: { members: true } },
        createdBy: { select: { fullName: true, fullNameBn: true, phone: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateMessStatus(
    messId: string,
    actorId: string,
    body: { status?: 'ACTIVE' | 'SUSPENDED' | 'INACTIVE'; subscriptionTier?: 'BASIC' | 'STANDARD' | 'PREMIUM' },
  ) {
    const updated = await this.prisma.mess.update({
      where: { id: messId },
      data: {
        ...(body.status ? { status: body.status } : {}),
        ...(body.subscriptionTier ? { subscriptionTier: body.subscriptionTier } : {}),
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: actorId,
        messId,
        action: 'ADMIN_UPDATE_MESS',
        entityType: 'Mess',
        entityId: messId,
        metadata: body as any,
      },
    });

    return updated;
  }

  async listSubscriptions() {
    return this.prisma.messSubscription.findMany({
      include: {
        mess: { select: { id: true, name: true, nameBn: true, code: true, area: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async listUsers() {
    return this.prisma.user.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        fullName: true,
        fullNameBn: true,
        email: true,
        phone: true,
        platformRole: true,
        isActive: true,
        createdAt: true,
        _count: { select: { memberships: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getSystemHealth() {
    await this.prisma.$queryRaw`SELECT 1`;
    const [auditLogs, userCount, messCount] = await Promise.all([
      this.prisma.auditLog.findMany({
        include: { user: { select: { fullName: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
      this.prisma.user.count(),
      this.prisma.mess.count(),
    ]);
    return {
      status: 'HEALTHY',
      database: 'CONNECTED',
      uptimeSeconds: Math.floor(process.uptime()),
      memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
      userCount,
      messCount,
      auditLogs,
    };
  }

  async createMessInvitation(messId: string) {
    const code = `INV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    return this.prisma.invitation.create({
      data: {
        messId,
        code,
        maxUses: 30,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
  }
}
