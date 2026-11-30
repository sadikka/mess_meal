'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import jsQR from 'jsqr';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/providers/AppProviders';

function extractInviteCode(raw: string): string {
  const trimmed = raw.trim();
  try {
    const url = new URL(trimmed);
    const param = url.searchParams.get('code');
    if (param) return param.toUpperCase();
  } catch {}
  return trimmed.toUpperCase();
}

function JoinMessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading, refreshUser, t } = useAuth();

  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const qCode = searchParams.get('code');
    if (qCode) setCode(qCode.toUpperCase());
  }, [searchParams]);

  const stopCamera = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setScanning(false);
  };

  useEffect(() => () => stopCamera(), []);

  const startCameraScan = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error(t('ক্যামেরা সাপোর্ট করছে না, QR ছবি আপলোড করুন', 'Camera not supported, upload QR image'));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setScanning(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
          requestAnimationFrame(tickScan);
        }
      }, 100);
    } catch {
      toast.error(t('ক্যামেরা অনুমতি পাওয়া যায়নি', 'Camera permission denied'));
    }
  };

  const tickScan = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imgData.data, imgData.width, imgData.height);
        if (decoded?.data) {
          const extracted = extractInviteCode(decoded.data);
          setCode(extracted);
          stopCamera();
          toast.success(t(`QR স্ক্যান সম্পন্ন: ${extracted}`, `QR scanned: ${extracted}`));
          return;
        }
      }
    }
    rafRef.current = requestAnimationFrame(tickScan);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imgData.data, imgData.width, imgData.height);
      if (decoded?.data) {
        const extracted = extractInviteCode(decoded.data);
        setCode(extracted);
        toast.success(t(`QR কোড পাওয়া গেছে: ${extracted}`, `QR decoded: ${extracted}`));
      } else {
        toast.error(t('ছবিতে কোনো QR কোড পাওয়া যায়নি', 'No QR code found in image'));
      }
    };
    img.src = URL.createObjectURL(file);
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      const target = code ? `/join-mess?code=${encodeURIComponent(code)}` : '/join-mess';
      router.push(`/login?redirect=${encodeURIComponent(target)}`);
      return;
    }
    setLoading(true);
    try {
      await apiFetch('/messes/join', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      await refreshUser();
      toast.success(t('মেসে যোগদানের আবেদন পাঠানো হয়েছে!', 'Join request submitted!'));
      router.push('/member-portal');
    } catch (err: any) {
      toast.error(err.message || t('কোডটি সঠিক নয়', 'Invalid code'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface p-4 sm:p-6">
      <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant/40 p-6 sm:p-8 rounded-xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary text-on-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined">qr_code_scanner</span>
          </div>
          <div>
            <h1 className="text-lg font-bold text-on-surface">
              {t('মেসে যোগ দিন', 'Join a Mess')}
            </h1>
            <p className="text-xs text-on-surface-variant">
              {t('QR স্ক্যান করুন অথবা ইনভাইট কোড লিখুন', 'Scan QR or enter invite code')}
            </p>
          </div>
        </div>

        {!authLoading && !user && (
          <div className="p-3 rounded-lg border border-primary/30 bg-primary-fixed/40 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-on-primary-fixed">
              {t('যোগ দিতে প্রথমে লগইন করুন', 'Sign in first to join')}
            </span>
            <Link
              href={`/login?redirect=${encodeURIComponent(
                code ? `/join-mess?code=${code}` : '/join-mess',
              )}`}
              className="px-3 py-1.5 rounded-md bg-primary text-on-primary font-semibold shrink-0"
            >
              {t('লগইন / রেজিস্টার', 'Login')}
            </Link>
          </div>
        )}

        {/* QR Scanner Controls */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={scanning ? stopCamera : startCameraScan}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-outline-variant/50 bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-on-surface"
          >
            <span className="material-symbols-outlined text-base text-primary">
              {scanning ? 'videocam_off' : 'photo_camera'}
            </span>
            <span>{scanning ? t('ক্যামেরা বন্ধ', 'Stop Camera') : t('QR স্ক্যান করুন', 'Scan QR')}</span>
          </button>

          <label className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-outline-variant/50 bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-on-surface cursor-pointer">
            <span className="material-symbols-outlined text-base text-primary">upload_file</span>
            <span>{t('QR ছবি আপলোড', 'Upload QR')}</span>
            <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
          </label>
        </div>

        {scanning && (
          <div className="rounded-xl overflow-hidden border border-primary/40 bg-black relative">
            <video ref={videoRef} className="w-full h-56 object-cover" playsInline muted />
            <canvas ref={canvasRef} className="hidden" />
          </div>
        )}

        <form onSubmit={handleJoin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
              {t('ইনভাইট কোড', 'Invitation Code')}
            </label>
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="SATATA2026"
              className="w-full px-4 py-2.5 rounded-lg border border-outline-variant/50 bg-surface-container-low text-base font-mono font-bold tracking-widest uppercase focus:outline-none focus:border-primary"
            />
          </div>
          <button
            disabled={loading}
            type="submit"
            className="w-full py-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-semibold text-sm transition-colors"
          >
            {loading
              ? t('যাচাই হচ্ছে...', 'Submitting...')
              : user
              ? t('মেসে যোগ দিন', 'Join Mess')
              : t('লগইন করে যোগ দিন', 'Login & Join')}
          </button>
        </form>

        <div className="pt-3 border-t border-outline-variant/30 flex items-center justify-between text-xs">
          <Link href="/create-mess" className="font-semibold text-primary hover:underline">
            + {t('নতুন মেস তৈরি', 'Create Mess')}
          </Link>
          <Link href="/dashboard" className="text-on-surface-variant hover:text-on-surface">
            {t('ড্যাশবোর্ড →', 'Dashboard →')}
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function JoinMessPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-surface" />}>
      <JoinMessContent />
    </Suspense>
  );
}
