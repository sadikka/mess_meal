'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function AdminHealthPage() {
  const { data } = useQuery({
    queryKey: ['admin-health'],
    queryFn: () => apiFetch('/admin/health'),
  });

  return (
    <AppShell variant="admin">
      <div className="space-y-6">
        <div className="bg-surface-container-lowest p-5 rounded-xl shadow-sm">
          <h1 className="text-lg font-bold text-on-surface">সিস্টেম হেলথ ও অডিট লগ</h1>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm">
            <span className="text-xs text-outline">API Status</span>
            <p className="text-xl font-bold text-primary mt-1">{data?.status || '...'}</p>
          </div>
          <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm">
            <span className="text-xs text-outline">Database</span>
            <p className="text-xl font-bold text-primary mt-1">{data?.database || '...'}</p>
          </div>
          <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm">
            <span className="text-xs text-outline">Uptime</span>
            <p className="text-xl font-bold mt-1">{data?.uptimeSeconds ?? 0}s</p>
          </div>
          <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm">
            <span className="text-xs text-outline">Memory (RSS)</span>
            <p className="text-xl font-bold mt-1">{data?.memoryMb ?? 0} MB</p>
          </div>
        </div>

        <div className="bg-surface-container-lowest p-5 rounded-xl shadow-sm space-y-3">
          <h2 className="text-base font-bold text-on-surface">প্ল্যাটফর্ম অডিট ট্রেল</h2>
          <div className="space-y-2">
            {(data?.auditLogs || []).map((log: any) => (
              <div key={log.id} className="p-3 rounded-lg bg-surface-container-low text-xs flex justify-between">
                <span>
                  <strong className="text-primary">{log.action}</strong> — {log.entityType} ({log.entityId})
                </span>
                <span className="text-on-surface-variant">{log.user?.email || 'System'}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
