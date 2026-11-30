import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import Decimal from 'decimal.js';
import { calculateMonthlyAccounting, getDhakaBillingMonth } from '@smart-mess/shared';
import { PrismaService } from '../prisma/prisma.service';
import { EventsGateway } from '../events/events.gateway';

@Injectable()
export class AccountingService {
  constructor(
    private prisma: PrismaService,
    private events: EventsGateway,
  ) {}

  private monthDateRange(billingMonth: string) {
    const [y, m] = billingMonth.split('-').map(Number);
    if (!y || !m) throw new BadRequestException('Invalid billingMonth (expected YYYY-MM)');
    const start = new Date(Date.UTC(y, m - 1, 1));
    const end = new Date(Date.UTC(y, m, 0));
    return { start, end };
  }

  async getMonthlySummary(messId: string, billingMonth = getDhakaBillingMonth()) {
    const { start, end } = this.monthDateRange(billingMonth);

    const [mess, settings, statement, members, meals, expenses, deposits, adjustments] =
      await Promise.all([
        this.prisma.mess.findUnique({ where: { id: messId } }),
        this.prisma.mealSetting.findUnique({ where: { messId } }),
        this.prisma.monthlyStatement.findUnique({
          where: { messId_billingMonth: { messId, billingMonth } },
          include: { memberSnapshots: true },
        }),
        this.prisma.messMember.findMany({
          where: { messId, status: 'ACTIVE' },
          include: {
            user: { select: { id: true, fullName: true, fullNameBn: true, phone: true } },
          },
          orderBy: { createdAt: 'asc' },
        }),
        this.prisma.meal.findMany({
          where: { messId, date: { gte: start, lte: end } },
        }),
        this.prisma.marketExpense.findMany({
          where: { messId, billingMonth, isReversed: false },
        }),
        this.prisma.deposit.findMany({
          where: { messId, billingMonth, status: 'VERIFIED' },
        }),
        this.prisma.financialTransaction.findMany({
          where: { messId, billingMonth, type: 'ADJUSTMENT' },
        }),
      ]);

    if (!mess) throw new NotFoundException('Mess not found');

    let totalFoodExpense = new Decimal(0);
    let totalSharedExpense = new Decimal(0);
    for (const e of expenses) {
      if (e.isFoodExpense) totalFoodExpense = totalFoodExpense.plus(e.totalAmount.toString());
      else totalSharedExpense = totalSharedExpense.plus(e.totalAmount.toString());
    }

    const mealByMember = new Map<string, Decimal>();
    for (const m of meals) {
      const prev = mealByMember.get(m.memberId) || new Decimal(0);
      mealByMember.set(m.memberId, prev.plus(m.totalUnits.toString()));
    }

    const depositByMember = new Map<string, Decimal>();
    for (const d of deposits) {
      const prev = depositByMember.get(d.memberId) || new Decimal(0);
      depositByMember.set(d.memberId, prev.plus(d.amount.toString()));
    }

    const creditsByMember = new Map<string, Decimal>();
    const chargesByMember = new Map<string, Decimal>();
    for (const adj of adjustments) {
      if (!adj.memberId) continue;
      if (adj.direction === 'CREDIT') {
        creditsByMember.set(
          adj.memberId,
          (creditsByMember.get(adj.memberId) || new Decimal(0)).plus(adj.amount.toString()),
        );
      } else {
        chargesByMember.set(
          adj.memberId,
          (chargesByMember.get(adj.memberId) || new Decimal(0)).plus(adj.amount.toString()),
        );
      }
    }

    const calc = calculateMonthlyAccounting({
      totalFoodExpense: totalFoodExpense.toFixed(2),
      totalSharedExpense: totalSharedExpense.toFixed(2),
      sharedExpenseMode: (settings?.sharedExpenseMode as 'EQUAL' | 'BY_MEALS') || 'EQUAL',
      members: members.map((m) => ({
        memberId: m.id,
        totalMeals: (mealByMember.get(m.id) || new Decimal(0)).toFixed(2),
        totalDeposits: (depositByMember.get(m.id) || new Decimal(0)).toFixed(2),
        otherCredits: (creditsByMember.get(m.id) || new Decimal(0)).toFixed(2),
        otherCharges: (chargesByMember.get(m.id) || new Decimal(0)).toFixed(2),
      })),
    });

    const memberInfoMap = new Map(members.map((m) => [m.id, m]));
    return {
      messId,
      billingMonth,
      status: statement?.status || 'OPEN',
      closedAt: statement?.closedAt || null,
      ...calc,
      members: calc.members.map((cm) => {
        const info = memberInfoMap.get(cm.memberId)!;
        return {
          ...cm,
          userId: info.userId,
          fullName: info.user.fullName,
          fullNameBn: info.user.fullNameBn,
          phone: info.user.phone,
          role: info.role,
        };
      }),
    };
  }

  async listDeposits(messId: string, billingMonth?: string) {
    return this.prisma.deposit.findMany({
      where: { messId, ...(billingMonth ? { billingMonth } : {}) },
      include: {
        member: { include: { user: { select: { id: true, fullName: true, fullNameBn: true } } } },
        verifiedBy: { select: { fullName: true, fullNameBn: true } },
      },
      orderBy: [{ depositDate: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async createDeposit(
    messId: string,
    userId: string,
    dto: {
      memberId?: string;
      amount: string;
      depositDate: string;
      paymentMethod: 'CASH' | 'BKASH' | 'NAGAD' | 'ROCKET' | 'BANK';
      transactionRef?: string;
      notes?: string;
      autoVerify?: boolean;
    },
  ) {
    const actorMembership = await this.prisma.messMember.findUnique({
      where: { messId_userId: { messId, userId } },
    });
    if (!actorMembership || actorMembership.status !== 'ACTIVE') {
      throw new ForbiddenException('Active membership required');
    }

    const targetMemberId = dto.memberId || actorMembership.id;
    const isManager = actorMembership.role === 'MESS_MANAGER';
    const shouldVerify = isManager && dto.autoVerify !== false;

    const amount = new Decimal(dto.amount);
    if (amount.lte(0)) throw new BadRequestException('Amount must be positive');

    const [y, m, d] = dto.depositDate.split('-').map(Number);
    const depositDate = new Date(Date.UTC(y, m - 1, d));
    const billingMonth = `${y}-${String(m).padStart(2, '0')}`;

    const deposit = await this.prisma.$transaction(async (tx) => {
      const created = await tx.deposit.create({
        data: {
          messId,
          memberId: targetMemberId,
          amount: amount.toFixed(2),
          depositDate,
          billingMonth,
          paymentMethod: dto.paymentMethod,
          transactionRef: dto.transactionRef,
          status: shouldVerify ? 'VERIFIED' : 'PENDING',
          verifiedById: shouldVerify ? userId : null,
          verifiedAt: shouldVerify ? new Date() : null,
          notes: dto.notes,
        },
        include: {
          member: { include: { user: { select: { fullName: true, fullNameBn: true } } } },
        },
      });

      if (shouldVerify) {
        await tx.financialTransaction.create({
          data: {
            messId,
            memberId: targetMemberId,
            type: 'DEPOSIT',
            direction: 'CREDIT',
            amount: amount.toFixed(2),
            billingMonth,
            referenceType: 'DEPOSIT',
            referenceId: created.id,
            description: `Deposit via ${dto.paymentMethod}${dto.transactionRef ? ` (${dto.transactionRef})` : ''}`,
            createdById: userId,
          },
        });
      }

      return created;
    });

    this.events.emitToMess(messId, 'deposit:updated', deposit);
    return deposit;
  }

  async verifyDeposit(
    messId: string,
    depositId: string,
    actorId: string,
    status: 'VERIFIED' | 'REJECTED',
  ) {
    const existing = await this.prisma.deposit.findFirst({
      where: { id: depositId, messId },
    });
    if (!existing) throw new NotFoundException('Deposit not found');
    if (existing.status !== 'PENDING') {
      throw new BadRequestException(`Deposit already ${existing.status}`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const dep = await tx.deposit.update({
        where: { id: depositId },
        data: {
          status,
          verifiedById: actorId,
          verifiedAt: new Date(),
        },
      });

      if (status === 'VERIFIED') {
        await tx.financialTransaction.create({
          data: {
            messId,
            memberId: existing.memberId,
            type: 'DEPOSIT',
            direction: 'CREDIT',
            amount: existing.amount,
            billingMonth: existing.billingMonth,
            referenceType: 'DEPOSIT',
            referenceId: existing.id,
            description: `Verified ${existing.paymentMethod} deposit`,
            createdById: actorId,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          userId: actorId,
          messId,
          action: `DEPOSIT_${status}`,
          entityType: 'Deposit',
          entityId: depositId,
        },
      });

      return dep;
    });

    this.events.emitToMess(messId, 'deposit:updated', updated);
    return updated;
  }

  async closeMonth(messId: string, billingMonth: string, actorId: string, notes?: string) {
    const existing = await this.prisma.monthlyStatement.findUnique({
      where: { messId_billingMonth: { messId, billingMonth } },
    });
    if (existing?.status === 'CLOSED') {
      throw new BadRequestException('Billing month is already closed');
    }

    const summary = await this.getMonthlySummary(messId, billingMonth);
    const { start, end } = this.monthDateRange(billingMonth);

    const statement = await this.prisma.$transaction(async (tx) => {
      const stmt = await tx.monthlyStatement.upsert({
        where: { messId_billingMonth: { messId, billingMonth } },
        update: {
          status: 'CLOSED',
          totalFoodExpense: summary.totalFoodExpense,
          totalSharedExpense: summary.totalSharedExpense,
          totalMeals: summary.totalMeals,
          mealRate: summary.mealRate,
          totalDeposits: summary.totalDeposits,
          closedById: actorId,
          closedAt: new Date(),
          notes,
        },
        create: {
          messId,
          billingMonth,
          status: 'CLOSED',
          totalFoodExpense: summary.totalFoodExpense,
          totalSharedExpense: summary.totalSharedExpense,
          totalMeals: summary.totalMeals,
          mealRate: summary.mealRate,
          totalDeposits: summary.totalDeposits,
          closedById: actorId,
          closedAt: new Date(),
          notes,
        },
      });

      await tx.memberMonthlySnapshot.deleteMany({ where: { statementId: stmt.id } });
      if (summary.members.length > 0) {
        await tx.memberMonthlySnapshot.createMany({
          data: summary.members.map((m) => ({
            statementId: stmt.id,
            messId,
            memberId: m.memberId,
            totalMeals: m.totalMeals,
            mealCost: m.mealCost,
            sharedExpenseShare: m.sharedExpenseShare,
            totalDeposits: m.totalDeposits,
            otherCredits: m.otherCredits,
            otherCharges: m.otherCharges,
            closingBalance: m.closingBalance,
          })),
        });
      }

      // Lock all meals in the closed billing month
      await tx.meal.updateMany({
        where: { messId, date: { gte: start, lte: end } },
        data: { isLocked: true },
      });

      await tx.auditLog.create({
        data: {
          userId: actorId,
          messId,
          action: 'CLOSE_MONTH',
          entityType: 'MonthlyStatement',
          entityId: stmt.id,
          metadata: { billingMonth, mealRate: summary.mealRate },
        },
      });

      return stmt;
    });

    this.events.emitToMess(messId, 'statement:closed', statement);
    return statement;
  }

  async postAdjustment(
    messId: string,
    actorId: string,
    dto: {
      memberId: string;
      billingMonth: string;
      direction: 'CREDIT' | 'DEBIT';
      amount: string;
      description: string;
    },
  ) {
    const amount = new Decimal(dto.amount);
    if (amount.lte(0)) throw new BadRequestException('Amount must be positive');

    const txn = await this.prisma.$transaction(async (tx) => {
      const created = await tx.financialTransaction.create({
        data: {
          messId,
          memberId: dto.memberId,
          type: 'ADJUSTMENT',
          direction: dto.direction,
          amount: amount.toFixed(2),
          billingMonth: dto.billingMonth,
          referenceType: 'STATEMENT_ADJUSTMENT',
          referenceId: dto.memberId,
          description: dto.description,
          createdById: actorId,
        },
      });

      await tx.monthlyStatement.updateMany({
        where: { messId, billingMonth: dto.billingMonth, status: 'CLOSED' },
        data: { status: 'ADJUSTED' },
      });

      return created;
    });

    this.events.emitToMess(messId, 'accounting:adjusted', txn);
    return txn;
  }

  async getTransactions(messId: string, billingMonth?: string) {
    return this.prisma.financialTransaction.findMany({
      where: { messId, ...(billingMonth ? { billingMonth } : {}) },
      include: {
        member: { include: { user: { select: { fullName: true, fullNameBn: true } } } },
        createdBy: { select: { fullName: true, fullNameBn: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async getMemberLedger(messId: string, userId: string, billingMonth = getDhakaBillingMonth()) {
    const member = await this.prisma.messMember.findUnique({
      where: { messId_userId: { messId, userId } },
    });
    if (!member) throw new NotFoundException('Membership not found');

    const { start, end } = this.monthDateRange(billingMonth);
    const [summary, settings, meals, expenses, schedules] = await Promise.all([
      this.getMonthlySummary(messId, billingMonth),
      this.prisma.mealSetting.findUnique({ where: { messId } }),
      this.prisma.meal.findMany({
        where: { messId, memberId: member.id, date: { gte: start, lte: end } },
        orderBy: { date: 'desc' },
      }),
      this.prisma.marketExpense.findMany({
        where: { messId, billingMonth, isReversed: false },
        include: { category: true },
      }),
      this.prisma.bazarSchedule.findMany({
        where: { messId, memberId: member.id, status: 'SCHEDULED' },
        orderBy: { scheduledDate: 'asc' },
        take: 5,
      }),
    ]);

    const mySummary = summary.members.find((m) => m.memberId === member.id);
    const rate = new Decimal(summary.mealRate || 0);

    const dailyMeals = meals.map((m) => {
      const units = new Decimal(m.totalUnits.toString());
      const cost = units.mul(rate).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
      return {
        id: m.id,
        date: m.date.toISOString().slice(0, 10),
        breakfast: m.breakfast,
        lunch: m.lunch,
        dinner: m.dinner,
        totalUnits: units.toFixed(2),
        dailyCost: cost.toFixed(2),
      };
    });

    const categoryMap = new Map<string, { name: string; nameBn?: string | null; isFood: boolean; total: Decimal }>();
    for (const e of expenses) {
      const key = e.categoryId;
      const prev = categoryMap.get(key) || {
        name: e.category.name,
        nameBn: e.category.nameBn,
        isFood: e.isFoodExpense,
        total: new Decimal(0),
      };
      prev.total = prev.total.plus(e.totalAmount.toString());
      categoryMap.set(key, prev);
    }

    return {
      billingMonth,
      mealRate: summary.mealRate,
      fixedMonthlyBudget: settings?.fixedMonthlyBudget?.toString() ?? '3000.00',
      nextDayCutoffTime: settings?.nextDayCutoffTime ?? '22:00',
      earlyMonthDays: settings?.earlyMonthDays ?? 10,
      earlyMonthDepositPct: settings?.earlyMonthDepositPct ?? 20,
      summary: mySummary,
      dailyMeals,
      expenseBreakdown: Array.from(categoryMap.values()).map((c) => ({
        name: c.name,
        nameBn: c.nameBn,
        isFood: c.isFood,
        total: c.total.toFixed(2),
      })),
      upcomingBazar: schedules,
    };
  }
}
