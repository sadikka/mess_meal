'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { formatBDT, formatDateDDMMYYYY } from '@smart-mess/shared';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function AdminBillingPage() {
  const { data: subs } = useQuery({
    queryKey: ['admin-subscriptions'],
    queryFn: () => apiFetch('/admin/subscriptions'),
  });

  return (
    <AppShell variant="admin">
      <div className="space-y-6">
        <div className="bg-surface-container-lowest p-5 rounded-xl shadow-sm">
          <h1 className="text-lg font-bold text-on-surface">সাবস্ক্রিপশন ও বিলিং (Subscriptions & Billing)</h1>
          <p className="text-xs text-on-surface-variant">সকল মেসের প্ল্যান এবং পেমেন্ট ইতিহাস</p>
        </div>

        <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-surface-container-low text-xs font-semibold text-on-surface-variant uppercase">
                <th className="p-4">মেস</th>
                <th className="p-4">প্ল্যান</th>
                <th className="p-4">মাধ্যম</th>
                <th className="p-4 text-right">পরিমাণ (BDT)</th>
                <th className="p-4">মেয়াদ শেষ</th>
                <th className="p-4">স্ট্যাটাস</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/20">
              {(subs || []).map((s: any) => (
                <tr key={s.id}>
                  <td className="p-4 font-semibold">{s.mess?.nameBn || s.mess?.name}</td>
                  <td className="p-4 text-xs font-semibold">{s.tier}</td>
                  <td className="p-4 text-xs">{s.paymentMethod} • {s.transactionRef}</td>
                  <td className="p-4 text-right font-bold tabular-nums">{formatBDT(s.amountBdt)}</td>
                  <td className="p-4 text-xs">{formatDateDDMMYYYY(s.endsAt)}</td>
                  <td className="p-4">
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-primary-fixed text-on-primary-fixed">
                      {s.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
