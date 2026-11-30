'use client';

import React, { useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AppProviders';

interface MessQrCardProps {
  code: string;
  messName?: string;
}

export function MessQrCard({ code, messName }: MessQrCardProps) {
  const { t } = useAuth();
  const wrapRef = useRef<HTMLDivElement>(null);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:4100';
  const joinUrl = `${origin}/join-mess?code=${encodeURIComponent(code)}`;

  const handleDownload = () => {
    const canvas = wrapRef.current?.querySelector('canvas');
    if (!canvas) return;
    const pngUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = `mess-invite-${code}.png`;
    a.click();
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(joinUrl);
    toast.success(t('ইনভাইট লিংক কপি হয়েছে', 'Invite link copied'));
  };

  return (
    <div className="p-4 rounded-xl border border-outline-variant/40 bg-surface-container-low flex flex-col sm:flex-row items-center gap-4">
      <div
        ref={wrapRef}
        className="p-2.5 bg-white rounded-lg border border-outline-variant/40 shrink-0"
      >
        <QRCodeCanvas value={joinUrl} size={128} level="M" />
      </div>
      <div className="flex-1 min-w-0 space-y-2 text-center sm:text-left">
        {messName && <p className="text-xs font-semibold text-on-surface">{messName}</p>}
        <p className="font-mono text-base font-bold text-primary tracking-wider">{code}</p>
        <div className="flex flex-wrap justify-center sm:justify-start gap-2">
          <button
            type="button"
            onClick={handleDownload}
            className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container"
          >
            {t('QR ডাউনলোড', 'Download QR')}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="px-3 py-1.5 rounded-lg border border-outline-variant/50 bg-surface-container-lowest text-xs font-semibold text-on-surface hover:bg-surface-container"
          >
            {t('লিংক কপি', 'Copy Link')}
          </button>
        </div>
      </div>
    </div>
  );
}
