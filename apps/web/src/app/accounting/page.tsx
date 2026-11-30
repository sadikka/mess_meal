'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { formatBDT, getDhakaBillingMonth } from '@smart-mess/shared';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/providers/AppProviders';
import { apiFetch } from '@/lib/api';

export default function AccountingPage() {
  const { activeMessId, user, lang, t } = useAuth();
  const queryClient = useQueryClient();
  const [billingMonth, setBillingMonth] = useState(getDhakaBillingMonth());
  const [memberFilter, setMemberFilter] = useState('ALL');

  const membership = user?.memberships.find((m) => m.messId === activeMessId);
  const isManager = membership?.role === 'MESS_MANAGER';

  const { data: summary } = useQuery({
    queryKey: ['accounting', activeMessId, billingMonth],
    queryFn: () =>
      apiFetch(`/messes/${activeMessId}/accounting/summary?billingMonth=${billingMonth}`),
    enabled: !!activeMessId,
  });

  const closeMonthMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/messes/${activeMessId}/accounting/close-month`, {
        method: 'POST',
        body: JSON.stringify({ billingMonth }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounting', activeMessId, billingMonth] });
      toast.success(
        t(
          `${billingMonth} মাসের হিসাব চূড়ান্তভাবে ক্লোজ ও লক করা হয়েছে!`,
          `Billing month ${billingMonth} closed and locked!`,
        ),
      );
    },
    onError: (err: any) => toast.error(err.message),
  });

  const downloadCsv = async (type: 'monthly-csv' | 'bazar-csv') => {
    if (!activeMessId) return;
    const csv = await apiFetch<string>(
      `/messes/${activeMessId}/reports/${type}?billingMonth=${billingMonth}`,
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${type}-${billingMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredMembers = (summary?.members || []).filter((m: any) =>
    memberFilter === 'ALL' ? true : m.memberId === memberFilter,
  );

  return (
    <AppShell mealRate={summary?.mealRate}>
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-surface-container-lowest border border-outline-variant/40 p-5 rounded-xl">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-on-surface">
                {t('মাসিক হিসাব', 'Monthly Accounting')}
              </h1>
              <span
                className={`px-2.5 py-0.5 rounded-md border text-[11px] font-semibold ${
                  summary?.status === 'CLOSED'
                    ? 'bg-error-container text-on-error-container border-error/20'
                    : 'bg-primary-fixed text-on-primary-fixed border-primary/20'
                }`}
              >
                {summary?.status || 'OPEN'}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-xs font-semibold"
            >
              <option value="ALL">{t('সকল সদস্য', 'All Members')}</option>
              {(summary?.members || []).map((m: any) => (
                <option key={m.memberId} value={m.memberId}>
                  {lang === 'bn' ? m.fullNameBn || m.fullName : m.fullName}
                </option>
              ))}
            </select>
            <input
              type="month"
              value={billingMonth}
              onChange={(e) => setBillingMonth(e.target.value)}
              className="px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-xs font-semibold"
            />
            <button
              type="button"
              onClick={() => downloadCsv('monthly-csv')}
              className="px-3.5 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low hover:bg-surface-container text-xs font-semibold"
            >
              Monthly CSV
            </button>
            <button
              type="button"
              onClick={() => downloadCsv('bazar-csv')}
              className="px-3.5 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low hover:bg-surface-container text-xs font-semibold"
            >
              Bazar CSV
            </button>
            {isManager && summary?.status !== 'CLOSED' && (
              <button
                type="button"
                onClick={() => closeMonthMutation.mutate()}
                disabled={closeMonthMutation.isPending}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary hover:bg-primary-container text-xs font-semibold"
              >
                {t('মাস ক্লোজ ও লক করুন', 'Close & Lock Month')}
              </button>
            )}
          </div>
        </div>

        {/* Summary Formula Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-surface-container-lowest border border-outline-variant/40 p-4 rounded-xl">
            <span className="text-xs text-on-surface-variant">{t('মোট খাবার খরচ', 'Food Expense')}</span>
            <p className="text-xl font-bold tabular-nums mt-1">
              {formatBDT(summary?.totalFoodExpense || 0, lang)}
            </p>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant/40 p-4 rounded-xl">
            <span className="text-xs text-on-surface-variant">{t('শেয়ার্ড ইউটিলিটি', 'Shared Utility')}</span>
            <p className="text-xl font-bold tabular-nums mt-1">
              {formatBDT(summary?.totalSharedExpense || 0, lang)}
            </p>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant/40 p-4 rounded-xl">
            <span className="text-xs text-on-surface-variant">{t('মোট মিল', 'Total Meals')}</span>
            <p className="text-xl font-bold tabular-nums mt-1">{summary?.totalMeals ?? '0.00'}</p>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant/40 p-4 rounded-xl">
            <span className="text-xs text-on-surface-variant">{t('মিল রেট', 'Meal Rate')}</span>
            <p className="text-xl font-bold text-primary tabular-nums mt-1">
              {formatBDT(summary?.mealRate || 0, lang)}
            </p>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant/40 p-4 rounded-xl col-span-2 lg:col-span-1">
            <span className="text-xs text-on-surface-variant">{t('মোট ডিপোজিট', 'Total Deposits')}</span>
            <p className="text-xl font-bold text-secondary tabular-nums mt-1">
              {formatBDT(summary?.totalDeposits || 0, lang)}
            </p>
          </div>
        </div>

        {/* Member-wise Statement Table */}
        <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-surface-container-low border-b border-outline-variant/40 text-xs font-semibold text-on-surface-variant uppercase">
                  <th className="p-4">{t('সদস্য', 'Member')}</th>
                  <th className="p-4 text-right">{t('মোট মিল', 'Total Meals')}</th>
                  <th className="p-4 text-right">{t('মিল খরচ', 'Meal Cost')}</th>
                  <th className="p-4 text-right">{t('শেয়ার্ড বিল', 'Shared Bill')}</th>
                  <th className="p-4 text-right">{t('ডিপোজিট', 'Deposits')}</th>
                  <th className="p-4 text-right">{t('ব্যালেন্স (পাওনা/বকেয়া)', 'Closing Balance')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/25">
                {filteredMembers.map((m: any) => {
                  const bal = Number(m.closingBalance);
                  return (
                    <tr key={m.memberId} className="hover:bg-surface-container-low/50">
                      <td className="p-4">
                        <p className="font-semibold text-on-surface">
                          {lang === 'bn' ? m.fullNameBn || m.fullName : m.fullName}
                        </p>
                        <p className="text-xs text-on-surface-variant">{m.phone}</p>
                      </td>
                      <td className="p-4 text-right tabular-nums">{m.totalMeals}</td>
                      <td className="p-4 text-right tabular-nums">{formatBDT(m.mealCost, lang)}</td>
                      <td className="p-4 text-right tabular-nums">
                        {formatBDT(m.sharedExpenseShare, lang)}
                      </td>
                      <td className="p-4 text-right tabular-nums text-secondary font-semibold">
                        {formatBDT(m.totalDeposits, lang)}
                      </td>
                      <td
                        className={`p-4 text-right font-bold tabular-nums ${
                          bal >= 0 ? 'text-primary' : 'text-error'
                        }`}
                      >
                        {formatBDT(m.closingBalance, lang)}
                        <span className="block text-[10px] font-normal">
                          {bal >= 0 ? t('পাওনা (Credit)', 'Credit') : t('বকেয়া (Due)', 'Due')}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
