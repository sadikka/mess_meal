'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { formatBDT, formatDateDDMMYYYY, getDhakaBillingMonth } from '@smart-mess/shared';
import { AppShell } from '@/components/AppShell';
import { BazarListPdfModal } from '@/components/BazarListPdfModal';
import { useAuth } from '@/providers/AppProviders';
import { apiFetch } from '@/lib/api';

function getTomorrowDhakaISO(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(tomorrow);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

export default function MemberPortalPage() {
  const { activeMessId, user, lang, t } = useAuth();
  const queryClient = useQueryClient();
  const billingMonth = getDhakaBillingMonth();
  const [selectedDate, setSelectedDate] = useState(getTomorrowDhakaISO());
  const [pdfSchedule, setPdfSchedule] = useState<any | null>(null);

  const { data: ledger } = useQuery({
    queryKey: ['my-ledger', activeMessId, billingMonth],
    queryFn: () =>
      apiFetch(`/messes/${activeMessId}/accounting/my-ledger?billingMonth=${billingMonth}`),
    enabled: !!activeMessId,
  });

  const { data: dailyMeals } = useQuery({
    queryKey: ['meals', activeMessId, selectedDate],
    queryFn: () => apiFetch(`/messes/${activeMessId}/meals?date=${selectedDate}`),
    enabled: !!activeMessId,
  });

  const myAccounting = ledger?.summary;
  const myTodayMeal = dailyMeals?.rows?.find((r: any) => r.userId === user?.id);

  const toggleMutation = useMutation({
    mutationFn: (payload: any) =>
      apiFetch(`/messes/${activeMessId}/meals/toggle`, {
        method: 'POST',
        body: JSON.stringify({ date: selectedDate, ...payload }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['meals', activeMessId, selectedDate] });
      queryClient.invalidateQueries({ queryKey: ['my-ledger', activeMessId, billingMonth] });
      toast.success(t('মিল স্ট্যাটাস আপডেট হয়েছে', 'Meal status updated'));
    },
    onError: (err: any) => toast.error(err.message),
  });

  const balance = Number(myAccounting?.closingBalance || 0);
  const budget = Number(ledger?.fixedMonthlyBudget || 3000);
  const deposited = Number(myAccounting?.totalDeposits || 0);
  const earlyDays = ledger?.earlyMonthDays ?? 10;
  const earlyPct = ledger?.earlyMonthDepositPct ?? 20;
  const dayOfMonth = Number(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', day: '2-digit' }).format(new Date()),
  );
  const requiredPct = dayOfMonth <= earlyDays ? earlyPct : 100;
  const requiredDeposit = (budget * requiredPct) / 100;
  const depositPct = budget > 0 ? Math.min(100, Math.round((deposited / budget) * 100)) : 100;
  const canTurnOnMeals = deposited >= requiredDeposit;

  return (
    <AppShell mealRate={ledger?.mealRate}>
      <div className="space-y-6">
        <div className="bg-surface-container-lowest border border-outline-variant/40 p-5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-on-surface">
              {t('স্বাগতম,', 'Welcome,')}{' '}
              {lang === 'bn' ? user?.fullNameBn || user?.fullName : user?.fullName}
            </h1>
            <p className="text-xs text-on-surface-variant">
              {t('ব্যক্তিগত মেস পোর্টাল', 'Personal Mess Portal')} • {t('মাস:', 'Month:')} {billingMonth}
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-md border text-xs font-bold self-start sm:self-auto ${
              balance >= 0
                ? 'bg-secondary-fixed text-on-secondary-fixed border-secondary/20'
                : 'bg-error-container text-on-error-container border-error/20'
            }`}
          >
            {balance >= 0 ? t('ব্যালেন্স পজিটিভ', 'Positive Balance') : t('বকেয়া রয়েছে', 'Payment Due')}
          </span>
        </div>

        {/* Budget Deposit Gate & Upcoming Bazar Duty */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-surface-container-lowest border border-outline-variant/40 p-5 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-on-surface uppercase">
                {t('মাসিক বাজেট ও ডিপোজিট শর্ত', 'Monthly Budget Deposit Gate')}
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                  canTurnOnMeals
                    ? 'bg-secondary-fixed text-on-secondary-fixed border-secondary/20'
                    : 'bg-error-container text-on-error-container border-error/20'
                }`}
              >
                {canTurnOnMeals ? t('মিল অন সচল', 'Meals Unlocked') : t('ডিপোজিট প্রয়োজন', 'Deposit Required')}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-surface-container-low overflow-hidden border border-outline-variant/30">
              <div
                className={`h-full ${canTurnOnMeals ? 'bg-secondary' : 'bg-primary'}`}
                style={{ width: `${depositPct}%` }}
              />
            </div>
            <div className="flex flex-wrap justify-between text-xs text-on-surface-variant gap-2">
              <span>
                {t('জমা:', 'Deposited:')} <strong className="text-on-surface">{formatBDT(deposited, lang)}</strong> /{' '}
                {formatBDT(budget, lang)}
              </span>
              <span>
                {dayOfMonth <= earlyDays
                  ? t(`১-${earlyDays} তারিখ ন্যূনতম ${earlyPct}% (${formatBDT(requiredDeposit, lang)})`, `Days 1-${earlyDays}: min ${earlyPct}% (${formatBDT(requiredDeposit, lang)})`)
                  : t(`১০ তারিখের পর ১০০% (${formatBDT(requiredDeposit, lang)})`, `After 10th: 100% (${formatBDT(requiredDeposit, lang)})`)}
              </span>
            </div>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant/40 p-5 rounded-xl space-y-2">
            <span className="text-xs font-bold text-on-surface uppercase">
              {t('আমার আসন্ন বাজারের দায়িত্ব', 'My Upcoming Bazar Duty')}
            </span>
            {ledger?.upcomingBazar?.length > 0 ? (
              <div className="space-y-1.5">
                {ledger.upcomingBazar.map((b: any) => (
                  <div
                    key={b.id}
                    className="p-2.5 rounded-lg bg-primary-fixed/50 border border-primary/25 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-on-primary-fixed">
                        {formatDateDDMMYYYY(b.scheduledDate)}
                      </span>
                      <span className="text-on-surface ml-2">
                        {b.notes || t('নির্ধারিত বাজার', 'Scheduled Bazar')}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPdfSchedule({
                          ...b,
                          member: { user },
                        })
                      }
                      className="px-2.5 py-1 rounded bg-surface-container-lowest border border-outline-variant/50 text-[11px] font-semibold text-secondary hover:bg-surface-container shrink-0"
                    >
                      {t('লিস্ট / PDF', 'List / PDF')}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-on-surface-variant pt-2">
                {t('আপনার কোনো আসন্ন বাজার অ্যাসাইন করা নেই', 'No upcoming bazar duty assigned')}
              </p>
            )}
          </div>
        </div>

        {/* Personal KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-surface-container-lowest border border-outline-variant/40 p-5 rounded-xl">
            <span className="text-xs text-on-surface-variant font-semibold">
              {t('আমার মোট মিল', 'My Total Meals')}
            </span>
            <p className="text-3xl font-bold mt-1 tabular-nums">
              {myAccounting?.totalMeals ?? '0.00'}
            </p>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant/40 p-5 rounded-xl">
            <span className="text-xs text-on-surface-variant font-semibold">
              {t('আমার ডিপোজিট', 'My Deposits')}
            </span>
            <p className="text-3xl font-bold text-secondary mt-1 tabular-nums">
              {formatBDT(myAccounting?.totalDeposits || 0, lang)}
            </p>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant/40 p-5 rounded-xl">
            <span className="text-xs text-on-surface-variant font-semibold">
              {t('মিল ও শেয়ার্ড খরচ', 'Meal & Shared Cost')}
            </span>
            <p className="text-3xl font-bold text-on-surface mt-1 tabular-nums">
              {formatBDT(
                Number(myAccounting?.mealCost || 0) +
                  Number(myAccounting?.sharedExpenseShare || 0),
                lang,
              )}
            </p>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant/40 p-5 rounded-xl">
            <span className="text-xs text-on-surface-variant font-semibold">
              {t('অবশিষ্ট ব্যালেন্স', 'Remaining Balance')}
            </span>
            <p
              className={`text-3xl font-bold mt-1 tabular-nums ${
                balance >= 0 ? 'text-secondary' : 'text-error'
              }`}
            >
              {formatBDT(myAccounting?.closingBalance || 0, lang)}
            </p>
          </div>
        </div>

        {/* Quick Meal Toggle (Default Tomorrow, 10 PM Cutoff) */}
        <div className="bg-surface-container-lowest border border-outline-variant/40 p-6 rounded-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-on-surface">
                {t('মিল কন্ট্রোল', 'Meal Control')} ({selectedDate})
              </h2>
              <p className="text-xs text-on-surface-variant">
                {t(
                  `আগামীকালের মিল আজ রাত ${ledger?.nextDayCutoffTime || '22:00'} পর্যন্ত অন করা যাবে`,
                  `Tomorrow's meal cutoff is ${ledger?.nextDayCutoffTime || '22:00'} tonight (Asia/Dhaka)`,
                )}
              </p>
            </div>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-xs font-semibold"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {([
              { key: 'breakfast', label: t('সকালের নাশতা', 'Breakfast'), icon: 'wb_twilight' },
              { key: 'lunch', label: t('দুপুরের খাবার', 'Lunch'), icon: 'sunny' },
              { key: 'dinner', label: t('রাতের খাবার', 'Dinner'), icon: 'dark_mode' },
            ] as const).map((slot) => {
              const isOn = Boolean(myTodayMeal?.[slot.key]);
              return (
                <button
                  key={slot.key}
                  type="button"
                  disabled={toggleMutation.isPending || myTodayMeal?.isLocked}
                  onClick={() => toggleMutation.mutate({ [slot.key]: !isOn })}
                  className={`p-4 rounded-xl border flex items-center justify-between transition-colors ${
                    isOn
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-surface-container-low text-on-surface border-outline-variant/50 hover:bg-surface-container'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined">{slot.icon}</span>
                    <span className="text-sm font-semibold">{slot.label}</span>
                  </div>
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-md ${
                      isOn ? 'bg-on-primary/20 text-on-primary' : 'bg-surface-container text-on-surface'
                    }`}
                  >
                    {isOn ? 'ON' : 'OFF'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Daily Meal Cost Log + Where Money Was Spent */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-5 space-y-3">
            <h2 className="text-base font-bold text-on-surface">
              {t('দৈনিক মিল ও খরচ বিবরণী', 'Daily Meal & Cost Breakdown')}
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-surface-container-low border-b border-outline-variant/40 text-xs font-semibold text-on-surface-variant uppercase">
                    <th className="p-3">{t('তারিখ', 'Date')}</th>
                    <th className="p-3 text-center">{t('স/দু/রা', 'B/L/D')}</th>
                    <th className="p-3 text-right">{t('ইউনিট', 'Units')}</th>
                    <th className="p-3 text-right">{t('দৈনিক খরচ (৳)', 'Daily Cost')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/25">
                  {(ledger?.dailyMeals || []).map((m: any) => (
                    <tr key={m.id}>
                      <td className="p-3 text-xs">{formatDateDDMMYYYY(m.date)}</td>
                      <td className="p-3 text-center text-xs font-mono">
                        {m.breakfast ? '✓' : '–'} / {m.lunch ? '✓' : '–'} / {m.dinner ? '✓' : '–'}
                      </td>
                      <td className="p-3 text-right tabular-nums text-xs">{m.totalUnits}</td>
                      <td className="p-3 text-right font-bold tabular-nums text-xs">
                        {formatBDT(m.dailyCost, lang)}
                      </td>
                    </tr>
                  ))}
                  {(!ledger?.dailyMeals || ledger.dailyMeals.length === 0) && (
                    <tr>
                      <td colSpan={4} className="p-6 text-center text-xs text-on-surface-variant">
                        {t('এই মাসে এখনো কোনো মিল নেই', 'No meals recorded this month')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-5 space-y-3">
            <h2 className="text-base font-bold text-on-surface">
              {t('মেসের খরচ কোথায় হয়েছে', 'Where Mess Money Went')}
            </h2>
            <div className="space-y-2">
              {(ledger?.expenseBreakdown || []).map((c: any, idx: number) => (
                <div
                  key={idx}
                  className="p-3 rounded-lg bg-surface-container-low border border-outline-variant/30 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-semibold text-on-surface">
                      {lang === 'bn' ? c.nameBn || c.name : c.name}
                    </p>
                    <p className="text-[11px] text-on-surface-variant">
                      {c.isFood ? t('খাবার খরচ', 'Food') : t('শেয়ার্ড ইউটিলিটি', 'Shared')}
                    </p>
                  </div>
                  <span className="font-bold tabular-nums text-on-surface">
                    {formatBDT(c.total, lang)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {pdfSchedule && (
          <BazarListPdfModal
            schedule={pdfSchedule}
            messName={
              user?.memberships.find((m) => m.messId === activeMessId)?.messNameBn ||
              user?.memberships.find((m) => m.messId === activeMessId)?.messName ||
              'Smart Mess'
            }
            onClose={() => setPdfSchedule(null)}
          />
        )}
      </div>
    </AppShell>
  );
}
