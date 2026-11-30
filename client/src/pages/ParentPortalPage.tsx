import { useEffect, useState } from 'react';
import { CreditCard, Download, Eye, GraduationCap, IndianRupee, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, downloadProtectedFile } from '../lib/api';
import { formatDate, formatInr } from '../lib/utils';
import { PayOnlineModal } from '../components/payments/PayOnlineModal';
import { ReceiptModal } from '../components/receipts/ReceiptModal';
import {
  Badge,
  Button,
  Card,
  FeeStatusBadge,
  KpiCard,
  Skeleton,
} from '../components/ui/Primitives';

type ParentSection = 'dashboard' | 'profile' | 'fees' | 'payments' | 'receipts';

export function ParentPortalPage({ section = 'dashboard' }: { section?: ParentSection }) {
  const { selectedChildId, setSelectedChildId } = useAuth();
  const [data, setData] = useState<{ children: any[]; activeChild: any | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [payTarget, setPayTarget] = useState<any | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    const q = selectedChildId ? `?studentId=${selectedChildId}` : '';
    apiRequest<{ children: any[]; activeChild: any | null }>(`/dashboard/parent${q}`)
      .then(setData)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [selectedChildId]);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  const child = data.activeChild;
  if (!child) {
    return (
      <Card className="p-8 text-center text-sm text-[#64748B]">
        No linked student profiles found for this parent account.
      </Card>
    );
  }

  const totalFees = child.feeAssignments.reduce((s: number, a: any) => s + Number(a.totalPayable), 0);
  const paidFees = child.feeAssignments.reduce((s: number, a: any) => s + Number(a.paidAmount), 0);
  const pendingFees = child.feeAssignments.reduce((s: number, a: any) => s + Number(a.remainingAmount), 0);

  return (
    <div className="space-y-6">
      {/* Multi-Child Switcher Cards */}
      {data.children.length > 1 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {data.children.map((c) => {
            const isSelected = c.id === child.id;
            return (
              <button
                key={c.id}
                onClick={() => setSelectedChildId(c.id)}
                className={`text-left rounded-xl border p-4 transition-all cursor-pointer ${
                  isSelected
                    ? 'border-[#3157C8] bg-[#EEF3FF]/60 shadow-xs'
                    : 'border-[#E5E9F0] bg-white hover:border-[#CBD5E1]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-[#142B4A]">{c.fullName}</span>
                  <Badge tone={c.pendingFees > 0 ? 'pending' : 'paid'}>
                    {c.pendingFees > 0 ? `Due ${formatInr(c.pendingFees)}` : 'Paid'}
                  </Badge>
                </div>
                <p className="text-xs text-[#64748B] mt-1">
                  {c.studentCode} • {c.courseName}
                </p>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#3157C8]">
            Parent Portal • {child.branch.name}
          </p>
          <h1 className="font-display text-2xl font-bold text-[#142B4A] mt-0.5">{child.fullName}</h1>
          <p className="text-xs text-[#64748B]">
            {child.studentCode} • {child.course.name} • {child.academicClass.name} • {child.batch.name}
          </p>
        </div>
        {pendingFees > 0 && child.feeAssignments.find((a: any) => Number(a.remainingAmount) > 0) && (
          <Button
            variant="secondary"
            onClick={() =>
              setPayTarget(child.feeAssignments.find((a: any) => Number(a.remainingAmount) > 0))
            }
          >
            <CreditCard className="h-4 w-4" />
            Pay Pending Fees ({formatInr(pendingFees)})
          </Button>
        )}
      </div>

      {(section === 'dashboard' || section === 'fees') && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard
            label="Total Payable Fees"
            value={formatInr(totalFees)}
            sublabel={child.course.name}
            icon={<GraduationCap className="h-5 w-5" />}
            accent="navy"
          />
          <KpiCard
            label="Verified Paid"
            value={formatInr(paidFees)}
            sublabel={`${child.payments.length} payment(s)`}
            icon={<IndianRupee className="h-5 w-5" />}
            accent="green"
          />
          <KpiCard
            label="Pending Balance"
            value={formatInr(pendingFees)}
            sublabel={pendingFees > 0 ? 'Online payment available' : 'Cleared in full'}
            icon={<Users className="h-5 w-5" />}
            accent="orange"
          />
        </div>
      )}

      {(section === 'dashboard' || section === 'profile') && (
        <Card className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <p className="text-[#64748B]">Student Code</p>
            <p className="font-mono font-bold text-[#142B4A] mt-1">{child.studentCode}</p>
          </div>
          <div>
            <p className="text-[#64748B]">Campus Branch</p>
            <p className="font-semibold text-[#182230] mt-1">{child.branch.name}</p>
          </div>
          <div>
            <p className="text-[#64748B]">Batch &amp; Timing</p>
            <p className="font-semibold text-[#182230] mt-1">
              {child.batch.name} • {child.batch.timing}
            </p>
          </div>
          <div>
            <p className="text-[#64748B]">Admitted On</p>
            <p className="font-semibold text-[#182230] mt-1">{formatDate(child.admissionDate)}</p>
          </div>
        </Card>
      )}

      {(section === 'dashboard' || section === 'fees') && (
        <div className="space-y-3">
          <h2 className="font-display text-base font-bold text-[#142B4A]">Fee Details</h2>
          {child.feeAssignments.map((fa: any) => (
            <Card key={fa.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-sm font-bold text-[#142B4A]">{fa.title}</h3>
                  <FeeStatusBadge status={fa.status} />
                </div>
                <p className="text-xs text-[#64748B] mt-1">
                  Payable: {formatInr(fa.totalPayable)} • Paid: {formatInr(fa.paidAmount)} • Due:{' '}
                  {formatDate(fa.dueDate)}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-[11px] text-[#64748B]">Remaining</p>
                  <p className="font-display text-lg font-bold text-[#142B4A] tabular-nums">
                    {formatInr(fa.remainingAmount)}
                  </p>
                </div>
                {Number(fa.remainingAmount) > 0 && (
                  <Button variant="secondary" size="sm" onClick={() => setPayTarget(fa)}>
                    <CreditCard className="h-3.5 w-3.5" />
                    Pay Online
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {(section === 'dashboard' || section === 'payments') && (
        <Card className="p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-[#142B4A]">Payment History</h2>
          <div className="divide-y divide-[#F1F5F9]">
            {child.payments.map((p: any) => (
              <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#142B4A]">
                    {p.paymentMethod.replace(/_/g, ' ')}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {formatDate(p.paymentDate)} • {p.referenceNumber || '—'}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold tabular-nums text-emerald-700">{formatInr(p.amount)}</span>
                  {p.receipt && (
                    <Button variant="outline" size="sm" onClick={() => setReceiptId(p.receipt.id)}>
                      Receipt
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {(section === 'dashboard' || section === 'receipts') && (
        <Card className="p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-[#142B4A]">Downloadable Receipts</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {child.receipts.map((r: any) => (
              <div
                key={r.id}
                className="rounded-xl border border-[#E5E9F0] bg-[#FAFBFD] p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="font-mono text-xs font-bold text-[#3157C8]">{r.receiptNumber}</p>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {formatDate(r.paymentDate)} • {formatInr(r.amountPaid)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button variant="outline" size="sm" onClick={() => setReceiptId(r.id)}>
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
              </div>
            ))}
          </div>
        </Card>
      )}

      {payTarget && (
        <PayOnlineModal
          open={Boolean(payTarget)}
          onClose={() => setPayTarget(null)}
          studentId={child.id}
          studentName={child.fullName}
          feeAssignmentId={payTarget.id}
          feeTitle={payTarget.title}
          remainingAmount={Number(payTarget.remainingAmount)}
          onSuccess={(newReceiptId) => {
            if (newReceiptId) setReceiptId(newReceiptId);
            load();
          }}
        />
      )}

      <ReceiptModal receiptId={receiptId} onClose={() => setReceiptId(null)} />
    </div>
  );
}
