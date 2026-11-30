'use client';

import { useEffect } from 'react';
import { io, Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getAccessToken } from '@/lib/api';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || '';

export function useMessSocket(messId: string | null) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!messId) return;
    const isLocalhost =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1');
    const targetUrl = SOCKET_URL || (isLocalhost ? 'http://localhost:4000' : '');
    if (!targetUrl) return;

    const token = getAccessToken();
    if (!token) return;

    const socket: Socket = io(targetUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      socket.emit('joinMess', messId);
    });

    socket.on('meal:updated', () => {
      queryClient.invalidateQueries({ queryKey: ['meals', messId] });
      queryClient.invalidateQueries({ queryKey: ['accounting', messId] });
    });

    socket.on('bazar:created', () => {
      queryClient.invalidateQueries({ queryKey: ['bazar', messId] });
      queryClient.invalidateQueries({ queryKey: ['accounting', messId] });
      toast.info('নতুন বাজার এন্ট্রি যুক্ত হয়েছে');
    });

    socket.on('bazar:reversed', () => {
      queryClient.invalidateQueries({ queryKey: ['bazar', messId] });
      queryClient.invalidateQueries({ queryKey: ['accounting', messId] });
    });

    socket.on('deposit:updated', () => {
      queryClient.invalidateQueries({ queryKey: ['deposits', messId] });
      queryClient.invalidateQueries({ queryKey: ['accounting', messId] });
      toast.success('ডিপোজিট তথ্য আপডেট হয়েছে');
    });

    socket.on('statement:closed', () => {
      queryClient.invalidateQueries({ queryKey: ['accounting', messId] });
      toast.info('মাসিক হিসাব ক্লোজ করা হয়েছে');
    });

    socket.on('member:updated', () => {
      queryClient.invalidateQueries({ queryKey: ['members', messId] });
    });

    socket.on('bazar:scheduleUpdated', () => {
      queryClient.invalidateQueries({ queryKey: ['bazar-schedule', messId] });
      queryClient.invalidateQueries({ queryKey: ['my-ledger', messId] });
    });

    socket.on('notification:new', (notif: any) => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      if (notif?.title) toast.info(notif.title);
    });

    return () => {
      socket.disconnect();
    };
  }, [messId, queryClient]);
}
