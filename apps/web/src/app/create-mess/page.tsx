'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/providers/AppProviders';

interface RoomDraft {
  roomNo: string;
  floor: string;
  capacity: number;
}

export default function CreateMessPage() {
  const router = useRouter();
  const { user, loading: authLoading, refreshUser, setActiveMessId, t } = useAuth();
  const [step, setStep] = useState<1 | 2>(1);
  const [loading, setLoading] = useState(false);

  // Step 1
  const [name, setName] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [division, setDivision] = useState('Dhaka');
  const [area, setArea] = useState('');
  const [address, setAddress] = useState('');
  const [messType, setMessType] = useState('STUDENT');
  const [monthlyRentPerSeat, setMonthlyRentPerSeat] = useState('4500');

  // Step 2
  const [rooms, setRooms] = useState<RoomDraft[]>([
    { roomNo: '101', floor: '1st Floor', capacity: 4 },
    { roomNo: '102', floor: '1st Floor', capacity: 4 },
  ]);

  const addRoom = () => {
    const nextNo = String(101 + rooms.length);
    setRooms([...rooms, { roomNo: nextNo, floor: '1st Floor', capacity: 4 }]);
  };

  const removeRoom = (idx: number) => {
    setRooms(rooms.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push('/login?redirect=/create-mess');
      return;
    }
    setLoading(true);
    try {
      const created = await apiFetch('/messes', {
        method: 'POST',
        body: JSON.stringify({
          name,
          nameBn: nameBn || undefined,
          division,
          area,
          address,
          messType,
          monthlyRentPerSeat,
          rooms,
        }),
      });
      await refreshUser();
      setActiveMessId(created.id);
      toast.success('নতুন মেস সফলভাবে তৈরি হয়েছে!');
      router.push('/dashboard');
    } catch (err: any) {
      toast.error(err.message || 'মেস তৈরি করা যায়নি');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface py-10 px-4">
      <div className="max-w-2xl mx-auto bg-surface-container-lowest p-8 rounded-2xl shadow-sm space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-primary uppercase tracking-wider">
              ধাপ {step} / ২
            </span>
            <h1 className="text-xl font-bold text-on-surface mt-0.5">
              {step === 1 ? 'নতুন মেস তৈরি করুন' : 'রুম ও সিট সেটআপ (Room & Seat Setup)'}
            </h1>
          </div>
          <div className="flex gap-1.5">
            <span className={`h-2 w-10 rounded-full ${step >= 1 ? 'bg-primary' : 'bg-surface-container'}`} />
            <span className={`h-2 w-10 rounded-full ${step === 2 ? 'bg-primary' : 'bg-surface-container'}`} />
          </div>
        </div>

        {!authLoading && !user && (
          <div className="p-3 rounded-lg border border-primary/30 bg-primary-fixed/40 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-on-primary-fixed">
              {t('নতুন মেস তৈরি করতে প্রথমে লগইন বা রেজিস্টার করুন', 'Sign in or register first to create a mess')}
            </span>
            <Link
              href="/login?redirect=/create-mess"
              className="px-3 py-1.5 rounded-md bg-primary text-on-primary font-semibold shrink-0"
            >
              {t('লগইন / রেজিস্টার', 'Login')}
            </Link>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {step === 1 ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    মেসের নাম (English)
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Satata Student Mess"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    মেসের নাম (বাংলায়)
                  </label>
                  <input
                    value={nameBn}
                    onChange={(e) => setNameBn(e.target.value)}
                    placeholder="সততা ছাত্রাবাস ও মেস"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    বিভাগ (Division)
                  </label>
                  <select
                    value={division}
                    onChange={(e) => setDivision(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-sm"
                  >
                    <option value="Dhaka">Dhaka</option>
                    <option value="Chattogram">Chattogram</option>
                    <option value="Rajshahi">Rajshahi</option>
                    <option value="Sylhet">Sylhet</option>
                    <option value="Khulna">Khulna</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    এলাকা (Area)
                  </label>
                  <input
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="Mirpur-10"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    সিট ভাড়া (BDT)
                  </label>
                  <input
                    type="number"
                    value={monthlyRentPerSeat}
                    onChange={(e) => setMonthlyRentPerSeat(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  সম্পূর্ণ ঠিকানা
                </label>
                <input
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Block-C, Road-4, Mirpur-10, Dhaka-1216"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low text-sm"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    if (!name || !address) {
                      toast.error('মেসের নাম ও ঠিকানা দিন');
                      return;
                    }
                    setStep(2);
                  }}
                  className="px-6 py-2.5 rounded-lg bg-primary text-on-primary font-semibold text-sm hover:bg-primary-container"
                >
                  পরবর্তী ধাপ: রুম ও সিট →
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-3">
                {rooms.map((room, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-3 items-center p-3 rounded-xl bg-surface-container-low"
                  >
                    <div className="col-span-4">
                      <label className="text-[11px] font-semibold text-on-surface-variant">রুম নং</label>
                      <input
                        value={room.roomNo}
                        onChange={(e) => {
                          const next = [...rooms];
                          next[idx].roomNo = e.target.value;
                          setRooms(next);
                        }}
                        className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-surface-container-lowest text-sm"
                      />
                    </div>
                    <div className="col-span-4">
                      <label className="text-[11px] font-semibold text-on-surface-variant">ফ্লোর</label>
                      <input
                        value={room.floor}
                        onChange={(e) => {
                          const next = [...rooms];
                          next[idx].floor = e.target.value;
                          setRooms(next);
                        }}
                        className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-surface-container-lowest text-sm"
                      />
                    </div>
                    <div className="col-span-3">
                      <label className="text-[11px] font-semibold text-on-surface-variant">সিট সংখ্যা</label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={room.capacity}
                        onChange={(e) => {
                          const next = [...rooms];
                          next[idx].capacity = Number(e.target.value);
                          setRooms(next);
                        }}
                        className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-surface-container-lowest text-sm"
                      />
                    </div>
                    <div className="col-span-1 flex justify-end pt-4">
                      <button
                        type="button"
                        onClick={() => removeRoom(idx)}
                        className="text-error hover:bg-error-container p-1.5 rounded-lg"
                      >
                        <span className="material-symbols-outlined text-lg">delete</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={addRoom}
                className="flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
              >
                <span className="material-symbols-outlined text-base">add_circle</span>
                আরও রুম যোগ করুন
              </button>

              <div className="flex items-center justify-between pt-4">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2 rounded-lg bg-surface-container-low text-on-surface text-sm font-semibold"
                >
                  ← পেছনে
                </button>
                <button
                  disabled={loading}
                  type="submit"
                  className="px-6 py-2.5 rounded-lg bg-primary text-on-primary font-semibold text-sm hover:bg-primary-container"
                >
                  {loading ? 'তৈরি হচ্ছে...' : 'মেস তৈরি সম্পন্ন করুন'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
