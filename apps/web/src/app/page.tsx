'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/providers/AppProviders';

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    if (user.platformRole === 'SUPER_ADMIN') {
      router.replace('/admin');
      return;
    }
    const active = user.memberships.find((m) => m.status === 'ACTIVE');
    if (!active) {
      router.replace('/join-mess');
      return;
    }
    if (active.role === 'MESS_MEMBER') {
      router.replace('/member-portal');
    } else {
      router.replace('/dashboard');
    }
  }, [user, loading, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary-container text-on-primary flex items-center justify-center animate-pulse">
          <span className="material-symbols-outlined">apartment</span>
        </div>
        <p className="text-sm text-on-surface-variant font-medium">
          Smart Mess লোড হচ্ছে...
        </p>
      </div>
    </div>
  );
}
