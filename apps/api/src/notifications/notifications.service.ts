import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EventsGateway } from '../events/events.gateway';

@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private prisma: PrismaService,
    private events: EventsGateway,
  ) {}

  onModuleInit() {
    if (process.env.VERCEL) return;
    // Check bazar reminders every 30 minutes
    this.timer = setInterval(() => {
      this.dispatchBazarReminders().catch(() => {});
    }, 30 * 60 * 1000);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private getDhakaDateParts(offsetDays = 0) {
    const target = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(target);
    const y = Number(parts.find((p) => p.type === 'year')?.value);
    const m = Number(parts.find((p) => p.type === 'month')?.value);
    const d = Number(parts.find((p) => p.type === 'day')?.value);
    return {
      iso: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      utcDate: new Date(Date.UTC(y, m - 1, d)),
    };
  }

  async dispatchBazarReminders(messId?: string) {
    const today = this.getDhakaDateParts(0);
    const tomorrow = this.getDhakaDateParts(1);

    const tomorrowSchedules = await this.prisma.bazarSchedule.findMany({
      where: {
        ...(messId ? { messId } : {}),
        scheduledDate: tomorrow.utcDate,
        status: 'SCHEDULED',
        notifiedDayBefore: false,
      },
      include: {
        member: { include: { user: true } },
        mess: true,
      },
    });

    for (const s of tomorrowSchedules) {
      const notif = await this.prisma.notification.create({
        data: {
          userId: s.member.userId,
          messId: s.messId,
          title: 'আগামীকাল আপনার বাজার আছে (Bazar Tomorrow)',
          message: `${s.mess.nameBn || s.mess.name}: আগামীকাল (${tomorrow.iso}) আপনার বাজারের দায়িত্ব রয়েছে। অনুগ্রহ করে প্রস্তুতি নিন।`,
          type: 'BAZAR_REMINDER',
          link: '/bazar',
        },
      });
      await this.prisma.bazarSchedule.update({
        where: { id: s.id },
        data: { notifiedDayBefore: true },
      });
      this.events.emitToUser(s.member.userId, 'notification:new', notif);
    }

    const todaySchedules = await this.prisma.bazarSchedule.findMany({
      where: {
        ...(messId ? { messId } : {}),
        scheduledDate: today.utcDate,
        status: 'SCHEDULED',
        notifiedSameDay: false,
      },
      include: {
        member: { include: { user: true } },
        mess: true,
      },
    });

    for (const s of todaySchedules) {
      const notif = await this.prisma.notification.create({
        data: {
          userId: s.member.userId,
          messId: s.messId,
          title: 'আজ আপনার বাজারের দিন (Bazar Today)',
          message: `${s.mess.nameBn || s.mess.name}: আজ (${today.iso}) আপনার বাজার করার নির্ধারিত দিন।`,
          type: 'BAZAR_TODAY',
          link: '/bazar',
        },
      });
      await this.prisma.bazarSchedule.update({
        where: { id: s.id },
        data: { notifiedSameDay: true },
      });
      this.events.emitToUser(s.member.userId, 'notification:new', notif);
    }

    return {
      tomorrowNotified: tomorrowSchedules.length,
      todayNotified: todaySchedules.length,
    };
  }

  async listForUser(userId: string) {
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      this.prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ]);
    return { items, unreadCount };
  }

  async markRead(userId: string, id: string) {
    await this.prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
    return { ok: true };
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return { ok: true };
  }
}
