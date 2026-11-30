import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateDailyMealUnits, calculateMonthlyAccounting } from './accounting';

describe('Accounting Engine', () => {
  it('computes meal rate, meal cost, and closing balance accurately', () => {
    const result = calculateMonthlyAccounting({
      totalFoodExpense: '15000.00',
      totalSharedExpense: '3000.00',
      sharedExpenseMode: 'EQUAL',
      members: [
        { memberId: 'm1', totalMeals: '40.00', totalDeposits: '3000.00' },
        { memberId: 'm2', totalMeals: '110.00', totalDeposits: '5000.00' },
        { memberId: 'm3', totalMeals: '150.00', totalDeposits: '9000.00' },
      ],
    });

    assert.equal(result.totalMeals, '300.00');
    assert.equal(result.mealRate, '50.0000');

    const m1 = result.members[0];
    assert.equal(m1.mealCost, '2000.00');
    assert.equal(m1.sharedExpenseShare, '1000.00');
    assert.equal(m1.closingBalance, '0.00');

    const m2 = result.members[1];
    assert.equal(m2.mealCost, '5500.00');
    assert.equal(m2.sharedExpenseShare, '1000.00');
    assert.equal(m2.closingBalance, '-1500.00');
  });

  it('handles zero-meal situations safely without NaN or Infinity', () => {
    const result = calculateMonthlyAccounting({
      totalFoodExpense: '5000.00',
      totalSharedExpense: '1000.00',
      sharedExpenseMode: 'BY_MEALS',
      members: [
        { memberId: 'm1', totalMeals: '0', totalDeposits: '1000.00' },
        { memberId: 'm2', totalMeals: '0', totalDeposits: '500.00' },
      ],
    });

    assert.equal(result.mealRate, '0.0000');
    assert.equal(result.members[0].mealCost, '0.00');
    assert.equal(result.members[0].sharedExpenseShare, '500.00');
    assert.equal(result.members[0].closingBalance, '500.00');
  });

  it('computes daily meal units with half-weight breakfast and guest meals', () => {
    const units = calculateDailyMealUnits({
      breakfast: true,
      lunch: true,
      dinner: false,
      guestBreakfast: 0,
      guestLunch: 2,
      guestDinner: 1,
      breakfastWeight: '0.50',
      lunchWeight: '1.00',
      dinnerWeight: '1.00',
    });
    assert.equal(units, '4.50');
  });
});
