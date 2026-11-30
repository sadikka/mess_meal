'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { formatBDT } from '@smart-mess/shared';
import { useAuth } from '@/providers/AppProviders';
import { useMessSocket } from '@/hooks/useMessSocket';
import { apiFetch, uploadBlobFile } from '@/lib/api';
import { ProfileAvatar } from '@/components/ProfileAvatar';

interface AppShellProps {
  children: React.ReactNode;
  variant?: 'mess' | 'admin';
  mealRate?: string;
}

export function AppShell({ children, variant = 'mess', mealRate }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, activeMessId, setActiveMessId, refreshUser, logout, lang, setLang, t, loading } =
    useAuth();
  const queryClient = useQueryClient();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setCollapsed(localStorage.getItem('sm_sidebar_collapsed') === 'true');
    }
  }, []);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('sm_sidebar_collapsed', String(next));
    }
  };

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiFetch('/notifications'),
    enabled: !!user,
    refetchInterval: 60_000,
  });

  const markNotifRead = async (id: string) => {
    await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  // Profile edit state
  const [fullName, setFullName] = useState('');
  const [fullNameBn, setFullNameBn] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setFullNameBn(user.fullNameBn || '');
      setPhone(user.phone || '');
      setAvatarUrl(user.avatarUrl || null);
      setPendingAvatarFile(null);
      setAvatarPreviewUrl(null);
    }
  }, [user]);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) {
        URL.revokeObjectURL(avatarPreviewUrl);
      }
    };
  }, [avatarPreviewUrl]);

  useMessSocket(variant === 'mess' ? activeMessId : null);

  const activeMembership = user?.memberships.find((m) => m.messId === activeMessId);

  const messNav: { href: string; label: string; icon: string; badge?: string }[] = [
    { href: '/dashboard', label: t('ওভারভিউ ড্যাশবোর্ড', 'Overview Dashboard'), icon: 'dashboard' },
    { href: '/meals', label: t('মিল ব্যবস্থাপনা', 'Meal Management'), icon: 'restaurant', badge: 'ON/OFF' },
    { href: '/bazar', label: t('বাজার ও খরচ', 'Bazar & Expenses'), icon: 'shopping_cart' },
    { href: '/deposits', label: t('সদস্য ও ডিপোজিট', 'Member & Deposits'), icon: 'group' },
    { href: '/accounting', label: t('মাসিক হিসাব', 'Monthly Accounting'), icon: 'receipt_long' },
    { href: '/member-portal', label: t('সদস্য পোর্টাল', 'Member Portal'), icon: 'badge' },
    { href: '/settings', label: t('সেটিংস ও নিয়ম', 'Settings & Rules'), icon: 'settings' },
  ];

  const adminNav: { href: string; label: string; icon: string; badge?: string }[] = [
    { href: '/admin', label: t('প্ল্যাটফর্ম ওভারভিউ', 'Platform Overview'), icon: 'query_stats' },
    { href: '/admin/messes', label: t('সকল মেস ডিরেক্টরি', 'All Messes Directory'), icon: 'domain' },
    { href: '/admin/billing', label: t('সাবস্ক্রিপশন ও বিলিং', 'Subscriptions & Billing'), icon: 'payments' },
    { href: '/admin/users', label: t('ইউজার ও ম্যানেজার', 'User & Manager Directory'), icon: 'manage_accounts' },
    { href: '/admin/health', label: t('সিস্টেম হেলথ ও লগ', 'System Health & Settings'), icon: 'tune' },
  ];

  const navItems = variant === 'admin' ? adminNav : messNav;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    const match = navItems.find((item) => item.label.toLowerCase().includes(q));
    if (match) {
      router.push(match.href);
      setSearchQuery('');
    } else if (q.includes('meal') || q.includes('মিল')) {
      router.push('/meals');
    } else if (q.includes('bazar') || q.includes('বাজার')) {
      router.push('/bazar');
    } else if (q.includes('dep') || q.includes('ডিপোজিট')) {
      router.push('/deposits');
    } else {
      toast.info(t(`"${searchQuery}" এর জন্য পেজ ফিল্টার করুন`, `Try searching: Meals, Bazar, Deposits`));
    }
  };

  const closeProfileModal = () => {
    setProfileOpen(false);
    setPendingAvatarFile(null);
    setAvatarPreviewUrl(null);
    if (user) {
      setFullName(user.fullName || '');
      setFullNameBn(user.fullNameBn || '');
      setPhone(user.phone || '');
      setAvatarUrl(user.avatarUrl || null);
    }
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      toast.error(t('শুধুমাত্র JPG, PNG বা WebP ছবি আপলোড করুন', 'Please upload a JPG, PNG, or WebP image'));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error(t('ছবির সাইজ ৫ এমবি এর কম হতে হবে', 'Image must be smaller than 5 MB'));
      return;
    }

    setPendingAvatarFile(file);
    setAvatarPreviewUrl(URL.createObjectURL(file));
  };

  const handleRemoveAvatar = () => {
    setPendingAvatarFile(null);
    setAvatarPreviewUrl(null);
    setAvatarUrl(null);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      let nextAvatarUrl = avatarUrl;
      if (pendingAvatarFile) {
        const uploaded = await uploadBlobFile(pendingAvatarFile, 'avatars');
        nextAvatarUrl = uploaded.url;
      }

      await apiFetch('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName,
          fullNameBn,
          phone,
          avatarUrl: nextAvatarUrl,
        }),
      });
      await refreshUser();
      setPendingAvatarFile(null);
      setAvatarPreviewUrl(null);
      setProfileOpen(false);
      toast.success(t('প্রোফাইল সফলভাবে আপডেট হয়েছে', 'Profile updated successfully'));
    } catch (err: any) {
      toast.error(err.message || t('আপডেট করা যায়নি', 'Failed to update profile'));
    } finally {
      setSavingProfile(false);
    }
  };

  const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => {
    const isRail = collapsed && !isMobile;
    return (
      <div className="flex flex-col h-full justify-between bg-surface-container-lowest border-r border-outline-variant/40">
        <div className={`flex flex-col flex-1 ${isRail ? 'overflow-visible' : 'overflow-y-auto'}`}>
          <div className={`p-3 pb-2 ${isRail ? 'flex flex-col items-center' : 'p-4 pb-2'}`}>
            <div className={`flex items-center ${isRail ? 'flex-col gap-2 mb-2' : 'justify-between mb-4'}`}>
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center text-on-primary shrink-0">
                  <span className="material-symbols-outlined text-[20px]">apartment</span>
                </div>
                {!isRail && (
                  <div className="flex flex-col">
                    <span className="text-[16px] font-bold text-primary tracking-tight">
                      Smart Mess
                    </span>
                    <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                      {variant === 'admin' ? t('সুপার অ্যাডমিন', 'Super Admin') : 'Operations BD'}
                    </span>
                  </div>
                )}
              </div>

              {!isMobile && (
                <button
                  type="button"
                  onClick={toggleCollapsed}
                  title={isRail ? t('সাইডবার বড় করুন', 'Expand Sidebar') : t('সাইডবার ছোট করুন', 'Collapse Sidebar')}
                  className="p-1.5 rounded-lg border border-outline-variant/40 bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
                >
                  <span className="material-symbols-outlined text-lg">
                    {isRail ? 'chevron_right' : 'chevron_left'}
                  </span>
                </button>
              )}

              {isMobile && (
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="lg:hidden p-1.5 rounded-lg border border-outline-variant/40 text-on-surface-variant hover:bg-surface-container"
                >
                  <span className="material-symbols-outlined text-lg">close</span>
                </button>
              )}
            </div>

            {!isRail && variant === 'mess' && activeMembership && (
              <div className="p-2.5 bg-surface-container-low border border-outline-variant/40 rounded-lg">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="material-symbols-outlined text-primary text-lg shrink-0">
                    domain
                  </span>
                  {user && user.memberships.length > 1 ? (
                    <select
                      value={activeMessId || ''}
                      onChange={(e) => setActiveMessId(e.target.value)}
                      className="w-full bg-transparent text-sm font-semibold text-on-surface truncate focus:outline-none cursor-pointer"
                    >
                      {user.memberships.map((m) => (
                        <option key={m.messId} value={m.messId}>
                          {lang === 'bn' ? m.messNameBn || m.messName : m.messName}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-sm font-semibold text-on-surface truncate">
                      {lang === 'bn'
                        ? activeMembership.messNameBn || activeMembership.messName
                        : activeMembership.messName}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2 text-on-surface-variant">
                  <span className="text-xs font-mono truncate">{activeMembership.messCode}</span>
                  <span className="bg-primary-fixed text-on-primary-fixed border border-primary/20 text-[10px] font-semibold px-2 py-0.5 rounded-md whitespace-nowrap">
                    {activeMembership.role.replace('_', ' ')}
                  </span>
                </div>
              </div>
            )}
          </div>

          <nav className={`flex-1 py-2 space-y-1 ${isRail ? 'px-2 overflow-visible' : 'px-2.5'}`}>
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`group relative flex items-center ${
                    isRail ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2.5'
                  } rounded-lg border transition-colors text-sm font-medium ${
                    active
                      ? 'bg-primary text-on-primary border-primary'
                      : 'border-transparent text-on-surface-variant hover:bg-surface-container-low hover:border-outline-variant/40 hover:text-on-surface'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="material-symbols-outlined text-[20px] shrink-0">{item.icon}</span>
                    {!isRail && <span className="truncate">{item.label}</span>}
                  </div>
                  {!isRail && item.badge && (
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 ${
                        active
                          ? 'bg-on-primary/20 text-on-primary'
                          : 'bg-secondary-container text-on-secondary-container'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {isRail && (
                    <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-lg bg-inverse-surface text-inverse-on-surface text-xs font-semibold whitespace-nowrap shadow-md z-50">
                      {item.label}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className={`p-3 space-y-2 border-t border-outline-variant/40 ${isRail ? 'px-2' : ''}`}>
          {user?.platformRole === 'SUPER_ADMIN' && (
            <Link
              href={variant === 'admin' ? '/dashboard' : '/admin'}
              className={`group relative flex items-center justify-center gap-1.5 w-full py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-primary text-xs font-semibold hover:bg-surface-container`}
            >
              <span className="material-symbols-outlined text-base">swap_horiz</span>
              {!isRail && (
                <span>
                  {variant === 'admin'
                    ? t('মেস অপারেশন ভিউ', 'Mess Operations View')
                    : t('সুপার অ্যাডমিন পোর্টাল', 'Super Admin Portal')}
                </span>
              )}
              {isRail && (
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-lg bg-inverse-surface text-inverse-on-surface text-xs font-semibold whitespace-nowrap shadow-md z-50">
                  {variant === 'admin' ? t('মেস অপারেশন', 'Mess View') : t('সুপার অ্যাডমিন', 'Admin Portal')}
                </span>
              )}
            </Link>
          )}
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className={`group relative flex items-center ${
              isRail ? 'justify-center px-2' : 'gap-2 px-3'
            } w-full py-2 rounded-lg border border-outline-variant/40 bg-surface-container-low text-on-surface hover:bg-surface-container transition-colors text-xs font-semibold`}
          >
            <span className="material-symbols-outlined text-base text-primary">manage_accounts</span>
            {!isRail && <span>{t('প্রোফাইল ও অ্যাকাউন্ট', 'Profile & Account')}</span>}
            {isRail && (
              <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-lg bg-inverse-surface text-inverse-on-surface text-xs font-semibold whitespace-nowrap shadow-md z-50">
                {t('প্রোফাইল ও অ্যাকাউন্ট', 'Profile & Account')}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={logout}
            className={`group relative flex items-center ${
              isRail ? 'justify-center px-2' : 'gap-2 px-3'
            } w-full py-2 rounded-lg border border-error/20 text-error hover:bg-error-container hover:text-on-error-container transition-colors text-xs font-semibold`}
          >
            <span className="material-symbols-outlined text-base">logout</span>
            {!isRail && <span>{t('লগআউট', 'Log out')}</span>}
            {isRail && (
              <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-lg bg-inverse-surface text-inverse-on-surface text-xs font-semibold whitespace-nowrap shadow-md z-50">
                {t('লগআউট', 'Log out')}
              </span>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex fixed left-0 top-0 h-screen z-40 flex-col transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-72'
        }`}
      >
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="w-72 h-full bg-surface-container-lowest">
            <SidebarContent isMobile />
          </div>
          <div className="flex-1 bg-black/40" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Column */}
      <div
        className={`flex flex-col min-h-screen min-w-0 transition-all duration-200 ${
          collapsed ? 'lg:pl-20' : 'lg:pl-72'
        }`}
      >
        {/* Sticky Top Header (Never overlaps main content) */}
        <header className="sticky top-0 z-30 h-16 bg-surface-container-lowest border-b border-outline-variant/40 px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-1 min-w-0 max-w-md">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-outline-variant/40 bg-surface-container-low text-on-surface shrink-0"
            >
              <span className="material-symbols-outlined text-xl">menu</span>
            </button>
            <form onSubmit={handleSearchSubmit} className="relative w-full hidden sm:block">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg">
                search
              </span>
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-surface-container-low border border-outline-variant/40 rounded-lg pl-9 pr-3 py-1.5 text-xs text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
                placeholder={t('পেজ খুঁজুন (মিল, বাজার, ডিপোজিট)...', 'Jump to page (Meals, Bazar, Deposits)...')}
                type="text"
              />
            </form>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {mealRate !== undefined && (
              <div className="hidden md:flex items-center gap-1.5 bg-primary-fixed text-on-primary-fixed border border-primary/25 px-3 py-1.5 rounded-lg">
                <span className="material-symbols-outlined text-base">trending_up</span>
                <span className="text-xs font-semibold whitespace-nowrap">
                  {t('মিল রেট:', 'Meal Rate:')} {formatBDT(mealRate, lang)}
                </span>
              </div>
            )}

            {/* EN / BN Language Toggle */}
            <div className="flex items-center rounded-lg border border-outline-variant/50 bg-surface-container-low p-0.5">
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  lang === 'bn' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  lang === 'en' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                EN
              </button>
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative p-2 rounded-lg border border-outline-variant/50 bg-surface-container-low hover:bg-surface-container text-on-surface"
                title={t('নোটিফিকেশন', 'Notifications')}
              >
                <span className="material-symbols-outlined text-lg">notifications</span>
                {(notifData?.unreadCount ?? 0) > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-error text-on-error text-[10px] font-bold flex items-center justify-center">
                    {notifData.unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-surface-container-lowest border border-outline-variant/50 rounded-xl shadow-lg z-50 p-3 space-y-2">
                  <div className="flex items-center justify-between border-b border-outline-variant/30 pb-2">
                    <span className="text-xs font-bold text-on-surface">
                      {t('নোটিফিকেশন', 'Notifications')}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch('/notifications/read-all', { method: 'POST' });
                        queryClient.invalidateQueries({ queryKey: ['notifications'] });
                      }}
                      className="text-[11px] font-semibold text-primary hover:underline"
                    >
                      {t('সব পঠিত', 'Mark all read')}
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-1.5">
                    {(notifData?.items || []).map((n: any) => (
                      <div
                        key={n.id}
                        onClick={() => markNotifRead(n.id)}
                        className={`p-2.5 rounded-lg border text-xs cursor-pointer ${
                          n.isRead
                            ? 'bg-surface-container-low/50 border-outline-variant/25 text-on-surface-variant'
                            : 'bg-primary-fixed/40 border-primary/30 text-on-surface'
                        }`}
                      >
                        <p className="font-semibold">{n.title}</p>
                        <p className="text-[11px] mt-0.5">{n.message}</p>
                      </div>
                    ))}
                    {(!notifData?.items || notifData.items.length === 0) && (
                      <p className="text-xs text-on-surface-variant py-4 text-center">
                        {t('কোনো নোটিফিকেশন নেই', 'No notifications')}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Interactive Profile Badge */}
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="flex items-center gap-2 px-2 py-1 rounded-lg border border-outline-variant/40 bg-surface-container-low hover:bg-surface-container transition-colors text-left"
              title={t('প্রোফাইল এডিট করুন', 'Manage Profile')}
            >
              <ProfileAvatar
                src={user?.avatarUrl}
                name={user?.fullName}
                className="w-7 h-7 rounded-md bg-primary text-on-primary text-xs"
              />
              <div className="hidden xl:flex flex-col min-w-0">
                <span className="text-xs font-semibold text-on-surface truncate max-w-[130px]">
                  {lang === 'bn' ? user?.fullNameBn || user?.fullName || 'User' : user?.fullName || 'User'}
                </span>
                <span className="text-[10px] text-on-surface-variant truncate">
                  {user?.platformRole === 'SUPER_ADMIN'
                    ? 'Super Admin'
                    : activeMembership?.role.replace('_', ' ') || 'Member'}
                </span>
              </div>
              <span className="material-symbols-outlined text-base text-on-surface-variant hidden sm:inline">
                expand_more
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full p-4 lg:p-6 min-w-0">
          {variant === 'mess' && !loading && user && !activeMembership ? (
            <div className="max-w-lg mx-auto my-10 bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-6 space-y-4 text-center">
              <div className="w-12 h-12 rounded-xl bg-primary-fixed text-on-primary-fixed mx-auto flex items-center justify-center">
                <span className="material-symbols-outlined text-2xl">hourglass_top</span>
              </div>
              <h2 className="text-base font-bold text-on-surface">
                {user.memberships.some((m) => m.status === 'PENDING')
                  ? t('মেস অনুমোদনের অপেক্ষায় আছে', 'Membership Pending Approval')
                  : t('আপনি এখনো কোনো মেসে যুক্ত নন', 'No Active Mess Yet')}
              </h2>
              <p className="text-xs text-on-surface-variant">
                {user.memberships.some((m) => m.status === 'PENDING')
                  ? t(
                      'ম্যানেজার অনুমোদন করলে ড্যাশবোর্ড চালু হবে। অথবা নতুন একটি মেস তৈরি করতে পারেন।',
                      'Your join request is awaiting manager approval, or you can create your own mess.',
                    )
                  : t(
                      'শুরু করতে ইনভাইট কোড দিয়ে মেসে যোগ দিন অথবা নিজেই নতুন মেস তৈরি করুন।',
                      'Join a mess with an invite code or create a new mess to get started.',
                    )}
              </p>
              <div className="flex items-center justify-center gap-3 pt-1">
                <Link
                  href="/join-mess"
                  className="px-4 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-xs font-semibold"
                >
                  {t('কোড দিয়ে যোগ দিন', 'Join Mess')}
                </Link>
                <Link
                  href="/create-mess"
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container"
                >
                  {t('নতুন মেস তৈরি করুন', 'Create Mess')}
                </Link>
              </div>
            </div>
          ) : (
            <div className="w-full min-w-0">{children}</div>
          )}
        </main>
      </div>

      {/* Profile Management Modal */}
      {profileOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-outline-variant/50 rounded-xl p-6 w-full max-w-md space-y-5 shadow-lg">
            <div className="flex items-center justify-between border-b border-outline-variant/30 pb-3">
              <div className="flex items-center gap-2.5">
                <ProfileAvatar
                  src={avatarPreviewUrl || avatarUrl}
                  name={fullName || user?.fullName}
                  className="w-10 h-10 rounded-lg bg-primary text-on-primary text-sm"
                />
                <div>
                  <h3 className="text-base font-bold text-on-surface">
                    {t('প্রোফাইল ব্যবস্থাপনা', 'Profile Management')}
                  </h3>
                  <p className="text-xs text-on-surface-variant">{user?.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeProfileModal}
                className="p-1 rounded-lg hover:bg-surface-container text-on-surface-variant"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-3.5">
              <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-surface-container-low border border-outline-variant/40">
                <div className="flex items-center gap-3 min-w-0">
                  <ProfileAvatar
                    src={avatarPreviewUrl || avatarUrl}
                    name={fullName || user?.fullName}
                    className="w-14 h-14 rounded-xl bg-primary text-on-primary text-lg border border-outline-variant/40"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-on-surface">
                      {t('প্রোফাইল ছবি', 'Profile Picture')}
                    </p>
                    <p className="text-[11px] text-on-surface-variant truncate">
                      {pendingAvatarFile
                        ? pendingAvatarFile.name
                        : t('JPG, PNG বা WebP (সর্বোচ্চ ৫ এমবি)', 'JPG, PNG, or WebP (max 5 MB)')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleAvatarChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={savingProfile}
                    className="px-2.5 py-1.5 rounded-lg border border-primary/30 bg-primary-fixed/40 hover:bg-primary-fixed text-xs font-semibold text-primary"
                  >
                    {t('ছবি বাছাই', 'Upload')}
                  </button>
                  {(avatarPreviewUrl || avatarUrl) && (
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      disabled={savingProfile}
                      className="px-2 py-1.5 rounded-lg border border-error/25 text-xs font-semibold text-error hover:bg-error-container"
                      title={t('ছবি সরান', 'Remove picture')}
                    >
                      <span className="material-symbols-outlined text-sm leading-none align-middle">
                        delete
                      </span>
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  {t('পূর্ণ নাম (English)', 'Full Name (English)')}
                </label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  {t('নাম (বাংলায়)', 'Full Name (Bangla)')}
                </label>
                <input
                  value={fullNameBn}
                  onChange={(e) => setFullNameBn(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  {t('মোবাইল নম্বর', 'Phone Number')}
                </label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-sm focus:outline-none focus:border-primary"
                />
              </div>

              <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">{t('প্ল্যাটফর্ম রোল:', 'Platform Role:')}</span>
                  <span className="font-semibold text-on-surface">{user?.platformRole}</span>
                </div>
                {activeMembership && (
                  <div className="flex justify-between">
                    <span className="text-on-surface-variant">{t('বর্তমান মেস:', 'Active Mess:')}</span>
                    <span className="font-semibold text-primary">
                      {activeMembership.messNameBn || activeMembership.messName} ({activeMembership.role})
                    </span>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeProfileModal}
                  className="px-4 py-2 rounded-lg border border-outline-variant/50 bg-surface-container-low text-xs font-semibold"
                >
                  {t('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container disabled:opacity-60"
                >
                  {savingProfile ? t('সংরক্ষণ হচ্ছে...', 'Saving...') : t('প্রোফাইল সেভ করুন', 'Save Profile')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
