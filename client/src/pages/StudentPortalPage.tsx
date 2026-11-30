import { useEffect, useState } from 'react';
import { CalendarClock, CreditCard, Download, Eye, FileText, GraduationCap, IndianRupee } from 'lucide-react';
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

type StudentSection = 'dashboard' | 'profile' | 'fees' | 'payments' | 'receipts';

export function StudentPortalPage({ section = 'dashboard' }: { section?: StudentSection }) {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [payTarget, setPayTarget] = useState<any | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    apiRequest<any>('/dashboard/student')
      .then(setData)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  const { student, feeOverview } = data;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Badge tone="partial">{student.studentCode}</Badge>
            <span className="text-xs text-[#64748B]">{student.branch.name}</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#142B4A] mt-1">
            Welcome, {student.fullName}
          </h1>
          <p className="text-xs text-[#64748B]">
            {student.course.name} • {student.academicClass.name} • {student.batch.name} ({student.batch.timing})
          </p>
        </div>

        {feeOverview.pendingFees > 0 && student.feeAssignments?.[0] && (
          <Button
            variant="secondary"
            onClick={() =>
              setPayTarget(
                student.feeAssignments.find((a: any) => Number(a.remainingAmount) > 0)
              )
            }
          >
            <CreditCard className="h-4 w-4" />
            Pay Pending Fees ({formatInr(feeOverview.pendingFees)})
          </Button>
        )}
      </div>

      {/* Dashboard KPI Overview */}
      {(section === 'dashboard' || section === 'fees') && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiCard
            label="Total Course Fees"
            value={formatInr(feeOverview.totalFees)}
            sublabel={student.academicYear.name}
            icon={<GraduationCap className="h-5 w-5" />}
            accent="navy"
          />
          <KpiCard
            label="Paid Fees"
            value={formatInr(feeOverview.paidFees)}
            sublabel={`${student.payments.length} verified payment(s)`}
            icon={<IndianRupee className="h-5 w-5" />}
            accent="green"
          />
          <KpiCard
            label="Pending Balance"
            value={formatInr(feeOverview.pendingFees)}
            sublabel={
              feeOverview.nextDueDate ? `Next due: ${formatDate(feeOverview.nextDueDate)}` : 'Cleared in full'
            }
            icon={<CalendarClock className="h-5 w-5" />}
            accent="orange"
          />
          <Card className="p-5 flex flex-col justify-between">
            <p className="text-xs font-medium text-[#64748B]">Account Fee Status</p>
            <div className="mt-2">
              <FeeStatusBadge status={feeOverview.status} />
            </div>
            <p className="text-xs text-[#64748B] mt-2">
              Frequency: {student.feeFrequency}
            </p>
          </Card>
        </div>
      )}

      {/* Profile Card */}
      {(section === 'profile' || section === 'dashboard') && (
        <Card className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <p className="text-[#64748B]">Student ID</p>
            <p className="font-mono font-bold text-[#142B4A] mt-1">{student.studentCode}</p>
          </div>
          <div>
            <p className="text-[#64748B]">Campus Branch</p>
            <p className="font-semibold text-[#182230] mt-1">{student.branch.name}</p>
          </div>
          <div>
            <p className="text-[#64748B]">Registered Mobile &amp; Email</p>
            <p className="font-semibold text-[#182230] mt-1">
              {student.mobile} • {student.email}
            </p>
          </div>
          <div>
            <p className="text-[#64748B]">Batch Schedule</p>
            <p className="font-semibold text-[#182230] mt-1">
              {student.batch.name} ({student.batch.timing})
            </p>
          </div>
        </Card>
      )}

      {/* Fee Assignments */}
      {(section === 'dashboard' || section === 'fees') && (
        <div className="space-y-3">
          <h2 className="font-display text-base font-bold text-[#142B4A]">Fee Installments &amp; Breakdown</h2>
          {student.feeAssignments.map((fa: any) => (
            <Card key={fa.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-sm font-bold text-[#142B4A]">{fa.title}</h3>
                  <FeeStatusBadge status={fa.status} />
                </div>
                <p className="text-xs text-[#64748B] mt-1">
                  Net Payable: {formatInr(fa.totalPayable)} • Paid: {formatInr(fa.paidAmount)} • Due:{' '}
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
                    Pay Now
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Payment History */}
      {(section === 'dashboard' || section === 'payments') && (
        <Card className="p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-[#142B4A]">Payment History</h2>
          <div className="divide-y divide-[#F1F5F9]">
            {student.payments.length === 0 ? (
              <p className="text-xs text-[#64748B] py-4">No payments recorded yet.</p>
            ) : (
              student.payments.map((p: any) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#142B4A]">
                      {p.paymentMethod.replace(/_/g, ' ')}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {formatDate(p.paymentDate)} • Ref: {p.referenceNumber || '—'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold tabular-nums text-emerald-700">{formatInr(p.amount)}</span>
                    {p.receipt && (
                      <Button variant="outline" size="sm" onClick={() => setReceiptId(p.receipt.id)}>
                        <FileText className="h-3.5 w-3.5" />
                        Receipt
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {/* Receipts */}
      {(section === 'dashboard' || section === 'receipts') && (
        <Card className="p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-[#142B4A]">My Official Receipts</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {student.receipts.map((r: any) => (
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
          studentId={student.id}
          studentName={student.fullName}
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
