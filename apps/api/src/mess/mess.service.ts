import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { EventsGateway } from '../events/events.gateway';
import {
  CreateMessDto,
  JoinMessDto,
  UpdateMealSettingsDto,
  UpdateMemberStatusDto,
} from './dto/mess.dto';

@Injectable()
export class MessService {
  constructor(
    private prisma: PrismaService,
    private events: EventsGateway,
  ) {}

  async createMess(userId: string, dto: CreateMessDto) {
    const codeSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const messCode = `${dto.name.replace(/[^A-Za-z0-9]/g, '').slice(0, 5).toUpperCase() || 'MESS'}-${codeSuffix}`;
    const inviteCode = `INV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const mess = await this.prisma.$transaction(async (tx) => {
      const created = await tx.mess.create({
        data: {
          name: dto.name,
          nameBn: dto.nameBn,
          code: messCode,
          division: dto.division || 'Dhaka',
          district: dto.district || 'Dhaka',
          area: dto.area,
          address: dto.address,
          messType: dto.messType || 'STUDENT',
          monthlyRentPerSeat: dto.monthlyRentPerSeat || null,
          createdById: userId,
          mealSetting: { create: {} },
          invitations: {
            create: {
              code: inviteCode,
              expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
              maxUses: 30,
            },
          },
        },
      });

      await tx.messMember.create({
        data: {
          messId: created.id,
          userId,
          role: 'MESS_MANAGER',
          status: 'ACTIVE',
          joinedAt: new Date(),
        },
      });

      if (dto.rooms && dto.rooms.length > 0) {
        for (const r of dto.rooms) {
          const cap = Math.max(1, Number(r.capacity || 4));
          const room = await tx.room.create({
            data: {
              messId: created.id,
              roomNo: r.roomNo,
              floor: r.floor,
              capacity: cap,
            },
          });
          await tx.seat.createMany({
            data: Array.from({ length: cap }, (_, i) => ({
              roomId: room.id,
              seatNumber: `${r.roomNo}-${String.fromCharCode(65 + i)}`,
            })),
          });
        }
      }

      await tx.auditLog.create({
        data: {
          userId,
          messId: created.id,
          action: 'CREATE_MESS',
          entityType: 'Mess',
          entityId: created.id,
          metadata: { name: created.name, code: created.code },
        },
      });

      return created;
    });

    return this.getMessOverview(mess.id);
  }

  async joinMessByCode(userId: string, dto: JoinMessDto) {
    const invite = await this.prisma.invitation.findUnique({
      where: { code: dto.code.trim().toUpperCase() },
      include: { mess: true },
    });

    if (!invite || !invite.isActive || invite.expiresAt < new Date()) {
      throw new NotFoundException('Invalid or expired invitation code');
    }
    if (invite.usedCount >= invite.maxUses) {
      throw new BadRequestException('Invitation code has reached its maximum uses');
    }

    const existing = await this.prisma.messMember.findUnique({
      where: { messId_userId: { messId: invite.messId, userId } },
    });
    if (existing) {
      throw new ConflictException(`Already requested or member of ${invite.mess.name}`);
    }

    const member = await this.prisma.$transaction(async (tx) => {
      await tx.invitation.update({
        where: { id: invite.id },
        data: { usedCount: { increment: 1 } },
      });

      return tx.messMember.create({
        data: {
          messId: invite.messId,
          userId,
          role: 'MESS_MEMBER',
          status: 'PENDING',
        },
        include: {
          user: { select: { id: true, fullName: true, fullNameBn: true, phone: true } },
          mess: { select: { id: true, name: true, nameBn: true, code: true } },
        },
      });
    });

    this.events.emitToMess(invite.messId, 'member:requested', member);
    return member;
  }

  async getMessOverview(messId: string) {
    const mess = await this.prisma.mess.findUnique({
      where: { id: messId },
      include: {
        mealSetting: true,
        rooms: { include: { seats: true } },
        invitations: { where: { isActive: true }, orderBy: { createdAt: 'desc' }, take: 5 },
      },
    });
    if (!mess) throw new NotFoundException('Mess not found');
    return mess;
  }

  async listMembers(messId: string) {
    return this.prisma.messMember.findMany({
      where: { messId },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            fullNameBn: true,
            email: true,
            phone: true,
            avatarUrl: true,
          },
        },
        seat: { include: { room: true } },
      },
      orderBy: [{ status: 'asc' }, { role: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async updateMember(
    messId: string,
    memberId: string,
    actorId: string,
    dto: UpdateMemberStatusDto,
  ) {
    const member = await this.prisma.messMember.findFirst({
      where: { id: memberId, messId },
    });
    if (!member) throw new NotFoundException('Member not found in this mess');

    const updated = await this.prisma.$transaction(async (tx) => {
      const m = await tx.messMember.update({
        where: { id: memberId },
        data: {
          status: dto.status,
          ...(dto.role ? { role: dto.role } : {}),
          ...(dto.seatId !== undefined ? { seatId: dto.seatId || null } : {}),
          ...(dto.status === 'ACTIVE' && !member.joinedAt ? { joinedAt: new Date() } : {}),
        },
        include: {
          user: { select: { id: true, fullName: true, fullNameBn: true, email: true, phone: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          userId: actorId,
          messId,
          action: 'UPDATE_MEMBER',
          entityType: 'MessMember',
          entityId: memberId,
          metadata: { status: dto.status, role: dto.role },
        },
      });

      return m;
    });

    this.events.emitToMess(messId, 'member:updated', updated);
    return updated;
  }

  async createInvitation(messId: string, maxUses = 20) {
    const code = `INV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    return this.prisma.invitation.create({
      data: {
        messId,
        code,
        maxUses,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
  }

  async updateMealSettings(messId: string, actorId: string, dto: UpdateMealSettingsDto) {
    const updated = await this.prisma.mealSetting.upsert({
      where: { messId },
      update: dto,
      create: { messId, ...dto },
    });
    await this.prisma.auditLog.create({
      data: {
        userId: actorId,
        messId,
        action: 'UPDATE_MEAL_SETTINGS',
        entityType: 'MealSetting',
        entityId: updated.id,
        metadata: dto as any,
      },
    });
    return updated;
  }
}
