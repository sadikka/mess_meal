'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<'request' | 'verify'>('request');
  const [identifier, setIdentifier] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ identifier }),
      });
      if (res.devOtp) setDevOtp(res.devOtp);
      toast.success(res.message);
      setStep('verify');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ identifier, otpCode, newPassword }),
      });
      toast.success('পাসওয়ার্ড সফলভাবে রিসেট হয়েছে!');
      router.push('/login');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface p-6">
      <div className="w-full max-w-md bg-surface-container-lowest p-8 rounded-2xl shadow-sm space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-fixed text-on-primary-fixed flex items-center justify-center">
            <span className="material-symbols-outlined">lock_reset</span>
          </div>
          <div>
            <h1 className="text-lg font-bold text-on-surface">পাসওয়ার্ড পুনরুদ্ধার (OTP)</h1>
            <p className="text-xs text-on-surface-variant">
              আপনার নিবন্ধিত ইমেইল বা মোবাইল নম্বরে ৬-অঙ্কের ওটিপি পাঠান
            </p>
          </div>
        </div>

        {step === 'request' ? (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                ইমেইল বা মোবাইল নম্বর
              </label>
              <input
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="tanvir@satata-mess.bd"
                className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <button
              disabled={loading}
              type="submit"
              className="w-full py-2.5 rounded-lg bg-primary text-on-primary font-semibold text-sm hover:bg-primary-container"
            >
              {loading ? 'পাঠানো হচ্ছে...' : 'ওটিপি পাঠান'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            {devOtp && (
              <div className="p-3 rounded-lg bg-primary-fixed text-on-primary-fixed text-xs font-semibold">
                Dev Mode OTP: <span className="font-mono text-sm">{devOtp}</span>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                ৬-অঙ্কের ওটিপি কোড
              </label>
              <input
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="123456"
                className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low text-sm font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                নতুন পাসওয়ার্ড
              </label>
              <input
                required
                type="password"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <button
              disabled={loading}
              type="submit"
              className="w-full py-2.5 rounded-lg bg-primary text-on-primary font-semibold text-sm hover:bg-primary-container"
            >
              {loading ? 'যাচাই হচ্ছে...' : 'পাসওয়ার্ড পরিবর্তন করুন'}
            </button>
          </form>
        )}

        <div className="text-center">
          <Link href="/login" className="text-xs font-semibold text-primary hover:underline">
            ← লগইন পেজে ফিরে যান
          </Link>
        </div>
      </div>
    </div>
  );
}
