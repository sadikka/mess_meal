'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function AdminUsersPage() {
  const { data: users } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => apiFetch('/admin/users'),
  });

  return (
    <AppShell variant="admin">
      <div className="space-y-6">
        <div className="bg-surface-container-lowest p-5 rounded-xl shadow-sm">
          <h1 className="text-lg font-bold text-on-surface">ইউজার ও ম্যানেজার ডিরেক্টরি</h1>
        </div>
        <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-surface-container-low text-xs font-semibold text-on-surface-variant uppercase">
                <th className="p-4">নাম</th>
                <th className="p-4">ইমেইল</th>
                <th className="p-4">ফোন</th>
                <th className="p-4">রোল</th>
                <th className="p-4">মেস সংখ্যা</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/20">
              {(users || []).map((u: any) => (
                <tr key={u.id}>
                  <td className="p-4 font-semibold">{u.fullNameBn || u.fullName}</td>
                  <td className="p-4 text-xs">{u.email}</td>
                  <td className="p-4 text-xs">{u.phone}</td>
                  <td className="p-4 text-xs font-semibold">{u.platformRole}</td>
                  <td className="p-4 text-xs">{u._count?.memberships ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
