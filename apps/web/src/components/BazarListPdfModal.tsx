'use client';

import React, { useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { toast } from 'sonner';
import { formatBDT, formatDateDDMMYYYY } from '@smart-mess/shared';
import { useAuth } from '@/providers/AppProviders';

export interface PlannedBazarItem {
  itemName: string;
  quantity: string;
  unit: string;
  estimatedPrice: string;
}

export const DEFAULT_BANGLA_BAZAR_ITEMS: PlannedBazarItem[] = [
  { itemName: 'মিনিকেট চাল (Miniket Rice)', quantity: '10', unit: 'kg', estimatedPrice: '720' },
  { itemName: 'রুই / পাঙ্গাস মাছ (Fish)', quantity: '3', unit: 'kg', estimatedPrice: '950' },
  { itemName: 'ব্রয়লার মুরগি (Chicken)', quantity: '3', unit: 'kg', estimatedPrice: '630' },
  { itemName: 'মসুর ডাল (Lentils)', quantity: '2', unit: 'kg', estimatedPrice: '280' },
  { itemName: 'সয়াবিন তেল (Soybean Oil)', quantity: '2', unit: 'L', estimatedPrice: '350' },
  { itemName: 'পেঁয়াজ, রসুন ও আদা (Onion/Garlic)', quantity: '2', unit: 'kg', estimatedPrice: '260' },
  { itemName: 'আলু ও মৌসুমি সবজি (Potato & Veg)', quantity: '5', unit: 'kg', estimatedPrice: '320' },
];

interface BazarListPdfModalProps {
  schedule: any;
  messName: string;
  onClose: () => void;
}

export function BazarListPdfModal({ schedule, messName, onClose }: BazarListPdfModalProps) {
  const { lang, t } = useAuth();
  const sheetRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);

  const items: PlannedBazarItem[] =
    Array.isArray(schedule?.plannedItems) && schedule.plannedItems.length > 0
      ? schedule.plannedItems
      : DEFAULT_BANGLA_BAZAR_ITEMS;

  const totalEst = items.reduce((sum, it) => sum + Number(it.estimatedPrice || 0), 0);

  const handleDownloadPdf = async () => {
    if (!sheetRef.current) return;
    setDownloading(true);
    try {
      const canvas = await html2canvas(sheetRef.current, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const imgWidth = pageWidth - 20;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      pdf.addImage(imgData, 'PNG', 10, 10, imgWidth, imgHeight);
      const dateStr = String(schedule.scheduledDate).slice(0, 10);
      pdf.save(`bazar-list-${dateStr}.pdf`);
      toast.success(t('বাজার লিস্ট PDF ডাউনলোড হয়েছে', 'Bazar list PDF downloaded'));
    } catch {
      toast.error(t('PDF তৈরি করা যায়নি', 'Failed to generate PDF'));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-surface-container-lowest border border-outline-variant/50 rounded-xl w-full max-w-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-outline-variant/40 bg-surface-container-low">
          <h3 className="text-sm font-bold text-on-surface">
            {t('বাজার লিস্ট প্রিভিউ ও PDF', 'Bazar List Preview & PDF')}
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-base">picture_as_pdf</span>
              {downloading ? t('তৈরি হচ্ছে...', 'Generating...') : t('PDF সেভ করুন', 'Save as PDF')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg border border-outline-variant/40 hover:bg-surface-container text-on-surface-variant"
            >
              <span className="material-symbols-outlined text-lg">close</span>
            </button>
          </div>
        </div>

        {/* Printable PDF Sheet */}
        <div className="p-5 max-h-[75vh] overflow-y-auto bg-white">
          <div ref={sheetRef} className="p-6 bg-white text-[#124e48] border border-[#a7eae4] rounded-lg space-y-5">
            <div className="flex items-start justify-between border-b-2 border-[#ff9f1c] pb-4">
              <div>
                <h2 className="text-xl font-bold text-[#124e48]">{messName}</h2>
                <p className="text-xs text-[#229088] font-semibold mt-0.5">
                  Smart Mess BD — {t('নির্ধারিত বাজার তালিকা', 'Assigned Bazar List')}
                </p>
              </div>
              <div className="text-right text-xs space-y-1">
                <p>
                  <span className="text-[#229088]">{t('তারিখ:', 'Date:')}</span>{' '}
                  <strong>{formatDateDDMMYYYY(schedule.scheduledDate)}</strong>
                </p>
                <p>
                  <span className="text-[#229088]">{t('স্ট্যাটাস:', 'Status:')}</span>{' '}
                  <strong>{schedule.status}</strong>
                </p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#f4fcfc] border border-[#cbf3f0] flex flex-wrap justify-between gap-2 text-xs">
              <div>
                <span className="text-[#229088]">{t('দায়িত্বপ্রাপ্ত সদস্য:', 'Assigned Member:')}</span>{' '}
                <strong className="text-sm text-[#124e48]">
                  {schedule.member?.user?.fullNameBn || schedule.member?.user?.fullName}
                </strong>
              </div>
              {schedule.member?.user?.phone && (
                <div>
                  <span className="text-[#229088]">{t('ফোন:', 'Phone:')}</span>{' '}
                  <strong>{schedule.member.user.phone}</strong>
                </div>
              )}
            </div>

            {schedule.notes && (
              <p className="text-xs text-[#704100] bg-[#ffecd1] px-3 py-2 rounded border border-[#ffd9a3]">
                <strong>{t('নোট:', 'Notes:')}</strong> {schedule.notes}
              </p>
            )}

            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#eafaf9] border-y border-[#a7eae4] text-[#124e48] uppercase font-bold">
                  <th className="p-2.5">#</th>
                  <th className="p-2.5">{t('পণ্যের নাম', 'Item Name')}</th>
                  <th className="p-2.5 text-right">{t('পরিমাণ', 'Qty')}</th>
                  <th className="p-2.5">{t('একক', 'Unit')}</th>
                  <th className="p-2.5 text-right">{t('আনুমানিক মূল্য (৳)', 'Est. Price (৳)')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dff7f6]">
                {items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="p-2.5 text-[#229088]">{idx + 1}</td>
                    <td className="p-2.5 font-semibold">{it.itemName}</td>
                    <td className="p-2.5 text-right tabular-nums">{it.quantity}</td>
                    <td className="p-2.5">{it.unit}</td>
                    <td className="p-2.5 text-right font-semibold tabular-nums">
                      {formatBDT(it.estimatedPrice, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#ffecd1] border-t-2 border-[#ff9f1c] font-bold text-sm">
                  <td colSpan={4} className="p-3 text-right text-[#704100]">
                    {t('মোট আনুমানিক বাজেট:', 'Total Estimated Budget:')}
                  </td>
                  <td className="p-3 text-right tabular-nums text-[#704100]">
                    {formatBDT(totalEst, lang)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
