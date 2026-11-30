import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import Decimal from 'decimal.js';
import { calculateDailyMealUnits, getDhakaBillingMonth } from '@smart-mess/shared';
import { PrismaService } from '../prisma/prisma.service';
import { EventsGateway } from '../events/events.gateway';

export function getDhakaNowInfo() {
  const now = new Date();
  const dateParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const y = Number(dateParts.find((p) => p.type === 'year')?.value);
  const m = Number(dateParts.find((p) => p.type === 'month')?.value);
  const d = Number(dateParts.find((p) => p.type === 'day')?.value);
  const hh = dateParts.find((p) => p.type === 'hour')?.value || '00';
  const mm = dateParts.find((p) => p.type === 'minute')?.value || '00';

  const tom = new Date(Date.UTC(y, m - 1, d + 1));
  const tomorrowISO = tom.toISOString().slice(0, 10);
  const todayISO = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  return { todayISO, tomorrowISO, nowHHMM: `${hh}:${mm}`, dayOfMonth: d };
}

export function validateMealToggleRules(params: {
  targetDateISO: string;
  todayISO: string;
  tomorrowISO: string;
  nowHHMM: string;
  cutoffTime: string;
  dayOfMonth: number;
  earlyMonthDays: number;
  earlyMonthDepositPct: number;
  fixedMonthlyBudget: Decimal.Value;
  verifiedDeposits: Decimal.Value;
  isTurningOn: boolean;
}) {
  if (!params.isTurningOn) return;

  if (params.targetDateISO <= params.todayISO) {
    throw new BadRequestException(
      'আজকের বা পূর্বের মিল অন করার সময় শেষ (রাত ১০টা পর্যন্ত সময় ছিল) / Cutoff for this date has passed',
    );
  }

  if (params.targetDateISO === params.tomorrowISO && params.nowHHMM >= params.cutoffTime) {
    throw new BadRequestException(
      `রাত ${params.cutoffTime}-এর পর আগামীকালের মিল অন করা যাবে না / Tomorrow's meal cutoff (${params.cutoffTime}) has passed`,
    );
  }

  const budget = new Decimal(params.fixedMonthlyBudget || 0);
  if (budget.gt(0)) {
    const pct =
      params.dayOfMonth <= params.earlyMonthDays ? params.earlyMonthDepositPct : 100;
    const required = budget.mul(pct).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    const deposited = new Decimal(params.verifiedDeposits || 0);
    if (deposited.lt(required)) {
      const ruleText =
        params.dayOfMonth <= params.earlyMonthDays
          ? `মাসের ১-${params.earlyMonthDays} তারিখের মধ্যে ন্যূনতম ${pct}% (৳${required.toFixed(2)}) জমা থাকা আবশ্যক`
          : `১০ তারিখের পর সম্পূর্ণ বাজেট ১০০% (৳${required.toFixed(2)}) জমা থাকা আবশ্যক`;
      throw new BadRequestException(
        `${ruleText}। আপনার বর্তমান ভেরিফাইড ডিপোজিট: ৳${deposited.toFixed(2)}`,
      );
    }
  }
}

@Injectable()
export class MealsService {
  constructor(
    private prisma: PrismaService,
    private events: EventsGateway,
  ) {}

  private parseUtcDate(dateStr: string): Date {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) throw new BadRequestException('Invalid date format (expected YYYY-MM-DD)');
    return new Date(Date.UTC(y, m - 1, d));
  }

  async getDailyMeals(messId: string, dateStr: string) {
    const date = this.parseUtcDate(dateStr);
    const [settings, members, meals] = await Promise.all([
      this.prisma.mealSetting.findUnique({ where: { messId } }),
      this.prisma.messMember.findMany({
        where: { messId, status: 'ACTIVE' },
        include: {
          user: { select: { id: true, fullName: true, fullNameBn: true, phone: true } },
          seat: { include: { room: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.meal.findMany({
        where: { messId, date },
      }),
    ]);

    const mealMap = new Map(meals.map((m) => [m.memberId, m]));
    const rows = members.map((member) => {
      const meal = mealMap.get(member.id);
      return {
        memberId: member.id,
        userId: member.userId,
        fullName: member.user.fullName,
        fullNameBn: member.user.fullNameBn,
        role: member.role,
        roomNo: member.seat?.room?.roomNo ?? null,
        breakfast: meal?.breakfast ?? false,
        lunch: meal?.lunch ?? false,
        dinner: meal?.dinner ?? false,
        guestBreakfast: meal?.guestBreakfast ?? 0,
        guestLunch: meal?.guestLunch ?? 0,
        guestDinner: meal?.guestDinner ?? 0,
        totalUnits: meal?.totalUnits?.toString() ?? '0.00',
        isLocked: meal?.isLocked ?? false,
      };
    });

    const summary = rows.reduce(
      (acc, r) => {
        if (r.breakfast) acc.breakfast += 1;
        if (r.lunch) acc.lunch += 1;
        if (r.dinner) acc.dinner += 1;
        acc.guest += r.guestBreakfast + r.guestLunch + r.guestDinner;
        acc.totalUnits += Number(r.totalUnits);
        return acc;
      },
      { breakfast: 0, lunch: 0, dinner: 0, guest: 0, totalUnits: 0 },
    );

    return { date: dateStr, settings, summary, rows };
  }

  async toggleOwnMeal(
    messId: string,
    userId: string,
    dto: {
      date: string;
      breakfast?: boolean;
      lunch?: boolean;
      dinner?: boolean;
      guestBreakfast?: number;
      guestLunch?: number;
      guestDinner?: number;
    },
  ) {
    const member = await this.prisma.messMember.findUnique({
      where: { messId_userId: { messId, userId } },
    });
    if (!member || member.status !== 'ACTIVE') {
      throw new ForbiddenException('Active mess membership required');
    }

    const date = this.parseUtcDate(dto.date);
    const billingMonth = getDhakaBillingMonth(date);
    const statement = await this.prisma.monthlyStatement.findUnique({
      where: { messId_billingMonth: { messId, billingMonth } },
    });
    if (statement && statement.status === 'CLOSED') {
      throw new BadRequestException('This billing month is closed and locked');
    }

    const existing = await this.prisma.meal.findUnique({
      where: { messId_memberId_date: { messId, memberId: member.id, date } },
    });
    if (existing?.isLocked) {
      throw new BadRequestException('Meal record is locked');
    }

    const settings = await this.prisma.mealSetting.findUnique({ where: { messId } });
    const breakfast = dto.breakfast ?? existing?.breakfast ?? false;
    const lunch = dto.lunch ?? existing?.lunch ?? false;
    const dinner = dto.dinner ?? existing?.dinner ?? false;

    const isTurningOn =
      (dto.breakfast === true && !existing?.breakfast) ||
      (dto.lunch === true && !existing?.lunch) ||
      (dto.dinner === true && !existing?.dinner);

    if (isTurningOn) {
      const deposits = await this.prisma.deposit.findMany({
        where: { messId, memberId: member.id, billingMonth, status: 'VERIFIED' },
      });
      const verifiedSum = deposits.reduce(
        (acc, d) => acc.plus(d.amount.toString()),
        new Decimal(0),
      );
      const dhakaNow = getDhakaNowInfo();
      validateMealToggleRules({
        targetDateISO: dto.date,
        todayISO: dhakaNow.todayISO,
        tomorrowISO: dhakaNow.tomorrowISO,
        nowHHMM: dhakaNow.nowHHMM,
        cutoffTime: settings?.nextDayCutoffTime || '22:00',
        dayOfMonth: dhakaNow.dayOfMonth,
        earlyMonthDays: settings?.earlyMonthDays ?? 10,
        earlyMonthDepositPct: settings?.earlyMonthDepositPct ?? 20,
        fixedMonthlyBudget: settings?.fixedMonthlyBudget?.toString() ?? '3000.00',
        verifiedDeposits: verifiedSum,
        isTurningOn: true,
      });
    }
    const guestBreakfast = dto.guestBreakfast ?? existing?.guestBreakfast ?? 0;
    const guestLunch = dto.guestLunch ?? existing?.guestLunch ?? 0;
    const guestDinner = dto.guestDinner ?? existing?.guestDinner ?? 0;

    const totalUnits = calculateDailyMealUnits({
      breakfast,
      lunch,
      dinner,
      guestBreakfast,
      guestLunch,
      guestDinner,
      breakfastWeight: settings?.breakfastWeight?.toString() ?? '0.50',
      lunchWeight: settings?.lunchWeight?.toString() ?? '1.00',
      dinnerWeight: settings?.dinnerWeight?.toString() ?? '1.00',
    });

    const saved = await this.prisma.meal.upsert({
      where: { messId_memberId_date: { messId, memberId: member.id, date } },
      update: { breakfast, lunch, dinner, guestBreakfast, guestLunch, guestDinner, totalUnits },
      create: {
        messId,
        memberId: member.id,
        date,
        breakfast,
        lunch,
        dinner,
        guestBreakfast,
        guestLunch,
        guestDinner,
        totalUnits,
      },
    });

    this.events.emitToMess(messId, 'meal:updated', { date: dto.date, memberId: member.id, meal: saved });
    return saved;
  }

  async managerCorrectMeal(
    messId: string,
    actorId: string,
    memberId: string,
    dto: {
      date: string;
      breakfast: boolean;
      lunch: boolean;
      dinner: boolean;
      guestBreakfast?: number;
      guestLunch?: number;
      guestDinner?: number;
      reason: string;
    },
  ) {
    if (!dto.reason || dto.reason.trim().length < 3) {
      throw new BadRequestException('A correction reason is required for audit trail');
    }

    const member = await this.prisma.messMember.findFirst({ where: { id: memberId, messId } });
    if (!member) throw new NotFoundException('Member not found');

    const date = this.parseUtcDate(dto.date);
    const settings = await this.prisma.mealSetting.findUnique({ where: { messId } });

    const totalUnits = calculateDailyMealUnits({
      breakfast: dto.breakfast,
      lunch: dto.lunch,
      dinner: dto.dinner,
      guestBreakfast: dto.guestBreakfast ?? 0,
      guestLunch: dto.guestLunch ?? 0,
      guestDinner: dto.guestDinner ?? 0,
      breakfastWeight: settings?.breakfastWeight?.toString() ?? '0.50',
      lunchWeight: settings?.lunchWeight?.toString() ?? '1.00',
      dinnerWeight: settings?.dinnerWeight?.toString() ?? '1.00',
    });

    const saved = await this.prisma.$transaction(async (tx) => {
      const prev = await tx.meal.findUnique({
        where: { messId_memberId_date: { messId, memberId, date } },
      });

      const updated = await tx.meal.upsert({
        where: { messId_memberId_date: { messId, memberId, date } },
        update: {
          breakfast: dto.breakfast,
          lunch: dto.lunch,
          dinner: dto.dinner,
          guestBreakfast: dto.guestBreakfast ?? 0,
          guestLunch: dto.guestLunch ?? 0,
          guestDinner: dto.guestDinner ?? 0,
          totalUnits,
        },
        create: {
          messId,
          memberId,
          date,
          breakfast: dto.breakfast,
          lunch: dto.lunch,
          dinner: dto.dinner,
          guestBreakfast: dto.guestBreakfast ?? 0,
          guestLunch: dto.guestLunch ?? 0,
          guestDinner: dto.guestDinner ?? 0,
          totalUnits,
        },
      });

      await tx.mealCorrection.create({
        data: {
          messId,
          mealId: updated.id,
          correctedById: actorId,
          previousValues: prev
            ? {
                breakfast: prev.breakfast,
                lunch: prev.lunch,
                dinner: prev.dinner,
                totalUnits: prev.totalUnits.toString(),
              }
            : {},
          newValues: {
            breakfast: updated.breakfast,
            lunch: updated.lunch,
            dinner: updated.dinner,
            totalUnits: updated.totalUnits.toString(),
          },
          reason: dto.reason,
        },
      });

      return updated;
    });

    this.events.emitToMess(messId, 'meal:updated', { date: dto.date, memberId, meal: saved });
    return saved;
  }

  async getCorrections(messId: string) {
    return this.prisma.mealCorrection.findMany({
      where: { messId },
      include: {
        correctedBy: { select: { fullName: true, fullNameBn: true } },
        meal: {
          include: {
            member: { include: { user: { select: { fullName: true, fullNameBn: true } } } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }
}
