import { BadRequestException } from '@nestjs/common';
import { validateMealToggleRules } from './meals.service';

describe('Meal Cutoff & Budget Deposit Gate', () => {
  const base = {
    todayISO: '2026-11-05',
    tomorrowISO: '2026-11-06',
    nowHHMM: '18:00',
    cutoffTime: '22:00',
    dayOfMonth: 5,
    earlyMonthDays: 10,
    earlyMonthDepositPct: 20,
    fixedMonthlyBudget: '3000.00',
    verifiedDeposits: '600.00',
    isTurningOn: true,
  };

  it('allows turning ON tomorrow meal before 22:00 with >= 20% deposit in days 1-10', () => {
    expect(() =>
      validateMealToggleRules({ ...base, targetDateISO: '2026-11-06' }),
    ).not.toThrow();
  });

  it('blocks turning ON tomorrow meal after 22:00 cutoff', () => {
    expect(() =>
      validateMealToggleRules({
        ...base,
        targetDateISO: '2026-11-06',
        nowHHMM: '22:05',
      }),
    ).toThrow(BadRequestException);
  });

  it('blocks turning ON meal in days 1-10 if verified deposit < 20% of budget', () => {
    expect(() =>
      validateMealToggleRules({
        ...base,
        targetDateISO: '2026-11-06',
        verifiedDeposits: '500.00',
      }),
    ).toThrow(BadRequestException);
  });

  it('blocks turning ON meal after day 10 if verified deposit < 100% of budget', () => {
    expect(() =>
      validateMealToggleRules({
        ...base,
        todayISO: '2026-11-12',
        tomorrowISO: '2026-11-13',
        dayOfMonth: 12,
        targetDateISO: '2026-11-13',
        verifiedDeposits: '2000.00',
      }),
    ).toThrow(BadRequestException);
  });

  it('allows turning OFF meal regardless of cutoff or deposit', () => {
    expect(() =>
      validateMealToggleRules({
        ...base,
        targetDateISO: '2026-11-05',
        verifiedDeposits: '0.00',
        isTurningOn: false,
      }),
    ).not.toThrow();
  });
});
