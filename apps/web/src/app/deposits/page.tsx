'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { formatBDT, formatDateDDMMYYYY, getDhakaBillingMonth, getDhakaTodayISO } from '@smart-mess/shared';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/providers/AppProviders';
import { apiFetch } from '@/lib/api';

export default function DepositsPage() {
  const { activeMessId, user, lang, t } = useAuth();
  const queryClient = useQueryClient();
  const [billingMonth, setBillingMonth] = useState(getDhakaBillingMonth());
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [showModal, setShowModal] = useState(false);

  const [memberId, setMemberId] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('BKASH');
  const [transactionRef, setTransactionRef] = useState('');

  const membership = user?.memberships.find((m) => m.messId === activeMessId);
  const isManager = membership?.role === 'MESS_MANAGER';

  const { data: deposits } = useQuery({
    queryKey: ['deposits', activeMessId, billingMonth],
    queryFn: () =>
      apiFetch(`/messes/${activeMessId}/accounting/deposits?billingMonth=${billingMonth}`),
    enabled: !!activeMessId,
  });

  const { data: members } = useQuery({
    queryKey: ['members', activeMessId],
    queryFn: () => apiFetch(`/messes/${activeMessId}/members`),
    enabled: !!activeMessId,
  });

  const createDeposit = useMutation({
    mutationFn: (body: any) =>
      apiFetch(`/messes/${activeMessId}/accounting/deposits`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deposits', activeMessId] });
      queryClient.invalidateQueries({ queryKey: ['accounting', activeMessId] });
      setShowModal(false);
      setAmount('');
      setTransactionRef('');
      toast.success(t('ডিপোজিট সফলভাবে যুক্ত হয়েছে', 'Deposit recorded'));
    },
    onError: (err: any) => toast.error(err.message),
  });

  const verifyDeposit = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'VERIFIED' | 'REJECTED' }) =>
      apiFetch(`/messes/${activeMessId}/accounting/deposits/${id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deposits', activeMessId] });
      queryClient.invalidateQueries({ queryKey: ['accounting', activeMessId] });
      toast.success(t('ডিপোজিট স্ট্যাটাস আপডেট হয়েছে', 'Deposit status updated'));
    },
    onError: (err: any) => toast.error(err.message),
  });

  const updateMember = useMutation({
    mutationFn: ({ id, status, role }: any) =>
      apiFetch(`/messes/${activeMessId}/members/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, role }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members', activeMessId] });
      toast.success(t('সদস্যের তথ্য আপডেট হয়েছে', 'Member updated'));
    },
    onError: (err: any) => toast.error(err.message),
  });

  const filteredDeposits = (deposits || []).filter((d: any) => {
    if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;
    if (methodFilter !== 'ALL' && d.paymentMethod !== methodFilter) return false;
    return true;
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-surface-container-lowest border border-outline-variant/40 p-5 rounded-xl">
          <div>
            <h1 className="text-lg font-bold text-on-surface">
              {t('সদস্য ও ডিপোজিট', 'Members & Deposits')}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="month"
              value={billingMonth}
              onChange={(e) => setBillingMonth(e.target.value)}
              className="px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-xs font-semibold"
            />
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="flex items-center gap-1.5 bg-primary text-on-primary hover:bg-primary-container px-4 py-2 rounded-lg text-xs font-semibold"
            >
              <span className="material-symbols-outlined text-base">add</span>
              {t('নতুন ডিপোজিট জমা দিন', 'Add Deposit')}
            </button>
          </div>
        </div>

        {/* Members Table */}
        <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-5 space-y-3">
          <h2 className="text-base font-bold text-on-surface">
            {t('মেস সদস্য তালিকা', 'Mess Members')}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-surface-container-low border-b border-outline-variant/40 text-xs font-semibold text-on-surface-variant uppercase">
                  <th className="p-3">{t('নাম', 'Name')}</th>
                  <th className="p-3">{t('ফোন', 'Phone')}</th>
                  <th className="p-3">{t('রোল', 'Role')}</th>
                  <th className="p-3">{t('স্ট্যাটাস', 'Status')}</th>
                  {isManager && <th className="p-3 text-right">{t('অ্যাকশন', 'Actions')}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/25">
                {(members || []).map((m: any) => (
                  <tr key={m.id}>
                    <td className="p-3 font-semibold">
                      {lang === 'bn' ? m.user.fullNameBn || m.user.fullName : m.user.fullName}
                    </td>
                    <td className="p-3 text-xs">{m.user.phone}</td>
                    <td className="p-3 text-xs">
                      {isManager && m.status === 'ACTIVE' && m.userId !== user?.id ? (
                        <select
                          value={m.role}
                          onChange={(e) =>
                            updateMember.mutate({
                              id: m.id,
                              status: 'ACTIVE',
                              role: e.target.value,
                            })
                          }
                          className="px-2 py-1 rounded border border-outline-variant/50 bg-surface-container-low text-xs font-semibold"
                        >
                          <option value="MESS_MEMBER">MESS MEMBER</option>
                          <option value="MEAL_MANAGER">MEAL MANAGER</option>
                          <option value="MESS_MANAGER">MESS MANAGER</option>
                        </select>
                      ) : (
                        m.role.replace('_', ' ')
                      )}
                    </td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                          m.status === 'ACTIVE'
                            ? 'bg-primary-fixed text-on-primary-fixed border-primary/20'
                            : 'bg-error-container text-on-error-container border-error/20'
                        }`}
                      >
                        {m.status}
                      </span>
                    </td>
                    {isManager && (
                      <td className="p-3 text-right space-x-2">
                        {m.status === 'PENDING' && (
                          <>
                            <button
                              type="button"
                              onClick={() => updateMember.mutate({ id: m.id, status: 'ACTIVE' })}
                              className="px-2.5 py-1 rounded-md bg-primary text-on-primary text-xs font-semibold"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => updateMember.mutate({ id: m.id, status: 'REJECTED' })}
                              className="px-2.5 py-1 rounded-md bg-error-container text-on-error-container text-xs font-semibold"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Deposits Table */}
        <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-on-surface">
              {t('ডিপোজিট ইতিহাস', 'Deposit History')} ({billingMonth})
            </h2>
            <div className="flex flex-wrap gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-outline-variant/50 bg-surface-container-low text-xs font-semibold"
              >
                <option value="ALL">{t('সকল স্ট্যাটাস', 'All Status')}</option>
                <option value="VERIFIED">VERIFIED</option>
                <option value="PENDING">PENDING</option>
                <option value="REJECTED">REJECTED</option>
              </select>
              <select
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-outline-variant/50 bg-surface-container-low text-xs font-semibold"
              >
                <option value="ALL">{t('সকল মাধ্যম', 'All Methods')}</option>
                <option value="BKASH">bKash</option>
                <option value="NAGAD">Nagad</option>
                <option value="ROCKET">Rocket</option>
                <option value="CASH">Cash</option>
                <option value="BANK">Bank</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-surface-container-low border-b border-outline-variant/40 text-xs font-semibold text-on-surface-variant uppercase">
                  <th className="p-3">{t('তারিখ', 'Date')}</th>
                  <th className="p-3">{t('সদস্য', 'Member')}</th>
                  <th className="p-3">{t('মাধ্যম ও রেফারেন্স', 'Method & Ref')}</th>
                  <th className="p-3 text-right">{t('পরিমাণ (BDT)', 'Amount (BDT)')}</th>
                  <th className="p-3 text-center">{t('স্ট্যাটাস', 'Status')}</th>
                  {isManager && <th className="p-3 text-right">{t('ভেরিফাই', 'Verify')}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/25">
                {filteredDeposits.map((d: any) => (
                  <tr key={d.id}>
                    <td className="p-3 text-xs">{formatDateDDMMYYYY(d.depositDate)}</td>
                    <td className="p-3 font-semibold">
                      {lang === 'bn'
                        ? d.member?.user?.fullNameBn || d.member?.user?.fullName
                        : d.member?.user?.fullName}
                    </td>
                    <td className="p-3 text-xs">
                      {d.paymentMethod} {d.transactionRef ? `• ${d.transactionRef}` : ''}
                    </td>
                    <td className="p-3 text-right font-bold tabular-nums">
                      {formatBDT(d.amount, lang)}
                    </td>
                    <td className="p-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                          d.status === 'VERIFIED'
                            ? 'bg-primary-fixed text-on-primary-fixed border-primary/20'
                            : d.status === 'PENDING'
                            ? 'bg-tertiary-fixed text-on-tertiary-fixed border-tertiary/20'
                            : 'bg-error-container text-on-error-container border-error/20'
                        }`}
                      >
                        {d.status}
                      </span>
                    </td>
                    {isManager && (
                      <td className="p-3 text-right space-x-2">
                        {d.status === 'PENDING' && (
                          <>
                            <button
                              type="button"
                              onClick={() => verifyDeposit.mutate({ id: d.id, status: 'VERIFIED' })}
                              className="px-2.5 py-1 rounded-md bg-primary text-on-primary text-xs font-semibold"
                            >
                              Verify
                            </button>
                            <button
                              type="button"
                              onClick={() => verifyDeposit.mutate({ id: d.id, status: 'REJECTED' })}
                              className="px-2.5 py-1 rounded-md bg-error-container text-on-error-container text-xs font-semibold"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {showModal && (
          <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createDeposit.mutate({
                  memberId: memberId || membership?.id,
                  amount,
                  depositDate: getDhakaTodayISO(),
                  paymentMethod,
                  transactionRef: transactionRef || undefined,
                });
              }}
              className="bg-surface-container-lowest border border-outline-variant/50 rounded-xl p-6 w-full max-w-md space-y-4 shadow-lg"
            >
              <h3 className="text-base font-bold text-on-surface">
                {t('নতুন ডিপোজিট এন্ট্রি', 'New Deposit Entry')}
              </h3>
              {isManager && (
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t('সদস্য', 'Member')}
                  </label>
                  <select
                    value={memberId || membership?.id || ''}
                    onChange={(e) => setMemberId(e.target.value)}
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
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t('পরিমাণ (৳)', 'Amount (৳)')}
                  </label>
                  <input
                    type="number"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="2000"
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t('মাধ্যম', 'Method')}
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
                  >
                    <option value="BKASH">bKash</option>
                    <option value="NAGAD">Nagad</option>
                    <option value="ROCKET">Rocket</option>
                    <option value="CASH">Cash</option>
                    <option value="BANK">Bank</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  {t('TrxID / রেফারেন্স (ঐচ্ছিক)', 'TrxID / Reference (Optional)')}
                </label>
                <input
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  placeholder="BKS9X281A"
                  className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-xs font-semibold"
                >
                  {t('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold"
                >
                  {t('জমা দিন', 'Submit')}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
