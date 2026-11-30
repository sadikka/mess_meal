'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatBDT, getDhakaBillingMonth, getDhakaTodayISO } from '@smart-mess/shared';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/providers/AppProviders';
import { apiFetch } from '@/lib/api';

function getRecentMonths(count = 6): string[] {
  const res: string[] = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    res.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return res;
}

export default function DashboardPage() {
  const { activeMessId, user, lang, t } = useAuth();
  const [billingMonth, setBillingMonth] = useState(getDhakaBillingMonth());
  const today = getDhakaTodayISO();
  const months = getRecentMonths();

  const activeMess = user?.memberships.find((m) => m.messId === activeMessId);

  const { data: summary, isLoading: loadingSummary } = useQuery({
    queryKey: ['accounting', activeMessId, billingMonth],
    queryFn: () =>
      apiFetch(`/messes/${activeMessId}/accounting/summary?billingMonth=${billingMonth}`),
    enabled: !!activeMessId,
  });

  const { data: dailyMeals } = useQuery({
    queryKey: ['meals', activeMessId, today],
    queryFn: () => apiFetch(`/messes/${activeMessId}/meals?date=${today}`),
    enabled: !!activeMessId,
  });

  const { data: transactions } = useQuery({
    queryKey: ['transactions', activeMessId, billingMonth],
    queryFn: () =>
      apiFetch(`/messes/${activeMessId}/accounting/transactions?billingMonth=${billingMonth}`),
    enabled: !!activeMessId,
  });

  const chartData = (summary?.members || []).map((m: any) => {
    const rawName = lang === 'bn' ? m.fullNameBn || m.fullName : m.fullName;
    const parts = rawName.trim().split(/\s+/);
    const shortLabel = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1]}` : rawName;
    return {
      name: shortLabel,
      mealCost: Number(m.mealCost),
      deposit: Number(m.totalDeposits),
    };
  });

  const handleExportCsv = async () => {
    if (!activeMessId) return;
    const csv = await apiFetch<string>(
      `/messes/${activeMessId}/reports/monthly-csv?billingMonth=${billingMonth}`,
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smart-mess-${billingMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell mealRate={summary?.mealRate}>
      <div className="space-y-6">
        {/* Context & Breadcrumb Box Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-surface-container-lowest border border-outline-variant/40 p-4 rounded-xl">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-primary-fixed border border-primary/20 flex items-center justify-center text-on-primary-fixed shrink-0">
              <span className="material-symbols-outlined text-2xl">analytics</span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-on-surface truncate">
                  {lang === 'bn'
                    ? activeMess?.messNameBn || activeMess?.messName || 'মেস ওভারভিউ ড্যাশবোর্ড'
                    : activeMess?.messName || 'Mess Overview Dashboard'}
                </h1>
                <span className="bg-primary-fixed text-on-primary-fixed border border-primary/20 text-[11px] px-2 py-0.5 rounded-md font-semibold">
                  {summary?.status || 'OPEN'}
                </span>
              </div>
              <p className="text-xs text-on-surface-variant mt-0.5 truncate">
                {activeMess?.address || 'Dhaka, Bangladesh'} • {t('মাস:', 'Month:')} {billingMonth}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <select
              value={billingMonth}
              onChange={(e) => setBillingMonth(e.target.value)}
              className="px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-xs font-semibold text-on-surface focus:outline-none focus:border-primary"
            >
              {months.map((m) => (
                <option key={m} value={m}>
                  {t('মাস:', 'Month:')} {m}
                </option>
              ))}
            </select>
            <Link
              href="/bazar"
              className="flex items-center gap-1.5 bg-surface-container-low border border-outline-variant/50 hover:bg-surface-container px-3.5 py-2 rounded-lg text-xs font-semibold text-on-surface"
            >
              <span className="material-symbols-outlined text-base">add_shopping_cart</span>
              {t('বাজার যোগ করুন', 'Add Bazar')}
            </Link>
            <button
              type="button"
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 bg-primary text-on-primary hover:bg-primary-container px-4 py-2 rounded-lg text-xs font-semibold"
            >
              <span className="material-symbols-outlined text-base">file_download</span>
              {t('রিপোর্ট এক্সপোর্ট (CSV)', 'Export CSV')}
            </button>
          </div>
        </div>

        {/* 4-Column Box-Style KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-surface-container-lowest border border-outline-variant/40 p-5 rounded-xl flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] uppercase text-on-surface-variant font-semibold tracking-wider">
                  {t('আজকের মোট মিল', "Today's Total Meals")}
                </span>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="text-3xl font-bold text-on-surface tabular-nums">
                    {dailyMeals?.summary?.totalUnits ?? 0}
                  </span>
                  <span className="text-xs text-on-surface-variant">{t('ইউনিট', 'units')}</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-secondary-fixed border border-secondary/20 flex items-center justify-center text-on-secondary-fixed">
                <span className="material-symbols-outlined">restaurant_menu</span>
              </div>
            </div>
            <div className="mt-4 bg-surface-container-low border border-outline-variant/30 px-2.5 py-1.5 rounded-md text-xs text-on-surface-variant flex justify-between">
              <span>{t('সকাল:', 'B:')} <strong>{dailyMeals?.summary?.breakfast ?? 0}</strong></span>
              <span>•</span>
              <span>{t('দুপুর:', 'L:')} <strong>{dailyMeals?.summary?.lunch ?? 0}</strong></span>
              <span>•</span>
              <span>{t('রাত:', 'D:')} <strong>{dailyMeals?.summary?.dinner ?? 0}</strong></span>
            </div>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant/40 p-5 rounded-xl flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] uppercase text-on-surface-variant font-semibold tracking-wider">
                  {t('চলতি মিল রেট', 'Current Meal Rate')}
                </span>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="text-3xl font-bold text-primary tabular-nums">
                    {loadingSummary ? '...' : formatBDT(summary?.mealRate || 0, lang)}
                  </span>
                  <span className="text-xs text-on-surface-variant">{t('/মিল', '/meal')}</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-primary-fixed border border-primary/20 flex items-center justify-center text-on-primary-fixed">
                <span className="material-symbols-outlined">price_check</span>
              </div>
            </div>
            <div className="mt-4 bg-surface-container-low border border-outline-variant/30 px-2.5 py-1.5 rounded-md text-xs text-on-surface-variant flex justify-between">
              <span>{t('মোট মিল:', 'Total Meals:')} <strong>{summary?.totalMeals ?? '0.00'}</strong></span>
              <span className="text-primary font-semibold">{t('স্বয়ংক্রিয়', 'Auto')}</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant/40 p-5 rounded-xl flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] uppercase text-on-surface-variant font-semibold tracking-wider">
                  {t('মোট বাজার খরচ', 'Total Food Bazar')}
                </span>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="text-3xl font-bold text-on-surface tabular-nums">
                    {formatBDT(summary?.totalFoodExpense || 0, lang)}
                  </span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-tertiary-fixed border border-tertiary/20 flex items-center justify-center text-on-tertiary-fixed">
                <span className="material-symbols-outlined">shopping_bag</span>
              </div>
            </div>
            <div className="mt-4 bg-surface-container-low border border-outline-variant/30 px-2.5 py-1.5 rounded-md text-xs text-on-surface-variant flex justify-between">
              <span>{t('শেয়ার্ড বিল:', 'Shared Bills:')}</span>
              <strong>{formatBDT(summary?.totalSharedExpense || 0, lang)}</strong>
            </div>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant/40 p-5 rounded-xl flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] uppercase text-on-surface-variant font-semibold tracking-wider">
                  {t('মোট ভেরিফাইড ডিপোজিট', 'Verified Deposits')}
                </span>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="text-3xl font-bold text-secondary tabular-nums">
                    {formatBDT(summary?.totalDeposits || 0, lang)}
                  </span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-secondary-container border border-secondary/20 flex items-center justify-center text-on-secondary-container">
                <span className="material-symbols-outlined">account_balance_wallet</span>
              </div>
            </div>
            <div className="mt-4 bg-surface-container-low border border-outline-variant/30 px-2.5 py-1.5 rounded-md text-xs text-on-surface-variant flex justify-between">
              <span>{t('সক্রিয় সদস্য:', 'Active Members:')}</span>
              <strong>{summary?.members?.length ?? 0}</strong>
            </div>
          </div>
        </div>

        {/* Analytics Chart + Recent Ledger */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 bg-surface-container-lowest border border-outline-variant/40 p-5 rounded-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-on-surface">
                  {t('সদস্যভিত্তিক ডিপোজিট বনাম মিল খরচ (BDT)', 'Member Deposits vs Meal Cost (BDT)')}
                </h2>
                <p className="text-xs text-on-surface-variant">
                  {t('চলতি মাসের রিয়েল-টাইম তুলনামূলক চিত্র', 'Real-time comparison for')} ({billingMonth})
                </p>
              </div>
              <Link href="/accounting" className="text-xs font-semibold text-primary hover:underline">
                {t('পূর্ণ হিসাব দেখুন →', 'Full Statement →')}
              </Link>
            </div>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 16, left: 4, bottom: 28 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e7ff" />
                  <XAxis
                    dataKey="name"
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                    height={55}
                    tick={{ fontSize: 11, fill: '#3e4943' }}
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#3e4943' }} />
                  <Tooltip />
                  <Legend verticalAlign="top" height={32} />
                  <Bar
                    dataKey="deposit"
                    name={t('ডিপোজিট (৳)', 'Deposit (৳)')}
                    fill="#1b746c"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="mealCost"
                    name={t('মিল খরচ (৳)', 'Meal Cost (৳)')}
                    fill="#e08300"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant/40 p-5 rounded-xl flex flex-col">
            <h2 className="text-base font-bold text-on-surface mb-3">
              {t('সাম্প্রতিক লেজার লেনদেন', 'Recent Ledger Transactions')}
            </h2>
            <div className="space-y-2.5 flex-1 overflow-y-auto max-h-80">
              {(transactions || []).slice(0, 8).map((txn: any) => (
                <div
                  key={txn.id}
                  className="p-3 rounded-lg bg-surface-container-low border border-outline-variant/30 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-on-surface truncate">
                      {txn.description}
                    </p>
                    <p className="text-[11px] text-on-surface-variant truncate">
                      {txn.type} •{' '}
                      {lang === 'bn'
                        ? txn.member?.user?.fullNameBn || txn.member?.user?.fullName || 'Mess'
                        : txn.member?.user?.fullName || 'Mess'}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-bold tabular-nums shrink-0 ${
                      txn.direction === 'CREDIT' ? 'text-primary' : 'text-error'
                    }`}
                  >
                    {txn.direction === 'CREDIT' ? '+' : '-'}
                    {formatBDT(txn.amount, lang)}
                  </span>
                </div>
              ))}
              {(!transactions || transactions.length === 0) && (
                <p className="text-xs text-on-surface-variant py-8 text-center">
                  {t('এই মাসে এখনো কোনো লেনদেন নেই', 'No transactions in this month yet')}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Member-wise Meal & Balance Summary Table */}
        <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-on-surface">
              {t('সদস্যভিত্তিক মিল ও ব্যালেন্স হিসাব', 'Member Meal & Balance Summary')}
            </h2>
            <Link href="/accounting" className="text-xs font-semibold text-primary hover:underline">
              {t('বিস্তারিত স্টেটমেন্ট →', 'Full Statement →')}
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-surface-container-low border-b border-outline-variant/40 text-xs font-semibold text-on-surface-variant uppercase">
                  <th className="p-3">{t('সদস্য', 'Member')}</th>
                  <th className="p-3 text-right">{t('মোট মিল', 'Meals')}</th>
                  <th className="p-3 text-right">{t('মিল খরচ', 'Meal Cost')}</th>
                  <th className="p-3 text-right">{t('শেয়ার্ড বিল', 'Shared')}</th>
                  <th className="p-3 text-right">{t('জমা', 'Deposited')}</th>
                  <th className="p-3 text-right">{t('অবশিষ্ট / বাকি', 'Balance')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/25">
                {(summary?.members || []).map((m: any) => {
                  const bal = Number(m.closingBalance);
                  return (
                    <tr key={m.memberId}>
                      <td className="p-3 font-semibold">
                        {lang === 'bn' ? m.fullNameBn || m.fullName : m.fullName}
                      </td>
                      <td className="p-3 text-right tabular-nums">{m.totalMeals}</td>
                      <td className="p-3 text-right tabular-nums">{formatBDT(m.mealCost, lang)}</td>
                      <td className="p-3 text-right tabular-nums">{formatBDT(m.sharedExpenseShare, lang)}</td>
                      <td className="p-3 text-right tabular-nums text-secondary font-semibold">
                        {formatBDT(m.totalDeposits, lang)}
                      </td>
                      <td
                        className={`p-3 text-right font-bold tabular-nums ${
                          bal >= 0 ? 'text-secondary' : 'text-error'
                        }`}
                      >
                        {formatBDT(m.closingBalance, lang)}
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
