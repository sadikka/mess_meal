import Decimal from 'decimal.js';
import type { SharedExpenseMode } from '@smart-mess/types';

Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

export interface MemberAccountingInput {
  memberId: string;
  totalMeals: Decimal.Value;
  totalDeposits: Decimal.Value;
  otherCredits?: Decimal.Value;
  otherCharges?: Decimal.Value;
}

export interface MessAccountingInput {
  totalFoodExpense: Decimal.Value;
  totalSharedExpense: Decimal.Value;
  sharedExpenseMode: SharedExpenseMode;
  members: MemberAccountingInput[];
}

export interface MemberAccountingResult {
  memberId: string;
  totalMeals: string;
  mealCost: string;
  sharedExpenseShare: string;
  totalDeposits: string;
  otherCredits: string;
  otherCharges: string;
  closingBalance: string;
}

export interface MessAccountingResult {
  totalFoodExpense: string;
  totalSharedExpense: string;
  totalMeals: string;
  mealRate: string;
  totalDeposits: string;
  members: MemberAccountingResult[];
}

/**
 * Decimal-safe accounting engine for Smart Mess.
 * - Never uses JS floating point arithmetic for authoritative money values.
 * - Handles zero-meal and zero-member edge cases without division by zero.
 * - Keeps food expenses separate from shared utility/other expenses.
 */
export function calculateMonthlyAccounting(input: MessAccountingInput): MessAccountingResult {
  const totalFoodExpense = new Decimal(input.totalFoodExpense || 0);
  const totalSharedExpense = new Decimal(input.totalSharedExpense || 0);

  let totalMeals = new Decimal(0);
  let totalDeposits = new Decimal(0);

  for (const m of input.members) {
    totalMeals = totalMeals.plus(new Decimal(m.totalMeals || 0));
    totalDeposits = totalDeposits.plus(new Decimal(m.totalDeposits || 0));
  }

  // Meal Rate = Total Food Expenses / Total Consumed Meals (0 if no meals consumed)
  const mealRate = totalMeals.gt(0)
    ? totalFoodExpense.div(totalMeals)
    : new Decimal(0);

  const memberCount = input.members.length;
  const equalSharedShare =
    memberCount > 0 ? totalSharedExpense.div(memberCount) : new Decimal(0);

  const members: MemberAccountingResult[] = input.members.map((m) => {
    const memberMeals = new Decimal(m.totalMeals || 0);
    const memberDeposits = new Decimal(m.totalDeposits || 0);
    const otherCredits = new Decimal(m.otherCredits || 0);
    const otherCharges = new Decimal(m.otherCharges || 0);

    const mealCost = memberMeals.mul(mealRate).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

    let sharedShare = new Decimal(0);
    if (totalSharedExpense.gt(0)) {
      if (input.sharedExpenseMode === 'BY_MEALS' && totalMeals.gt(0)) {
        sharedShare = totalSharedExpense
          .mul(memberMeals)
          .div(totalMeals)
          .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
      } else {
        sharedShare = equalSharedShare.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
      }
    }

    const closingBalance = memberDeposits
      .plus(otherCredits)
      .minus(mealCost)
      .minus(sharedShare)
      .minus(otherCharges)
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

    return {
      memberId: m.memberId,
      totalMeals: memberMeals.toFixed(2),
      mealCost: mealCost.toFixed(2),
      sharedExpenseShare: sharedShare.toFixed(2),
      totalDeposits: memberDeposits.toFixed(2),
      otherCredits: otherCredits.toFixed(2),
      otherCharges: otherCharges.toFixed(2),
      closingBalance: closingBalance.toFixed(2),
    };
  });

  return {
    totalFoodExpense: totalFoodExpense.toFixed(2),
    totalSharedExpense: totalSharedExpense.toFixed(2),
    totalMeals: totalMeals.toFixed(2),
    mealRate: mealRate.toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toFixed(4),
    totalDeposits: totalDeposits.toFixed(2),
    members,
  };
}

/**
 * Computes total meal units for a single daily meal record using mess weights.
 */
export function calculateDailyMealUnits(params: {
  breakfast: boolean;
  lunch: boolean;
  dinner: boolean;
  guestBreakfast?: number;
  guestLunch?: number;
  guestDinner?: number;
  breakfastWeight: Decimal.Value;
  lunchWeight: Decimal.Value;
  dinnerWeight: Decimal.Value;
}): string {
  const bw = new Decimal(params.breakfastWeight);
  const lw = new Decimal(params.lunchWeight);
  const dw = new Decimal(params.dinnerWeight);

  let total = new Decimal(0);
  if (params.breakfast) total = total.plus(bw);
  if (params.lunch) total = total.plus(lw);
  if (params.dinner) total = total.plus(dw);

  if (params.guestBreakfast && params.guestBreakfast > 0) {
    total = total.plus(bw.mul(params.guestBreakfast));
  }
  if (params.guestLunch && params.guestLunch > 0) {
    total = total.plus(lw.mul(params.guestLunch));
  }
  if (params.guestDinner && params.guestDinner > 0) {
    total = total.plus(dw.mul(params.guestDinner));
  }

  return total.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}
