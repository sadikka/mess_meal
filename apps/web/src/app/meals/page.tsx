'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getDhakaTodayISO } from '@smart-mess/shared';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/providers/AppProviders';
import { apiFetch } from '@/lib/api';

export default function MealsPage() {
  const { activeMessId, user, lang, t } = useAuth();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(getDhakaTodayISO());
  const [slotFilter, setSlotFilter] = useState<'ALL' | 'BREAKFAST' | 'LUNCH' | 'DINNER'>('ALL');
  const [memberFilter, setMemberFilter] = useState('ALL');
  const [editTarget, setEditTarget] = useState<any | null>(null);
  const [reason, setReason] = useState('');

  const membership = user?.memberships.find((m) => m.messId === activeMessId);
  const isManager =
    membership?.role === 'MESS_MANAGER' || membership?.role === 'MEAL_MANAGER';

  const { data, isLoading } = useQuery({
    queryKey: ['meals', activeMessId, date],
    queryFn: () => apiFetch(`/messes/${activeMessId}/meals?date=${date}`),
    enabled: !!activeMessId,
  });

  const { data: corrections } = useQuery({
    queryKey: ['meal-corrections', activeMessId],
    queryFn: () => apiFetch(`/messes/${activeMessId}/meals/corrections`),
    enabled: !!activeMessId,
  });

  const toggleMutation = useMutation({
    mutationFn: (payload: any) =>
      apiFetch(`/messes/${activeMessId}/meals/toggle`, {
        method: 'POST',
        body: JSON.stringify({ date, ...payload }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['meals', activeMessId, date] });
      toast.success(t('মিল আপডেট হয়েছে', 'Meal updated'));
    },
    onError: (err: any) => toast.error(err.message),
  });

  const correctMutation = useMutation({
    mutationFn: ({ memberId, body }: any) =>
      apiFetch(`/messes/${activeMessId}/meals/${memberId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['meals', activeMessId, date] });
      queryClient.invalidateQueries({ queryKey: ['meal-corrections', activeMessId] });
      setEditTarget(null);
      setReason('');
      toast.success(t('মিল সংশোধন ও অডিট লগ সংরক্ষিত হয়েছে', 'Meal corrected & audit logged'));
    },
    onError: (err: any) => toast.error(err.message),
  });

  const rows = (data?.rows || []).filter((r: any) => {
    if (memberFilter !== 'ALL' && r.memberId !== memberFilter) return false;
    if (slotFilter === 'BREAKFAST' && !r.breakfast) return false;
    if (slotFilter === 'LUNCH' && !r.lunch) return false;
    if (slotFilter === 'DINNER' && !r.dinner) return false;
    return true;
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-surface-container-lowest border border-outline-variant/40 p-5 rounded-xl">
          <div>
            <h1 className="text-lg font-bold text-on-surface">
              {t('দৈনিক মিল ব্যবস্থাপনা', 'Daily Meal Management')}
            </h1>
            <p className="text-xs text-on-surface-variant">
              {t('সকাল', 'Breakfast')} ({data?.settings?.breakfastWeight ?? '0.50'}),{' '}
              {t('দুপুর', 'Lunch')} ({data?.settings?.lunchWeight ?? '1.00'}),{' '}
              {t('রাত', 'Dinner')} ({data?.settings?.dinnerWeight ?? '1.00'})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={slotFilter}
              onChange={(e) => setSlotFilter(e.target.value as any)}
              className="px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-xs font-semibold text-on-surface"
            >
              <option value="ALL">{t('সকল মিল (All)', 'All Meal Slots')}</option>
              <option value="BREAKFAST">{t('সকাল ON', 'Breakfast ON')}</option>
              <option value="LUNCH">{t('দুপুর ON', 'Lunch ON')}</option>
              <option value="DINNER">{t('রাত ON', 'Dinner ON')}</option>
            </select>

            <select
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-xs font-semibold text-on-surface"
            >
              <option value="ALL">{t('সকল সদস্য', 'All Members')}</option>
              {(data?.rows || []).map((r: any) => (
                <option key={r.memberId} value={r.memberId}>
                  {lang === 'bn' ? r.fullNameBn || r.fullName : r.fullName}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-xs font-semibold focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-surface-container-lowest border border-outline-variant/40 p-4 rounded-xl">
            <span className="text-xs text-on-surface-variant font-semibold">
              {t('সকাল (Breakfast)', 'Breakfast')}
            </span>
            <p className="text-2xl font-bold text-on-surface mt-1">{data?.summary?.breakfast ?? 0}</p>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant/40 p-4 rounded-xl">
            <span className="text-xs text-on-surface-variant font-semibold">
              {t('দুপুর (Lunch)', 'Lunch')}
            </span>
            <p className="text-2xl font-bold text-primary mt-1">{data?.summary?.lunch ?? 0}</p>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant/40 p-4 rounded-xl">
            <span className="text-xs text-on-surface-variant font-semibold">
              {t('রাত (Dinner)', 'Dinner')}
            </span>
            <p className="text-2xl font-bold text-secondary mt-1">{data?.summary?.dinner ?? 0}</p>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant/40 p-4 rounded-xl">
            <span className="text-xs text-on-surface-variant font-semibold">
              {t('মোট ইউনিট', 'Total Units')}
            </span>
            <p className="text-2xl font-bold text-tertiary mt-1">{data?.summary?.totalUnits ?? 0}</p>
          </div>
        </div>

        {/* Meal Matrix Table */}
        <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low border-b border-outline-variant/40 text-xs font-semibold text-on-surface-variant uppercase">
                  <th className="p-4">{t('সদস্য', 'Member')}</th>
                  <th className="p-4 text-center">{t('সকাল', 'Breakfast')}</th>
                  <th className="p-4 text-center">{t('দুপুর', 'Lunch')}</th>
                  <th className="p-4 text-center">{t('রাত', 'Dinner')}</th>
                  <th className="p-4 text-center">{t('অতিথি', 'Guest')}</th>
                  <th className="p-4 text-right">{t('মোট ইউনিট', 'Total Units')}</th>
                  {isManager && <th className="p-4 text-right">{t('সংশোধন', 'Edit')}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/25 text-sm">
                {isLoading && (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-on-surface-variant">
                      {t('লোড হচ্ছে...', 'Loading...')}
                    </td>
                  </tr>
                )}
                {rows.map((row: any) => {
                  const isOwn = row.userId === user?.id;
                  return (
                    <tr key={row.memberId} className="hover:bg-surface-container-low/50">
                      <td className="p-4">
                        <p className="font-semibold text-on-surface">
                          {lang === 'bn' ? row.fullNameBn || row.fullName : row.fullName}
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          {row.role.replace('_', ' ')} {row.roomNo ? `• Room ${row.roomNo}` : ''}
                        </p>
                      </td>
                      {(['breakfast', 'lunch', 'dinner'] as const).map((slot) => (
                        <td key={slot} className="p-4 text-center">
                          <button
                            type="button"
                            disabled={!isOwn || row.isLocked || toggleMutation.isPending}
                            onClick={() => toggleMutation.mutate({ [slot]: !row[slot] })}
                            className={`px-3 py-1 rounded-md border text-xs font-semibold transition-colors ${
                              row[slot]
                                ? 'bg-primary text-on-primary border-primary'
                                : 'bg-surface-container-low text-on-surface-variant border-outline-variant/50'
                            } ${!isOwn ? 'opacity-75 cursor-default' : 'cursor-pointer'}`}
                          >
                            {row[slot] ? 'ON' : 'OFF'}
                          </button>
                        </td>
                      ))}
                      <td className="p-4 text-center text-xs font-semibold text-on-surface-variant">
                        {row.guestBreakfast + row.guestLunch + row.guestDinner}
                      </td>
                      <td className="p-4 text-right font-bold tabular-nums text-on-surface">
                        {row.totalUnits}
                      </td>
                      {isManager && (
                        <td className="p-4 text-right">
                          <button
                            type="button"
                            onClick={() => setEditTarget({ ...row })}
                            className="px-3 py-1.5 rounded-lg border border-primary/30 bg-primary-fixed/40 hover:bg-primary-fixed text-xs font-semibold text-primary"
                          >
                            {t('এডিট', 'Edit')}
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Manager Correction Modal */}
        {editTarget && (
          <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
            <div className="bg-surface-container-lowest border border-outline-variant/50 rounded-xl p-6 w-full max-w-md space-y-4 shadow-lg">
              <h3 className="text-base font-bold text-on-surface">
                {t('মিল সংশোধন:', 'Correct Meal:')}{' '}
                {lang === 'bn' ? editTarget.fullNameBn || editTarget.fullName : editTarget.fullName}
              </h3>

              <div className="grid grid-cols-3 gap-3">
                {(['breakfast', 'lunch', 'dinner'] as const).map((slot) => (
                  <div key={slot} className="p-2.5 rounded-lg border border-outline-variant/40 bg-surface-container-low space-y-2">
                    <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editTarget[slot]}
                        onChange={(e) =>
                          setEditTarget({ ...editTarget, [slot]: e.target.checked })
                        }
                      />
                      <span className="capitalize">{slot}</span>
                    </label>
                    <select
                      value={
                        slot === 'breakfast'
                          ? editTarget.guestBreakfast
                          : slot === 'lunch'
                          ? editTarget.guestLunch
                          : editTarget.guestDinner
                      }
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (slot === 'breakfast') setEditTarget({ ...editTarget, guestBreakfast: val });
                        else if (slot === 'lunch') setEditTarget({ ...editTarget, guestLunch: val });
                        else setEditTarget({ ...editTarget, guestDinner: val });
                      }}
                      className="w-full px-2 py-1 rounded border border-outline-variant/50 bg-surface-container-lowest text-[11px]"
                    >
                      {[0, 1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {t('অতিথি:', 'Guest:')} {n}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  {t('সংশোধনের কারণ (বাধ্যতামূলক)', 'Correction Reason (Required)')}
                </label>
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={t('যেমন: সদস্য ফোন করে মিল অফ করতে বলেছেন', 'e.g., Member called to turn off')}
                  className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="px-4 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-xs font-semibold"
                >
                  {t('বাতিল', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    correctMutation.mutate({
                      memberId: editTarget.memberId,
                      body: {
                        date,
                        breakfast: editTarget.breakfast,
                        lunch: editTarget.lunch,
                        dinner: editTarget.dinner,
                        guestBreakfast: editTarget.guestBreakfast,
                        guestLunch: editTarget.guestLunch,
                        guestDinner: editTarget.guestDinner,
                        reason,
                      },
                    })
                  }
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold"
                >
                  {t('সংরক্ষণ করুন', 'Save Correction')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Recent Corrections Audit Trail */}
        {corrections && corrections.length > 0 && (
          <div className="bg-surface-container-lowest border border-outline-variant/40 p-5 rounded-xl space-y-3">
            <h2 className="text-sm font-bold text-on-surface">
              {t('মিল সংশোধন অডিট লগ', 'Meal Correction Audit Log')}
            </h2>
            <div className="space-y-2">
              {corrections.slice(0, 5).map((c: any) => (
                <div
                  key={c.id}
                  className="p-3 rounded-lg border border-outline-variant/30 bg-surface-container-low text-xs flex flex-wrap justify-between gap-2"
                >
                  <div>
                    <span className="font-semibold">
                      {lang === 'bn'
                        ? c.meal?.member?.user?.fullNameBn || c.meal?.member?.user?.fullName
                        : c.meal?.member?.user?.fullName}
                    </span>
                    <span className="text-on-surface-variant"> — {c.reason}</span>
                  </div>
                  <span className="text-on-surface-variant">
                    {t('সংশোধনকারী:', 'By:')}{' '}
                    {lang === 'bn'
                      ? c.correctedBy?.fullNameBn || c.correctedBy?.fullName
                      : c.correctedBy?.fullName}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
