'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { formatBDT } from '@smart-mess/shared';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function SuperAdminOverviewPage() {
  const { data } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => apiFetch('/admin/overview'),
  });

  return (
    <AppShell variant="admin">
      <div className="space-y-6">
        <div className="flex flex-col gap-1">
          <div className="text-xs text-outline font-semibold">
            প্ল্যাটফর্ম অ্যাডমিন &gt; <span className="text-primary">ওভারভিউ অ্যানালিটিক্স</span>
          </div>
          <h1 className="text-2xl font-bold text-on-surface">
            স্মার্ট মেস কেন্দ্রীয় প্ল্যাটফর্ম ওভারভিউ
          </h1>
          <p className="text-sm text-on-surface-variant">
            সমগ্র বাংলাদেশের সক্রিয় মেস, সদস্য, সাবস্ক্রিপশন ও সিস্টেম মেট্রিক্স
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-xl bg-surface-container-lowest shadow-sm">
            <span className="text-xs text-outline uppercase font-semibold">মোট নিবন্ধিত মেস</span>
            <p className="text-3xl font-bold text-on-surface mt-1">{data?.totalMesses ?? 0}</p>
            <p className="text-xs text-primary mt-2">সক্রিয়: {data?.activeMesses ?? 0}টি</p>
          </div>
          <div className="p-5 rounded-xl bg-surface-container-lowest shadow-sm">
            <span className="text-xs text-outline uppercase font-semibold">মোট সক্রিয় সদস্য</span>
            <p className="text-3xl font-bold text-on-surface mt-1">{data?.totalMembers ?? 0}</p>
            <p className="text-xs text-on-surface-variant mt-2">নিবন্ধিত ইউজার: {data?.totalUsers ?? 0}</p>
          </div>
          <div className="p-5 rounded-xl bg-surface-container-lowest shadow-sm">
            <span className="text-xs text-outline uppercase font-semibold">মাসিক রেভিনিউ (MRR)</span>
            <p className="text-3xl font-bold text-primary mt-1">
              {formatBDT(data?.monthlyRecurringRevenue || 0)}
            </p>
            <p className="text-xs text-on-surface-variant mt-2">সক্রিয় সাবস্ক্রিপশন</p>
          </div>
          <div className="p-5 rounded-xl bg-surface-container-lowest shadow-sm">
            <span className="text-xs text-outline uppercase font-semibold">সিস্টেম স্ট্যাটাস</span>
            <p className="text-3xl font-bold text-secondary mt-1">৯৯.৯%</p>
            <p className="text-xs text-primary mt-2">PostgreSQL Connected</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-surface-container-lowest p-5 rounded-xl shadow-sm space-y-3">
            <h2 className="text-base font-bold text-on-surface">সাম্প্রতিক মেসসমূহ</h2>
            <div className="space-y-2">
              {(data?.recentMesses || []).map((m: any) => (
                <div key={m.id} className="p-3 rounded-lg bg-surface-container-low flex justify-between items-center">
                  <div>
                    <p className="text-sm font-semibold">{m.nameBn || m.name}</p>
                    <p className="text-xs text-on-surface-variant">
                      {m.code} • {m.area || m.division}
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary-fixed text-on-primary-fixed">
                    {m._count?.members ?? 0} সদস্য
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-surface-container-lowest p-5 rounded-xl shadow-sm space-y-3">
            <h2 className="text-base font-bold text-on-surface">সাম্প্রতিক অডিট লগ</h2>
            <div className="space-y-2">
              {(data?.recentLogs || []).slice(0, 8).map((log: any) => (
                <div key={log.id} className="p-3 rounded-lg bg-surface-container-low text-xs flex justify-between">
                  <div>
                    <span className="font-semibold text-primary">{log.action}</span>
                    <span className="text-on-surface-variant"> • {log.entityType}</span>
                  </div>
                  <span className="text-on-surface-variant">{log.user?.fullName || 'System'}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
