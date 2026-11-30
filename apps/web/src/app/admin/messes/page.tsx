'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AppShell } from '@/components/AppShell';
import { MessQrCard } from '@/components/MessQrCard';
import { useAuth } from '@/providers/AppProviders';
import { apiFetch } from '@/lib/api';

export default function AdminMessesPage() {
  const { t } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [division, setDivision] = useState('ALL');
  const [qrInvite, setQrInvite] = useState<{ code: string; messName: string } | null>(null);

  const { data: messes } = useQuery({
    queryKey: ['admin-messes', search, division],
    queryFn: () =>
      apiFetch(`/admin/messes?search=${encodeURIComponent(search)}&division=${division}`),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/admin/messes/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-messes'] });
      toast.success(t('স্ট্যাটাস আপডেট হয়েছে', 'Status updated'));
    },
  });

  const generateQrMutation = useMutation({
    mutationFn: async (m: any) => {
      const inv = await apiFetch(`/admin/messes/${m.id}/invitations`, { method: 'POST' });
      return { code: inv.code, messName: m.nameBn || m.name };
    },
    onSuccess: (data) => {
      setQrInvite(data);
    },
    onError: (err: any) => toast.error(err.message),
  });

  return (
    <AppShell variant="admin">
      <div className="space-y-6">
        <div className="bg-surface-container-lowest border border-outline-variant/40 p-5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="text-lg font-bold text-on-surface">
            {t('সকল মেস ডিরেক্টরি', 'All Messes Directory')}
          </h1>
          <div className="flex flex-wrap gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('মেসের নাম বা কোড...', 'Search mess or code...')}
              className="px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
            />
            <select
              value={division}
              onChange={(e) => setDivision(e.target.value)}
              className="px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
            >
              <option value="ALL">{t('সকল বিভাগ', 'All Divisions')}</option>
              <option value="Dhaka">Dhaka</option>
              <option value="Chattogram">Chattogram</option>
              <option value="Rajshahi">Rajshahi</option>
              <option value="Sylhet">Sylhet</option>
            </select>
          </div>
        </div>

        <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-surface-container-low border-b border-outline-variant/40 text-xs font-semibold text-on-surface-variant uppercase">
                  <th className="p-4">{t('মেস', 'Mess')}</th>
                  <th className="p-4">{t('এলাকা', 'Area')}</th>
                  <th className="p-4">{t('প্ল্যান', 'Plan')}</th>
                  <th className="p-4">{t('সদস্য', 'Members')}</th>
                  <th className="p-4">{t('স্ট্যাটাস', 'Status')}</th>
                  <th className="p-4 text-right">{t('অ্যাকশন', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/25">
                {(messes || []).map((m: any) => (
                  <tr key={m.id}>
                    <td className="p-4">
                      <p className="font-semibold">{m.nameBn || m.name}</p>
                      <p className="text-xs text-on-surface-variant font-mono">{m.code}</p>
                    </td>
                    <td className="p-4 text-xs">{m.area || m.division}</td>
                    <td className="p-4 text-xs font-semibold">{m.subscriptionTier}</td>
                    <td className="p-4 text-xs">{m._count?.members ?? 0}</td>
                    <td className="p-4">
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
                    <td className="p-4 text-right space-x-3">
                      <button
                        type="button"
                        onClick={() => generateQrMutation.mutate(m)}
                        className="text-xs font-semibold text-secondary hover:underline"
                      >
                        {t('QR ইনভাইট', 'Invite QR')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateMutation.mutate({
                            id: m.id,
                            status: m.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                          })
                        }
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        {m.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {qrInvite && (
          <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
            <div className="bg-surface-container-lowest border border-outline-variant/50 rounded-xl p-6 w-full max-w-md space-y-4 shadow-lg">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-on-surface">
                  {t('মেস ইনভাইট QR কোড', 'Mess Invite QR Code')}
                </h3>
                <button
                  type="button"
                  onClick={() => setQrInvite(null)}
                  className="p-1 rounded-lg hover:bg-surface-container"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
              <MessQrCard code={qrInvite.code} messName={qrInvite.messName} />
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
