'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AppShell } from '@/components/AppShell';
import { MessQrCard } from '@/components/MessQrCard';
import { useAuth } from '@/providers/AppProviders';
import { apiFetch } from '@/lib/api';

export default function SettingsPage() {
  const { activeMessId, lang, setLang, t } = useAuth();
  const queryClient = useQueryClient();

  const { data: mess } = useQuery({
    queryKey: ['mess-detail', activeMessId],
    queryFn: () => apiFetch(`/messes/${activeMessId}`),
    enabled: !!activeMessId,
  });

  const [breakfastWeight, setBreakfastWeight] = useState('0.50');
  const [lunchWeight, setLunchWeight] = useState('1.00');
  const [dinnerWeight, setDinnerWeight] = useState('1.00');
  const [sharedExpenseMode, setSharedExpenseMode] = useState<'EQUAL' | 'BY_MEALS'>('EQUAL');
  const [autoMealOn, setAutoMealOn] = useState(true);
  const [fixedMonthlyBudget, setFixedMonthlyBudget] = useState('3000.00');
  const [nextDayCutoffTime, setNextDayCutoffTime] = useState('22:00');

  useEffect(() => {
    if (mess?.mealSetting) {
      setBreakfastWeight(mess.mealSetting.breakfastWeight);
      setLunchWeight(mess.mealSetting.lunchWeight);
      setDinnerWeight(mess.mealSetting.dinnerWeight);
      setSharedExpenseMode(mess.mealSetting.sharedExpenseMode);
      setAutoMealOn(Boolean(mess.mealSetting.autoMealOn));
      if (mess.mealSetting.fixedMonthlyBudget) setFixedMonthlyBudget(mess.mealSetting.fixedMonthlyBudget);
      if (mess.mealSetting.nextDayCutoffTime) setNextDayCutoffTime(mess.mealSetting.nextDayCutoffTime);
    }
  }, [mess]);

  const saveSettings = useMutation({
    mutationFn: () =>
      apiFetch(`/messes/${activeMessId}/settings`, {
        method: 'PATCH',
        body: JSON.stringify({
          breakfastWeight,
          lunchWeight,
          dinnerWeight,
          sharedExpenseMode,
          autoMealOn,
          fixedMonthlyBudget,
          nextDayCutoffTime,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mess-detail', activeMessId] });
      toast.success(t('মেস সেটিংস সংরক্ষিত হয়েছে', 'Mess settings saved'));
    },
    onError: (err: any) => toast.error(err.message),
  });

  const generateInvite = useMutation({
    mutationFn: () =>
      apiFetch(`/messes/${activeMessId}/invitations`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mess-detail', activeMessId] });
      toast.success(t('নতুন ইনভাইট কোড তৈরি হয়েছে', 'New invitation code generated'));
    },
    onError: (err: any) => toast.error(err.message),
  });

  return (
    <AppShell>
      <div className="w-full grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 bg-surface-container-lowest border border-outline-variant/40 p-6 rounded-xl space-y-5">
          <div>
            <h1 className="text-lg font-bold text-on-surface">
              {t('মেস সেটিংস', 'Mess Settings')}
            </h1>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                {t('সকালের ওয়েট (Breakfast)', 'Breakfast Weight')}
              </label>
              <select
                value={breakfastWeight}
                onChange={(e) => setBreakfastWeight(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
              >
                <option value="0.50">0.50 (Half)</option>
                <option value="1.00">1.00 (Full)</option>
                <option value="0.00">0.00 (Off)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                {t('দুপুরের ওয়েট (Lunch)', 'Lunch Weight')}
              </label>
              <select
                value={lunchWeight}
                onChange={(e) => setLunchWeight(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
              >
                <option value="1.00">1.00 (Full)</option>
                <option value="0.50">0.50 (Half)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                {t('রাতের ওয়েট (Dinner)', 'Dinner Weight')}
              </label>
              <select
                value={dinnerWeight}
                onChange={(e) => setDinnerWeight(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
              >
                <option value="1.00">1.00 (Full)</option>
                <option value="0.50">0.50 (Half)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                {t('শেয়ার্ড খরচ বণ্টন', 'Shared Expense Split')}
              </label>
              <select
                value={sharedExpenseMode}
                onChange={(e) => setSharedExpenseMode(e.target.value as any)}
                className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
              >
                <option value="EQUAL">{t('সমানভাবে ভাগ (Equal)', 'Equal Split')}</option>
                <option value="BY_MEALS">{t('মিল অনুপাতে (By Meals)', 'Proportional to Meals')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                {t('ডিফল্ট অটো মিল', 'Default Auto Meal')}
              </label>
              <select
                value={autoMealOn ? 'true' : 'false'}
                onChange={(e) => setAutoMealOn(e.target.value === 'true')}
                className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
              >
                <option value="true">{t('চালু (Auto ON)', 'Enabled (Auto ON)')}</option>
                <option value="false">{t('বন্ধ (Manual)', 'Disabled (Manual)')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                {t('অ্যাপের ভাষা (Language)', 'Interface Language')}
              </label>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as 'bn' | 'en')}
                className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
              >
                <option value="bn">বাংলা (Bangla)</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                {t('মাসিক ফিক্সড মিল বাজেট (৳)', 'Fixed Monthly Meal Budget (৳)')}
              </label>
              <input
                type="number"
                value={fixedMonthlyBudget}
                onChange={(e) => setFixedMonthlyBudget(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                {t('পরবর্তী দিনের মিল কাটঅফ সময়', 'Next-Day Meal Cutoff (24h)')}
              </label>
              <input
                type="time"
                value={nextDayCutoffTime}
                onChange={(e) => setNextDayCutoffTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => saveSettings.mutate()}
            disabled={saveSettings.isPending}
            className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container"
          >
            {saveSettings.isPending ? t('সংরক্ষণ হচ্ছে...', 'Saving...') : t('সেটিংস সংরক্ষণ করুন', 'Save Settings')}
          </button>
        </div>

        <div className="xl:col-span-5 bg-surface-container-lowest border border-outline-variant/40 p-6 rounded-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-on-surface">
              {t('আমন্ত্রণ কোড (Invitation Codes)', 'Invitation Codes')}
            </h2>
            <button
              type="button"
              onClick={() => generateInvite.mutate()}
              className="px-3.5 py-2 rounded-lg border border-primary/30 bg-primary-fixed/40 hover:bg-primary-fixed text-xs font-semibold text-primary"
            >
              + {t('নতুন কোড তৈরি করুন', 'Generate Code')}
            </button>
          </div>
          <div className="space-y-3">
            {(mess?.invitations || []).map((inv: any) => (
              <MessQrCard
                key={inv.id}
                code={inv.code}
                messName={`${mess?.nameBn || mess?.name} (${t('ব্যবহৃত:', 'Used:')} ${inv.usedCount}/${inv.maxUses})`}
              />
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
