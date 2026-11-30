'use client';

import React, { useEffect, useState } from 'react';
import { fetchAuthorizedBlobUrl } from '@/lib/api';

interface ProfileAvatarProps {
  src?: string | null;
  name?: string | null;
  className?: string;
}

/** Displays a user avatar from a public URL, object URL, or authenticated private Vercel Blob route. */
export function ProfileAvatar({
  src,
  name,
  className = 'w-7 h-7 rounded-md bg-primary text-on-primary text-xs',
}: ProfileAvatarProps) {
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let createdObjectUrl: string | null = null;
    setFailed(false);

    if (!src) {
      setResolvedSrc(null);
      return;
    }

    if (!src.startsWith('/api/blob')) {
      setResolvedSrc(src);
      return;
    }

    fetchAuthorizedBlobUrl(src)
      .then((objectUrl) => {
        if (!active) {
          if (objectUrl) URL.revokeObjectURL(objectUrl);
          return;
        }
        createdObjectUrl = objectUrl;
        setResolvedSrc(objectUrl);
        if (!objectUrl) setFailed(true);
      })
      .catch(() => {
        if (active) {
          setResolvedSrc(null);
          setFailed(true);
        }
      });

    return () => {
      active = false;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [src]);

  const initial = (name || 'U').charAt(0).toUpperCase();

  return (
    <div
      className={`overflow-hidden flex items-center justify-center font-bold shrink-0 ${className}`}
    >
      {resolvedSrc && !failed ? (
        <img
          src={resolvedSrc}
          alt={name || 'Profile picture'}
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{initial}</span>
      )}
    </div>
  );
}
