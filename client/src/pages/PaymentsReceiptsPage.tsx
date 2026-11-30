import React, { useEffect, useState } from 'react';
import { Download, Eye, RotateCcw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, downloadProtectedFile } from '../lib/api';
import { formatDate, formatInr } from '../lib/utils';
import { ReceiptModal } from '../components/receipts/ReceiptModal';
import { DataTable, type ColumnDef } from '../components/ui/DataTable';
import { Badge, Button, FieldLabel, Input, Modal, Select, Skeleton, Textarea } from '../components/ui/Primitives';
import { useToast } from '../components/ui/Toast';

export function PaymentsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [corrTarget, setCorrTarget] = useState<any | null>(null);
  const [corrForm, setCorrForm] = useState({ adjustmentAmount: '', reason: '' });

  const load = () => {
    setLoading(true);
    const q = methodFilter !== 'ALL' ? `?method=${methodFilter}` : '';
    apiRequest<any[]>(`/payments${q}`)
      .then(setPayments)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [methodFilter]);

  const handleCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!corrTarget) return;
    try {
      await apiRequest('/payments/correction', {
        method: 'POST',
        body: JSON.stringify({
          originalPaymentId: corrTarget.id,
          adjustmentAmount: Number(corrForm.adjustmentAmount),
          reason: corrForm.reason,
        }),
      });
      toast({
        title: 'Audit correction entry recorded',
        description: 'Original transaction preserved; ledger recalculated.',
        variant: 'success',
      });
      setCorrTarget(null);
      setCorrForm({ adjustmentAmount: '', reason: '' });
      load();
    } catch (err) {
      toast({ title: 'Correction failed', description: (err as Error).message, variant: 'error' });
    }
  };

  const canCorrect = user?.roleType === 'SUPER_ADMIN' || user?.roleType === 'BRANCH_ADMIN';

  const columns: ColumnDef<any>[] = [
    {
      key: 'date',
      header: 'Payment Date',
      sortValue: (r) => r.paymentDate,
      render: (r) => <span className="text-xs font-medium">{formatDate(r.paymentDate)}</span>,
    },
    {
      key: 'student',
      header: 'Student',
      sortValue: (r) => r.student.fullName,
      render: (r) => (
        <div>
          <p className="font-semibold text-[#142B4A]">{r.student.fullName}</p>
          <p className="text-xs text-[#64748B] font-mono">
            {r.student.studentCode} • {r.branch.name}
          </p>
        </div>
      ),
    },
    {
      key: 'method',
      header: 'Method & Ref',
      render: (r) => (
        <div>
          <p className="text-xs font-semibold text-[#182230]">{r.paymentMethod.replace(/_/g, ' ')}</p>
          <p className="text-[11px] font-mono text-[#64748B]">{r.referenceNumber || '—'}</p>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      sortValue: (r) => Number(r.amount),
      render: (r) => (
        <span
          className={`font-bold tabular-nums ${
            Number(r.amount) < 0 ? 'text-red-600' : 'text-emerald-700'
          }`}
        >
          {formatInr(r.amount)}
        </span>
      ),
    },
    {
      key: 'type',
      header: 'Audit Type',
      render: (r) => (
        <Badge tone={r.isCorrection ? 'pending' : 'paid'}>
          {r.isCorrection ? 'Correction Entry' : 'Verified'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          {r.receipt && (
            <Button variant="outline" size="sm" onClick={() => setReceiptId(r.receipt.id)}>
              <Eye className="h-3.5 w-3.5" />
              Receipt
            </Button>
          )}
          {canCorrect && !r.isCorrection && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setCorrTarget(r);
                setCorrForm({ adjustmentAmount: String(-Number(r.amount)), reason: '' });
              }}
              title="Record Audit Correction"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#142B4A]">Payment Transactions</h1>
        <p className="text-xs text-[#64748B] mt-1">
          Immutable financial transaction ledger. Corrections create transparent adjustment entries.
        </p>
      </div>

      {loading ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <DataTable
          data={payments}
          columns={columns}
          rowKey={(r) => r.id}
          searchPlaceholder="Search student or reference..."
          searchFilter={(r, q) =>
            r.student.fullName.toLowerCase().includes(q) ||
            r.student.studentCode.toLowerCase().includes(q) ||
            (r.referenceNumber || '').toLowerCase().includes(q)
          }
          toolbarExtra={
            <Select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="w-44 h-9 text-xs"
            >
              <option value="ALL">All Payment Methods</option>
              <option value="ONLINE_GATEWAY">Online Gateway</option>
              <option value="UPI">UPI</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="CHEQUE">Cheque</option>
              <option value="CASH">Cash</option>
            </Select>
          }
        />
      )}

      <Modal
        open={Boolean(corrTarget)}
        onClose={() => setCorrTarget(null)}
        title="Record Payment Correction"
        description="Financial entries are immutable. Enter a negative amount to reverse or positive to adjust."
        size="sm"
      >
        <form onSubmit={handleCorrection} className="space-y-4">
          <div>
            <FieldLabel required>Adjustment Amount (INR)</FieldLabel>
            <Input
              type="number"
              step="0.01"
              value={corrForm.adjustmentAmount}
              onChange={(e) => setCorrForm({ ...corrForm, adjustmentAmount: e.target.value })}
              required
            />
          </div>
          <div>
            <FieldLabel required>Audit Reason</FieldLabel>
            <Textarea
              rows={3}
              value={corrForm.reason}
              onChange={(e) => setCorrForm({ ...corrForm, reason: e.target.value })}
              placeholder="Explain the reason for this ledger correction..."
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCorrTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger">
              Record Correction
            </Button>
          </div>
        </form>
      </Modal>

      <ReceiptModal receiptId={receiptId} onClose={() => setReceiptId(null)} />
    </div>
  );
}

export function ReceiptsPage() {
  const [receipts, setReceipts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    apiRequest<any[]>('/receipts')
      .then(setReceipts)
      .finally(() => setLoading(false));
  }, []);

  const columns: ColumnDef<any>[] = [
    {
      key: 'receiptNumber',
      header: 'Receipt No.',
      sortValue: (r) => r.receiptNumber,
      render: (r) => <span className="font-mono text-xs font-bold text-[#3157C8]">{r.receiptNumber}</span>,
    },
    {
      key: 'student',
      header: 'Student',
      sortValue: (r) => r.studentName,
      render: (r) => (
        <div>
          <p className="font-semibold text-[#142B4A]">{r.studentName}</p>
          <p className="text-xs text-[#64748B]">
            {r.studentCode} • {r.courseName}
          </p>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Payment Date',
      sortValue: (r) => r.paymentDate,
      render: (r) => <span className="text-xs">{formatDate(r.paymentDate)}</span>,
    },
    {
      key: 'method',
      header: 'Method',
      render: (r) => <span className="text-xs">{r.paymentMethod.replace(/_/g, ' ')}</span>,
    },
    {
      key: 'amountPaid',
      header: 'Amount Paid',
      align: 'right',
      sortValue: (r) => Number(r.amountPaid),
      render: (r) => <span className="font-bold tabular-nums text-emerald-700">{formatInr(r.amountPaid)}</span>,
    },
    {
      key: 'remaining',
      header: 'Balance After',
      align: 'right',
      render: (r) => <span className="font-medium tabular-nums">{formatInr(r.remainingBalance)}</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setSelectedReceiptId(r.id)}>
            <Eye className="h-3.5 w-3.5" />
            View
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => downloadProtectedFile(`/receipts/${r.id}/pdf`, `${r.receiptNumber}.pdf`)}
          >
            <Download className="h-3.5 w-3.5" />
            PDF
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#142B4A]">Official Fee Receipts</h1>
        <p className="text-xs text-[#64748B] mt-1">
          View, print, share, or download digitally generated Lakshya Academy PDF receipts.
        </p>
      </div>

      {loading ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <DataTable
          data={receipts}
          columns={columns}
          rowKey={(r) => r.id}
          searchPlaceholder="Search receipt no., student name, ID..."
          searchFilter={(r, q) =>
            r.receiptNumber.toLowerCase().includes(q) ||
            r.studentName.toLowerCase().includes(q) ||
            r.studentCode.toLowerCase().includes(q)
          }
        />
      )}

      <ReceiptModal receiptId={selectedReceiptId} onClose={() => setSelectedReceiptId(null)} />
    </div>
  );
}
