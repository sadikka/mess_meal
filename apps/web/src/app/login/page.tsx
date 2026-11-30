'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { apiFetch, setTokens } from '@/lib/api';
import { useAuth } from '@/providers/AppProviders';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get('redirect');
  const { refreshUser, lang, setLang, t } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [loading, setLoading] = useState(false);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  const [fullName, setFullName] = useState('');
  const [fullNameBn, setFullNameBn] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+88017');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState<'MESS_MANAGER' | 'MEAL_MANAGER' | 'MESS_MEMBER' | 'SUPER_ADMIN'>('MESS_MEMBER');
  const [messName, setMessName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [adminSecret, setAdminSecret] = useState('');

  const routeAfterAuth = (authUser: any) => {
    if (redirectTo) {
      router.push(redirectTo);
      return;
    }
    if (authUser.platformRole === 'SUPER_ADMIN') {
      router.push('/admin');
      return;
    }
    const activeMembership = authUser.memberships?.find((m: any) => m.status === 'ACTIVE');
    if (activeMembership) {
      router.push(activeMembership.role === 'MESS_MEMBER' ? '/member-portal' : '/dashboard');
      return;
    }
    router.push('/join-mess');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });
      setTokens(res.accessToken, res.refreshToken);
      await refreshUser();
      toast.success(t('সফলভাবে লগইন হয়েছে!', 'Logged in!'));
      routeAfterAuth(res.user);
    } catch (err: any) {
      toast.error(err.message || t('লগইন ব্যর্থ হয়েছে', 'Login failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          fullNameBn: fullNameBn || undefined,
          email,
          phone,
          password: regPassword,
          role: regRole,
          messName: messName.trim() || undefined,
          inviteCode: inviteCode.trim() || undefined,
          adminSecret: regRole === 'SUPER_ADMIN' ? adminSecret : undefined,
        }),
      });
      setTokens(res.accessToken, res.refreshToken);
      await refreshUser();
      toast.success(t('অ্যাকাউন্ট তৈরি হয়েছে!', 'Account created!'));
      routeAfterAuth(res.user);
    } catch (err: any) {
      toast.error(err.message || t('রেজিস্ট্রেশন ব্যর্থ হয়েছে', 'Registration failed'));
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (demoEmail: string) => {
    setMode('login');
    setIdentifier(demoEmail);
    setPassword('SmartMess@2026');
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:w-[42%] bg-primary text-on-primary p-10 flex-col justify-between grid-pattern">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-on-primary/15 flex items-center justify-center">
            <span className="material-symbols-outlined text-2xl text-primary-fixed">apartment</span>
          </div>
          <div>
            <h2 className="text-xl font-bold">Smart Mess BD</h2>
            <p className="text-xs text-primary-fixed/80">স্মার্ট মেস ম্যানেজমেন্ট</p>
          </div>
        </div>

        <div className="space-y-4 max-w-sm">
          <h1 className="text-3xl font-bold leading-tight">
            {t('সহজ মেস, মিল ও বাজার হিসাব', 'Simple Mess, Meal & Bazar Accounting')}
          </h1>
          <p className="text-sm text-on-primary/80">
            {t('মিল অন/অফ, বাজার এন্ট্রি, ডিপোজিট ও মাসিক হিসাব।', 'Daily meals, bazar, deposits & monthly statements.')}
          </p>
        </div>

        <div className="text-xs text-on-primary/70 flex items-center justify-between">
          <span>Asia/Dhaka</span>
          <span>BDT (৳)</span>
        </div>
      </div>

      {/* Right Auth Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-5">
          <div className="bg-surface-container-lowest border border-outline-variant/40 p-6 sm:p-8 rounded-xl space-y-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-on-surface-variant">
                {t('অ্যাকাউন্ট', 'Account')}
              </span>
              <div className="flex items-center rounded-lg border border-outline-variant/50 bg-surface-container-low p-0.5">
                <button
                  type="button"
                  onClick={() => setLang('bn')}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold ${
                    lang === 'bn' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
                  }`}
                >
                  বাংলা
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold ${
                    lang === 'en' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
                  }`}
                >
                  EN
                </button>
              </div>
            </div>

            <div className="flex rounded-lg border border-outline-variant/40 bg-surface-container-low p-1">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`flex-1 py-2 text-sm font-semibold rounded-md transition-colors ${
                  mode === 'login'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {t('লগইন', 'Sign In')}
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`flex-1 py-2 text-sm font-semibold rounded-md transition-colors ${
                  mode === 'register'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {t('রেজিস্টার', 'Register')}
              </button>
            </div>

            {mode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t('ইমেইল বা ফোন', 'Email or Phone')}
                  </label>
                  <input
                    required
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="tanvir@satata-mess.bd"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-on-surface-variant">
                      {t('পাসওয়ার্ড', 'Password')}
                    </label>
                    <Link
                      href="/forgot-password"
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      {t('ভুলে গেছেন?', 'Forgot?')}
                    </Link>
                  </div>
                  <input
                    required
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm focus:outline-none focus:border-primary"
                  />
                </div>
                <button
                  disabled={loading}
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-semibold text-sm"
                >
                  {loading ? '...' : t('লগইন করুন', 'Sign In')}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      {t('নাম (English)', 'Full Name')}
                    </label>
                    <input
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Md. Elias Ahmed"
                      className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      {t('নাম (বাংলা)', 'Bangla Name')}
                    </label>
                    <input
                      value={fullNameBn}
                      onChange={(e) => setFullNameBn(e.target.value)}
                      placeholder="মোঃ ইলিয়াস"
                      className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t('ইমেইল', 'Email')}
                  </label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="elias@example.bd"
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t('ফোন (+880)', 'Phone (+880)')}
                  </label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t('পাসওয়ার্ড', 'Password')}
                  </label>
                  <input
                    required
                    type="password"
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t('রোল নির্বাচন করুন', 'Select Role')}
                  </label>
                  <select
                    value={regRole}
                    onChange={(e) => setRegRole(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm font-medium"
                  >
                    <option value="MESS_MANAGER">
                      {t('মেস ম্যানেজার (Mess Manager)', 'Mess Manager')}
                    </option>
                    <option value="MEAL_MANAGER">
                      {t('মিল ম্যানেজার (Meal Manager)', 'Meal Manager')}
                    </option>
                    <option value="MESS_MEMBER">
                      {t('মেস সদস্য (Mess Member)', 'Mess Member')}
                    </option>
                    <option value="SUPER_ADMIN">
                      {t('প্ল্যাটফর্ম অ্যাডমিন (Admin)', 'Platform Admin')}
                    </option>
                  </select>
                </div>

                {(regRole === 'MESS_MANAGER' || (regRole === 'MEAL_MANAGER' && !inviteCode.trim())) && (
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      {t('মেসের নাম (ঐচ্ছিক)', 'Mess Name (Optional)')}
                    </label>
                    <input
                      value={messName}
                      onChange={(e) => setMessName(e.target.value)}
                      placeholder={t('যেমন: সততা ছাত্রাবাস', 'e.g. Satata Student Mess')}
                      className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
                    />
                  </div>
                )}

                {(regRole === 'MESS_MEMBER' || regRole === 'MEAL_MANAGER') && (
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      {t('ইনভাইট কোড (ঐচ্ছিক — খালি রাখলে ডেমো/নতুন মেস)', 'Invite Code (Optional)')}
                    </label>
                    <input
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                      placeholder="SATATA2026"
                      className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm font-mono uppercase"
                    />
                  </div>
                )}

                {regRole === 'SUPER_ADMIN' && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-on-surface-variant">
                      {t('অ্যাডমিন সিক্রেট কী (ADMIN_REGISTRATION_SECRET)', 'Admin Secret Key')}
                    </label>
                    <input
                      required
                      type="password"
                      value={adminSecret}
                      onChange={(e) => setAdminSecret(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm"
                    />
                    <p className="text-[11px] text-on-surface-variant">
                      {t(
                        'ডেমো অ্যাডমিন টেস্ট করতে চাইলে নিচের Demo → Admin বাটন ব্যবহার করুন।',
                        'To test Admin without a secret key, use the Demo → Admin button below.',
                      )}
                    </p>
                  </div>
                )}

                <button
                  disabled={loading}
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-semibold text-sm"
                >
                  {loading ? '...' : t('অ্যাকাউন্ট তৈরি করুন', 'Create Account')}
                </button>
              </form>
            )}

            <div className="pt-3 border-t border-outline-variant/30 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-outline">
                Demo
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => fillDemo('tanvir@satata-mess.bd')}
                  className="px-2 py-1.5 rounded-lg border border-outline-variant/40 bg-surface-container-low hover:bg-surface-container text-[11px] font-semibold text-primary"
                >
                  Manager
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('rakib@satata-mess.bd')}
                  className="px-1.5 py-1.5 rounded-lg border border-outline-variant/40 bg-surface-container-low hover:bg-surface-container text-[11px] font-semibold text-primary"
                >
                  Meal Mgr
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('elias@satata-mess.bd')}
                  className="px-2 py-1.5 rounded-lg border border-outline-variant/40 bg-surface-container-low hover:bg-surface-container text-[11px] font-semibold text-secondary"
                >
                  Member
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('admin@smartmess.bd')}
                  className="px-2 py-1.5 rounded-lg border border-outline-variant/40 bg-surface-container-low hover:bg-surface-container text-[11px] font-semibold text-tertiary"
                >
                  Admin
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-4 text-xs text-on-surface-variant">
            <Link href="/join-mess" className="hover:text-primary font-medium">
              {t('QR / কোড দিয়ে যোগ দিন', 'Join via QR / Code')}
            </Link>
            <span>•</span>
            <Link href="/create-mess" className="hover:text-primary font-medium">
              {t('নতুন মেস তৈরি', 'Create Mess')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-surface" />}>
      <LoginContent />
    </Suspense>
  );
}
