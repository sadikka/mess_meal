'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { formatBDT, formatDateDDMMYYYY, getDhakaBillingMonth, getDhakaTodayISO } from '@smart-mess/shared';
import { AppShell } from '@/components/AppShell';
import {
  BazarListPdfModal,
  DEFAULT_BANGLA_BAZAR_ITEMS,
  type PlannedBazarItem,
} from '@/components/BazarListPdfModal';
import { useAuth } from '@/providers/AppProviders';
import { apiFetch } from '@/lib/api';

export default function BazarPage() {
  const { activeMessId, user, lang, t } = useAuth();
  const queryClient = useQueryClient();
  const [billingMonth, setBillingMonth] = useState(getDhakaBillingMonth());
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [showModal, setShowModal] = useState(false);

  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [buyerId, setBuyerId] = useState('');
  const [expenseDate, setExpenseDate] = useState(getDhakaTodayISO());
  const [totalAmount, setTotalAmount] = useState('');

  // Bazar planning roster state
  const [dutyMemberId, setDutyMemberId] = useState('');
  const [dutyDate, setDutyDate] = useState(getDhakaTodayISO());
  const [dutyNotes, setDutyNotes] = useState('');
  const [plannedItems, setPlannedItems] = useState<PlannedBazarItem[]>(DEFAULT_BANGLA_BAZAR_ITEMS);
  const [showListBuilder, setShowListBuilder] = useState(false);
  const [pdfSchedule, setPdfSchedule] = useState<any | null>(null);

  const membership = user?.memberships.find((m) => m.messId === activeMessId);
  const isManager =
    membership?.role === 'MESS_MANAGER' || membership?.role === 'MEAL_MANAGER';

  const { data: schedules } = useQuery({
    queryKey: ['bazar-schedule', activeMessId],
    queryFn: () => apiFetch(`/messes/${activeMessId}/bazar/schedule`),
    enabled: !!activeMessId,
  });

  const assignScheduleMutation = useMutation({
    mutationFn: (body: any) =>
      apiFetch(`/messes/${activeMessId}/bazar/schedule`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bazar-schedule', activeMessId] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      setDutyNotes('');
      toast.success(t('বাজারের প্ল্যানিং সেভ হয়েছে ও নোটিফিকেশন পাঠানো হয়েছে', 'Bazar duty scheduled & notified'));
    },
    onError: (err: any) => toast.error(err.message),
  });

  const updateScheduleStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/messes/${activeMessId}/bazar/schedule/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bazar-schedule', activeMessId] });
    },
  });

  const { data: expenses } = useQuery({
    queryKey: ['bazar', activeMessId, billingMonth, categoryFilter],
    queryFn: () =>
      apiFetch(
        `/messes/${activeMessId}/bazar?billingMonth=${billingMonth}${
          categoryFilter !== 'ALL' ? `&categoryId=${categoryFilter}` : ''
        }`,
      ),
    enabled: !!activeMessId,
  });

  const { data: categories } = useQuery({
    queryKey: ['bazar-categories', activeMessId],
    queryFn: () => apiFetch(`/messes/${activeMessId}/bazar/categories`),
    enabled: !!activeMessId,
  });

  const { data: members } = useQuery({
    queryKey: ['members', activeMessId],
    queryFn: () => apiFetch(`/messes/${activeMessId}/members`),
    enabled: !!activeMessId,
  });

  const createMutation = useMutation({
    mutationFn: (body: any) =>
      apiFetch(`/messes/${activeMessId}/bazar`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bazar', activeMessId] });
      queryClient.invalidateQueries({ queryKey: ['accounting', activeMessId] });
      setShowModal(false);
      setTitle('');
      setTotalAmount('');
      toast.success(t('বাজার খরচ সফলভাবে যুক্ত হয়েছে', 'Bazar expense recorded'));
    },
    onError: (err: any) => toast.error(err.message),
  });

  const reverseMutation = useMutation({
    mutationFn: (expenseId: string) =>
      apiFetch(`/messes/${activeMessId}/bazar/${expenseId}/reverse`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Manager reversal' }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bazar', activeMessId] });
      queryClient.invalidateQueries({ queryKey: ['accounting', activeMessId] });
      toast.success(t('এন্ট্রি রিভার্স করা হয়েছে', 'Expense reversed in ledger'));
    },
    onError: (err: any) => toast.error(err.message),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      title,
      categoryId: categoryId || categories?.[0]?.id,
      buyerId: buyerId || membership?.id,
      expenseDate,
      totalAmount,
    });
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-surface-container-lowest border border-outline-variant/40 p-5 rounded-xl">
          <div>
            <h1 className="text-lg font-bold text-on-surface">
              {t('বাজার ও খরচ', 'Bazar & Expenses')}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-xs font-semibold"
            >
              <option value="ALL">{t('সকল ক্যাটাগরি', 'All Categories')}</option>
              {(categories || []).map((c: any) => (
                <option key={c.id} value={c.id}>
                  {lang === 'bn' ? c.nameBn || c.name : c.name}
                </option>
              ))}
            </select>
            <input
              type="month"
              value={billingMonth}
              onChange={(e) => setBillingMonth(e.target.value)}
              className="px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-xs font-semibold"
            />
            {isManager && (
              <button
                type="button"
                onClick={() => setShowModal(true)}
                className="flex items-center gap-1.5 bg-primary text-on-primary hover:bg-primary-container px-4 py-2 rounded-lg text-xs font-semibold"
              >
                <span className="material-symbols-outlined text-base">add</span>
                {t('নতুন বাজার এন্ট্রি', 'Add Bazar Entry')}
              </button>
            )}
          </div>
        </div>

        {/* Bazar Planning / Duty Roster */}
        <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-on-surface">
              {t('বাজার প্ল্যানিং ও রোস্টার (১ দিন আগে অটো নোটিফিকেশন)', 'Bazar Planning & Duty Roster')}
            </h2>
            {isManager && (
              <button
                type="button"
                onClick={() => setShowListBuilder((v) => !v)}
                className="px-3 py-1.5 rounded-lg border border-outline-variant/50 bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-on-surface"
              >
                {showListBuilder
                  ? t('আইটেম লিস্ট লুকান', 'Hide Item List')
                  : t('+ বাজার লিস্ট আইটেম কাস্টমাইজ করুন', '+ Customize Bazar List Items')}
              </button>
            )}
          </div>

          {isManager && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                assignScheduleMutation.mutate({
                  memberId: dutyMemberId || members?.find((m: any) => m.status === 'ACTIVE')?.id,
                  scheduledDate: dutyDate,
                  notes: dutyNotes || undefined,
                  plannedItems,
                });
              }}
              className="space-y-3 p-3.5 rounded-lg border border-outline-variant/40 bg-surface-container-low"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <select
                  value={dutyMemberId || members?.find((m: any) => m.status === 'ACTIVE')?.id || ''}
                  onChange={(e) => setDutyMemberId(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-lowest text-xs font-semibold"
                >
                  {(members || [])
                    .filter((m: any) => m.status === 'ACTIVE')
                    .map((m: any) => (
                      <option key={m.id} value={m.id}>
                        {lang === 'bn' ? m.user.fullNameBn || m.user.fullName : m.user.fullName}
                      </option>
                    ))}
                </select>
                <input
                  type="date"
                  required
                  value={dutyDate}
                  onChange={(e) => setDutyDate(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-lowest text-xs font-semibold"
                />
                <input
                  value={dutyNotes}
                  onChange={(e) => setDutyNotes(e.target.value)}
                  placeholder={t('নোট (ঐচ্ছিক)', 'Notes (optional)')}
                  className="px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-lowest text-xs"
                />
                <button
                  type="submit"
                  disabled={assignScheduleMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary hover:bg-primary-container text-xs font-semibold"
                >
                  {t('লিস্টসহ অ্যাসাইন করুন', 'Assign Duty & List')}
                </button>
              </div>

              {showListBuilder && (
                <div className="pt-2 border-t border-outline-variant/30 space-y-2">
                  {plannedItems.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        value={item.itemName}
                        onChange={(e) => {
                          const next = [...plannedItems];
                          next[idx].itemName = e.target.value;
                          setPlannedItems(next);
                        }}
                        placeholder="Item"
                        className="col-span-5 px-2.5 py-1.5 rounded border border-outline-variant/40 bg-surface-container-lowest text-xs"
                      />
                      <input
                        value={item.quantity}
                        onChange={(e) => {
                          const next = [...plannedItems];
                          next[idx].quantity = e.target.value;
                          setPlannedItems(next);
                        }}
                        placeholder="Qty"
                        className="col-span-2 px-2.5 py-1.5 rounded border border-outline-variant/40 bg-surface-container-lowest text-xs"
                      />
                      <input
                        value={item.unit}
                        onChange={(e) => {
                          const next = [...plannedItems];
                          next[idx].unit = e.target.value;
                          setPlannedItems(next);
                        }}
                        placeholder="Unit"
                        className="col-span-2 px-2.5 py-1.5 rounded border border-outline-variant/40 bg-surface-container-lowest text-xs"
                      />
                      <input
                        value={item.estimatedPrice}
                        onChange={(e) => {
                          const next = [...plannedItems];
                          next[idx].estimatedPrice = e.target.value;
                          setPlannedItems(next);
                        }}
                        placeholder="৳"
                        className="col-span-2 px-2.5 py-1.5 rounded border border-outline-variant/40 bg-surface-container-lowest text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setPlannedItems(plannedItems.filter((_, i) => i !== idx))}
                        className="col-span-1 text-error text-xs font-bold"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setPlannedItems([
                        ...plannedItems,
                        { itemName: '', quantity: '1', unit: 'kg', estimatedPrice: '100' },
                      ])
                    }
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    + {t('আরও আইটেম যোগ করুন', 'Add Item')}
                  </button>
                </div>
              )}
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(schedules || []).map((s: any) => (
              <div
                key={s.id}
                className="p-3.5 rounded-lg border border-outline-variant/40 bg-surface-container-low flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-primary">
                    {formatDateDDMMYYYY(s.scheduledDate)}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                      s.status === 'COMPLETED'
                        ? 'bg-secondary-fixed text-on-secondary-fixed border-secondary/20'
                        : 'bg-primary-fixed text-on-primary-fixed border-primary/20'
                    }`}
                  >
                    {s.status}
                  </span>
                </div>
                <p className="text-sm font-semibold text-on-surface">
                  {lang === 'bn' ? s.member?.user?.fullNameBn || s.member?.user?.fullName : s.member?.user?.fullName}
                </p>
                {s.notes && <p className="text-xs text-on-surface-variant">{s.notes}</p>}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setPdfSchedule(s)}
                    className="px-2.5 py-1 rounded bg-surface-container-lowest border border-outline-variant/50 text-[11px] font-semibold text-secondary hover:bg-surface-container"
                  >
                    {t('লিস্ট / PDF', 'List / PDF')}
                  </button>
                  {membership?.role === 'MESS_MANAGER' && s.status === 'SCHEDULED' && (
                    <button
                      type="button"
                      onClick={() => updateScheduleStatus.mutate({ id: s.id, status: 'COMPLETED' })}
                      className="text-[11px] font-semibold text-secondary hover:underline"
                    >
                      {t('সম্পন্ন ✓', 'Done ✓')}
                    </button>
                  )}
                </div>
              </div>
            ))}
            {(!schedules || schedules.length === 0) && (
              <p className="text-xs text-on-surface-variant col-span-full">
                {t('এখনো কোনো বাজার প্ল্যানিং সেট করা হয়নি', 'No bazar duties scheduled yet')}
              </p>
            )}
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

        <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low border-b border-outline-variant/40 text-xs font-semibold text-on-surface-variant uppercase">
                  <th className="p-4">{t('তারিখ', 'Date')}</th>
                  <th className="p-4">{t('বিবরণ', 'Description')}</th>
                  <th className="p-4">{t('ক্যাটাগরি', 'Category')}</th>
                  <th className="p-4">{t('বাজারকারী', 'Buyer')}</th>
                  <th className="p-4 text-right">{t('পরিমাণ (BDT)', 'Amount (BDT)')}</th>
                  <th className="p-4 text-right">{t('অ্যাকশন', 'Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/25 text-sm">
                {(expenses || []).map((exp: any) => (
                  <tr
                    key={exp.id}
                    className={
                      exp.isReversed ? 'opacity-50 line-through' : 'hover:bg-surface-container-low/50'
                    }
                  >
                    <td className="p-4 text-xs">{formatDateDDMMYYYY(exp.expenseDate)}</td>
                    <td className="p-4 font-semibold text-on-surface">{exp.title}</td>
                    <td className="p-4">
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                          exp.isFoodExpense
                            ? 'bg-primary-fixed text-on-primary-fixed border-primary/20'
                            : 'bg-tertiary-fixed text-on-tertiary-fixed border-tertiary/20'
                        }`}
                      >
                        {lang === 'bn' ? exp.category?.nameBn || exp.category?.name : exp.category?.name}
                      </span>
                    </td>
                    <td className="p-4 text-xs">
                      {lang === 'bn'
                        ? exp.buyer?.user?.fullNameBn || exp.buyer?.user?.fullName
                        : exp.buyer?.user?.fullName}
                    </td>
                    <td className="p-4 text-right font-bold tabular-nums">
                      {formatBDT(exp.totalAmount, lang)}
                    </td>
                    <td className="p-4 text-right">
                      {!exp.isReversed && membership?.role === 'MESS_MANAGER' && (
                        <button
                          type="button"
                          onClick={() => reverseMutation.mutate(exp.id)}
                          className="text-xs font-semibold text-error hover:underline"
                        >
                          {t('রিভার্স', 'Reverse')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {(!expenses || expenses.length === 0) && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-xs text-on-surface-variant">
                      {t('এই মাসে এখনো কোনো বাজার এন্ট্রি নেই', 'No bazar entries found for this month')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {showModal && (
          <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
            <form
              onSubmit={handleSubmit}
              className="bg-surface-container-lowest border border-outline-variant/50 rounded-xl p-6 w-full max-w-md space-y-4 shadow-lg"
            >
              <h3 className="text-base font-bold text-on-surface">
                {t('নতুন বাজার / খরচ এন্ট্রি', 'New Bazar / Expense Entry')}
              </h3>
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  {t('বিবরণ (Title)', 'Description')}
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('যেমন: মিরপুর কাঁচাবাজার (মাছ ও সবজি)', 'e.g., Mirpur Bazar (Fish & Veg)')}
                  className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t('ক্যাটাগরি', 'Category')}
                  </label>
                  <select
                    value={categoryId || categories?.[0]?.id || ''}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
                  >
                    {(categories || []).map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {lang === 'bn' ? c.nameBn || c.name : c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t('বাজারকারী', 'Buyer')}
                  </label>
                  <select
                    value={buyerId || membership?.id || ''}
                    onChange={(e) => setBuyerId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
                  >
                    {(members || [])
                      .filter((m: any) => m.status === 'ACTIVE')
                      .map((m: any) => (
                        <option key={m.id} value={m.id}>
                          {lang === 'bn' ? m.user.fullNameBn || m.user.fullName : m.user.fullName}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t('তারিখ', 'Date')}
                  </label>
                  <input
                    type="date"
                    required
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t('মোট টাকা (৳)', 'Total Amount (৳)')}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={totalAmount}
                    onChange={(e) => setTotalAmount(e.target.value)}
                    placeholder="1250.00"
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-xs font-semibold"
                >
                  {t('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold"
                >
                  {t('সংরক্ষণ করুন', 'Save')}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
