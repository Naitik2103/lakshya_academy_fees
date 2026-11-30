import { useEffect, useState } from 'react';
import { Download, Printer, Share2 } from 'lucide-react';
import { apiRequest, downloadProtectedFile } from '../../lib/api';
import { formatDate, formatInr } from '../../lib/utils';
import { LakshyaLogo } from '../brand/LakshyaLogo';
import { Button, Modal, Skeleton } from '../ui/Primitives';
import { useToast } from '../ui/Toast';

export interface ReceiptRecord {
  id: string;
  receiptNumber: string;
  feePaymentId: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  className: string;
  courseName: string;
  amountPaid: string | number;
  paymentMethod: string;
  previousBalance: string | number;
  remainingBalance: string | number;
  transactionRef?: string | null;
  paymentDate: string;
  issuedBy: string;
  branch?: {
    name: string;
    address: string;
    city: string;
    pincode: string;
    phone: string;
    email: string;
  };
}

interface ReceiptModalProps {
  receiptId: string | null;
  onClose: () => void;
}

export function ReceiptModal({ receiptId, onClose }: ReceiptModalProps) {
  const [data, setData] = useState<{
    receipt: ReceiptRecord;
    settings?: {
      academyName: string;
      tagline: string;
      gstNumber?: string | null;
      receiptFooterNote: string;
      authorizedSignatory: string;
    };
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (!receiptId) {
      setData(null);
      return;
    }
    setLoading(true);
    apiRequest<{ receipt: ReceiptRecord; settings: any }>(`/receipts/${receiptId}`)
      .then((res) => setData(res))
      .catch(() => toast({ title: 'Could not load receipt', variant: 'error' }))
      .finally(() => setLoading(false));
  }, [receiptId, toast]);

  const handleDownloadPdf = async () => {
    if (!data?.receipt) return;
    try {
      await downloadProtectedFile(
        `/receipts/${data.receipt.id}/pdf`,
        `${data.receipt.receiptNumber}.pdf`
      );
      toast({ title: 'PDF receipt downloaded', variant: 'success' });
    } catch {
      toast({ title: 'PDF download failed', variant: 'error' });
    }
  };

  const handleShare = async () => {
    if (!data?.receipt) return;
    const summary = `Lakshya Academy Official Fee Receipt ${data.receipt.receiptNumber}\nStudent: ${data.receipt.studentName} (${data.receipt.studentCode})\nAmount Paid: ${formatInr(data.receipt.amountPaid)}\nRemaining Balance: ${formatInr(data.receipt.remainingBalance)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `Receipt ${data.receipt.receiptNumber}`, text: summary });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(summary);
    toast({ title: 'Receipt summary copied to clipboard', variant: 'info' });
  };

  return (
    <Modal
      open={Boolean(receiptId)}
      onClose={onClose}
      title="Official Fee Receipt"
      description="Verified financial record from Lakshya Academy"
      size="lg"
    >
      {loading || !data ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-end gap-2 no-print">
            <Button variant="outline" size="sm" onClick={handleShare}>
              <Share2 className="h-3.5 w-3.5" />
              Share
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              Print
            </Button>
            <Button variant="primary" size="sm" onClick={handleDownloadPdf}>
              <Download className="h-3.5 w-3.5" />
              Download PDF
            </Button>
          </div>

          {/* Printable Financial Document */}
          <div className="rounded-xl border border-[#CBD5E1] bg-white overflow-hidden">
            <div className="h-2 bg-[#142B4A]" />
            <div className="p-6 sm:p-8 space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
                <div className="space-y-2">
                  <LakshyaLogo />
                  <p className="text-xs text-[#64748B]">
                    {data.receipt.branch?.name} • {data.receipt.branch?.address}, {data.receipt.branch?.city}{' '}
                    {data.receipt.branch?.pincode}
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    {data.receipt.branch?.phone} • {data.receipt.branch?.email}
                    {data.settings?.gstNumber ? ` • GSTIN: ${data.settings.gstNumber}` : ''}
                  </p>
                </div>
                <div className="rounded-lg bg-[#EEF3FF] border border-[#C7D7FE] px-4 py-3 text-left sm:text-right shrink-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#3157C8]">
                    Official Receipt
                  </p>
                  <p className="font-display text-base font-bold text-[#142B4A] mt-0.5 tabular-nums">
                    {data.receipt.receiptNumber}
                  </p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    Date: {formatDate(data.receipt.paymentDate)}
                  </p>
                </div>
              </div>

              {/* Student & Payment Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-[#E5E9F0] bg-[#FAFBFD] p-4 text-xs">
                <div className="space-y-2">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#64748B]">Student Name</span>
                    <span className="font-semibold text-[#182230]">{data.receipt.studentName}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#64748B]">Student ID</span>
                    <span className="font-semibold text-[#142B4A] tabular-nums">
                      {data.receipt.studentCode}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#64748B]">Course</span>
                    <span className="font-semibold text-[#182230] text-right">
                      {data.receipt.courseName}
                    </span>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#64748B]">Class</span>
                    <span className="font-semibold text-[#182230]">{data.receipt.className}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#64748B]">Payment Method</span>
                    <span className="font-semibold text-[#182230]">
                      {data.receipt.paymentMethod.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#64748B]">Transaction ID</span>
                    <span className="font-mono text-[11px] font-semibold text-[#142B4A]">
                      {data.receipt.transactionRef || data.receipt.feePaymentId.slice(0, 12)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Breakdown Table */}
              <div className="overflow-hidden rounded-xl border border-[#E2E8F0]">
                <div className="bg-[#142B4A] text-white px-4 py-2.5 flex justify-between text-xs font-semibold uppercase tracking-wider">
                  <span>Fee Particulars</span>
                  <span>Amount</span>
                </div>
                <div className="divide-y divide-[#F1F5F9] text-sm">
                  <div className="px-4 py-3 flex justify-between">
                    <span className="text-[#64748B]">Previous Outstanding Balance</span>
                    <span className="font-semibold tabular-nums text-[#182230]">
                      {formatInr(data.receipt.previousBalance)}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between bg-emerald-50/50">
                    <span className="font-semibold text-[#182230]">Amount Paid</span>
                    <span className="font-bold tabular-nums text-emerald-700">
                      {formatInr(data.receipt.amountPaid)}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between bg-[#F3F5F8]">
                    <span className="font-bold text-[#142B4A]">Remaining Balance</span>
                    <span className="font-bold tabular-nums text-[#142B4A]">
                      {formatInr(data.receipt.remainingBalance)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Signature & Footer */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pt-4">
                <div className="inline-flex items-center rounded-md bg-[#EEF3FF] px-3 py-1.5 text-xs font-semibold text-[#3157C8]">
                  {Number(data.receipt.remainingBalance) <= 0
                    ? 'PAID IN FULL'
                    : 'PARTIAL PAYMENT VERIFIED'}
                </div>
                <div className="text-left sm:text-right">
                  <div className="w-48 border-b border-[#142B4A] ml-auto mb-1.5" />
                  <p className="text-xs font-bold text-[#142B4A]">
                    {data.settings?.authorizedSignatory || 'Controller of Finance & Admissions'}
                  </p>
                  <p className="text-[11px] text-[#64748B]">Issued by {data.receipt.issuedBy}</p>
                </div>
              </div>

              <p className="border-t border-[#E5E9F0] pt-4 text-center text-[11px] text-[#64748B]">
                {data.settings?.receiptFooterNote}
              </p>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
