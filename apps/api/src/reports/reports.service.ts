import { Injectable } from '@nestjs/common';
import { AccountingService } from '../accounting/accounting.service';
import { BazarService } from '../bazar/bazar.service';

@Injectable()
export class ReportsService {
  constructor(
    private accountingService: AccountingService,
    private bazarService: BazarService,
  ) {}

  async generateMonthlyCsv(messId: string, billingMonth: string): Promise<string> {
    const summary = await this.accountingService.getMonthlySummary(messId, billingMonth);
    const header = [
      'Member Name',
      'Phone',
      'Role',
      'Total Meals',
      'Meal Cost (BDT)',
      'Shared Expense (BDT)',
      'Total Deposits (BDT)',
      'Other Credits (BDT)',
      'Other Charges (BDT)',
      'Closing Balance (BDT)',
    ].join(',');

    const rows = summary.members.map((m) =>
      [
        `"${m.fullName}"`,
        m.phone,
        m.role,
        m.totalMeals,
        m.mealCost,
        m.sharedExpenseShare,
        m.totalDeposits,
        m.otherCredits,
        m.otherCharges,
        m.closingBalance,
      ].join(','),
    );

    const footer = [
      '',
      `Billing Month,${summary.billingMonth}`,
      `Total Food Expense,${summary.totalFoodExpense}`,
      `Total Shared Expense,${summary.totalSharedExpense}`,
      `Total Consumed Meals,${summary.totalMeals}`,
      `Meal Rate,${summary.mealRate}`,
    ];

    return [header, ...rows, ...footer].join('\n');
  }

  async generateBazarCsv(messId: string, billingMonth: string): Promise<string> {
    const expenses = await this.bazarService.listExpenses(messId, billingMonth);
    const header = 'Date,Title,Category,Buyer,Food Expense,Amount (BDT),Reversed';
    const rows = expenses.map((e) =>
      [
        e.expenseDate.toISOString().slice(0, 10),
        `"${e.title.replace(/"/g, '""')}"`,
        `"${e.category.name}"`,
        `"${e.buyer.user.fullName}"`,
        e.isFoodExpense ? 'Yes' : 'No',
        e.totalAmount.toString(),
        e.isReversed ? 'Yes' : 'No',
      ].join(','),
    );
    return [header, ...rows].join('\n');
  }
}
