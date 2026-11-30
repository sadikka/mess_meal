import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import Decimal from 'decimal.js';
import { PrismaService } from '../prisma/prisma.service';
import { EventsGateway } from '../events/events.gateway';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class BazarService {
  constructor(
    private prisma: PrismaService,
    private events: EventsGateway,
    private notifications: NotificationsService,
  ) {}

  async listCategories(messId: string) {
    return this.prisma.expenseCategory.findMany({
      where: { OR: [{ messId: null }, { messId }] },
      orderBy: [{ isFoodExpense: 'desc' }, { name: 'asc' }],
    });
  }

  async listExpenses(messId: string, billingMonth?: string, categoryId?: string) {
    return this.prisma.marketExpense.findMany({
      where: {
        messId,
        ...(billingMonth ? { billingMonth } : {}),
        ...(categoryId ? { categoryId } : {}),
      },
      include: {
        category: true,
        buyer: { include: { user: { select: { id: true, fullName: true, fullNameBn: true } } } },
        items: true,
      },
      orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async createExpense(
    messId: string,
    actorId: string,
    dto: {
      buyerId: string;
      categoryId: string;
      title: string;
      expenseDate: string;
      totalAmount?: string;
      receiptUrl?: string;
      notes?: string;
      items?: { itemName: string; quantity: string; unit: string; unitPrice: string }[];
    },
  ) {
    const category = await this.prisma.expenseCategory.findUnique({
      where: { id: dto.categoryId },
    });
    if (!category) throw new NotFoundException('Expense category not found');

    const buyer = await this.prisma.messMember.findFirst({
      where: { id: dto.buyerId, messId, status: 'ACTIVE' },
    });
    if (!buyer) throw new BadRequestException('Invalid buyer member');

    const [y, m, d] = dto.expenseDate.split('-').map(Number);
    if (!y || !m || !d) throw new BadRequestException('Invalid expenseDate (YYYY-MM-DD)');
    const expenseDate = new Date(Date.UTC(y, m - 1, d));
    const billingMonth = `${y}-${String(m).padStart(2, '0')}`;

    const statement = await this.prisma.monthlyStatement.findUnique({
      where: { messId_billingMonth: { messId, billingMonth } },
    });
    if (statement && statement.status === 'CLOSED') {
      throw new BadRequestException('Cannot add expenses to a closed billing month');
    }

    let computedTotal = new Decimal(dto.totalAmount || 0);
    const itemsData = (dto.items || []).map((item) => {
      const qty = new Decimal(item.quantity);
      const price = new Decimal(item.unitPrice);
      const total = qty.mul(price).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
      return {
        itemName: item.itemName,
        quantity: qty.toFixed(3),
        unit: item.unit || 'kg',
        unitPrice: price.toFixed(2),
        totalPrice: total.toFixed(2),
      };
    });

    if (itemsData.length > 0) {
      computedTotal = itemsData.reduce(
        (sum, item) => sum.plus(new Decimal(item.totalPrice)),
        new Decimal(0),
      );
    }

    if (computedTotal.lte(0)) {
      throw new BadRequestException('Expense total must be greater than 0');
    }

    const expense = await this.prisma.$transaction(async (tx) => {
      const created = await tx.marketExpense.create({
        data: {
          messId,
          buyerId: dto.buyerId,
          categoryId: dto.categoryId,
          title: dto.title,
          totalAmount: computedTotal.toFixed(2),
          expenseDate,
          billingMonth,
          isFoodExpense: category.isFoodExpense,
          receiptUrl: dto.receiptUrl,
          notes: dto.notes,
          ...(itemsData.length > 0 ? { items: { create: itemsData } } : {}),
        },
        include: {
          category: true,
          buyer: { include: { user: { select: { fullName: true, fullNameBn: true } } } },
          items: true,
        },
      });

      await tx.financialTransaction.create({
        data: {
          messId,
          type: category.isFoodExpense ? 'MEAL_EXPENSE' : 'SHARED_EXPENSE',
          direction: 'DEBIT',
          amount: computedTotal.toFixed(2),
          billingMonth,
          referenceType: 'MARKET_EXPENSE',
          referenceId: created.id,
          description: dto.title,
          createdById: actorId,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: actorId,
          messId,
          action: 'CREATE_EXPENSE',
          entityType: 'MarketExpense',
          entityId: created.id,
          metadata: { title: dto.title, amount: computedTotal.toFixed(2) },
        },
      });

      return created;
    });

    this.events.emitToMess(messId, 'bazar:created', expense);
    return expense;
  }

  async reverseExpense(messId: string, expenseId: string, actorId: string, reason: string) {
    const existing = await this.prisma.marketExpense.findFirst({
      where: { id: expenseId, messId },
    });
    if (!existing) throw new NotFoundException('Expense not found');
    if (existing.isReversed) throw new BadRequestException('Expense is already reversed');

    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.marketExpense.update({
        where: { id: expenseId },
        data: { isReversed: true },
      });

      await tx.financialTransaction.create({
        data: {
          messId,
          type: 'REVERSAL',
          direction: 'CREDIT',
          amount: existing.totalAmount,
          billingMonth: existing.billingMonth,
          referenceType: 'MARKET_EXPENSE',
          referenceId: existing.id,
          description: `Reversal: ${existing.title} (${reason})`,
          createdById: actorId,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: actorId,
          messId,
          action: 'REVERSE_EXPENSE',
          entityType: 'MarketExpense',
          entityId: expenseId,
          metadata: { reason, amount: existing.totalAmount.toString() },
        },
      });

      return updated;
    });

    this.events.emitToMess(messId, 'bazar:reversed', result);
    return result;
  }

  async listInventory(messId: string) {
    return this.prisma.inventoryItem.findMany({
      where: { messId },
      orderBy: { name: 'asc' },
    });
  }

  async upsertInventoryItem(
    messId: string,
    actorId: string,
    dto: { id?: string; name: string; category?: string; quantity: string; unit: string; minThreshold?: string },
  ) {
    if (dto.id) {
      return this.prisma.inventoryItem.update({
        where: { id: dto.id },
        data: {
          name: dto.name,
          category: dto.category || 'Grocery',
          quantity: dto.quantity,
          unit: dto.unit,
          minThreshold: dto.minThreshold || '1.000',
          lastUpdatedById: actorId,
        },
      });
    }
    return this.prisma.inventoryItem.create({
      data: {
        messId,
        name: dto.name,
        category: dto.category || 'Grocery',
        quantity: dto.quantity,
        unit: dto.unit,
        minThreshold: dto.minThreshold || '1.000',
        lastUpdatedById: actorId,
      },
    });
  }

  async listSchedules(messId: string) {
    return this.prisma.bazarSchedule.findMany({
      where: { messId },
      include: {
        member: { include: { user: { select: { id: true, fullName: true, fullNameBn: true, phone: true } } } },
      },
      orderBy: { scheduledDate: 'asc' },
    });
  }

  async createSchedule(
    messId: string,
    dto: {
      memberId: string;
      scheduledDate: string;
      notes?: string;
      plannedItems?: { itemName: string; quantity: string; unit: string; estimatedPrice: string }[];
    },
  ) {
    const member = await this.prisma.messMember.findFirst({
      where: { id: dto.memberId, messId, status: 'ACTIVE' },
    });
    if (!member) throw new BadRequestException('Invalid active member');

    const [y, m, d] = dto.scheduledDate.split('-').map(Number);
    if (!y || !m || !d) throw new BadRequestException('Invalid date (YYYY-MM-DD)');
    const scheduledDate = new Date(Date.UTC(y, m - 1, d));

    const schedule = await this.prisma.bazarSchedule.upsert({
      where: {
        messId_memberId_scheduledDate: { messId, memberId: dto.memberId, scheduledDate },
      },
      update: {
        status: 'SCHEDULED',
        notes: dto.notes,
        ...(dto.plannedItems ? { plannedItems: dto.plannedItems as any } : {}),
      },
      create: {
        messId,
        memberId: dto.memberId,
        scheduledDate,
        notes: dto.notes,
        ...(dto.plannedItems ? { plannedItems: dto.plannedItems as any } : {}),
      },
      include: {
        member: { include: { user: { select: { id: true, fullName: true, fullNameBn: true, phone: true } } } },
      },
    });

    await this.notifications.dispatchBazarReminders(messId);
    this.events.emitToMess(messId, 'bazar:scheduleUpdated', schedule);
    return schedule;
  }

  async updateScheduleStatus(
    messId: string,
    scheduleId: string,
    status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED',
  ) {
    const existing = await this.prisma.bazarSchedule.findFirst({
      where: { id: scheduleId, messId },
    });
    if (!existing) throw new NotFoundException('Schedule not found');

    const updated = await this.prisma.bazarSchedule.update({
      where: { id: scheduleId },
      data: { status },
    });
    this.events.emitToMess(messId, 'bazar:scheduleUpdated', updated);
    return updated;
  }
}
