import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CreditCard, Download, FileText, Mail, MapPin, Phone, ShieldAlert } from 'lucide-react';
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
  Skeleton,
  Tabs,
} from '../components/ui/Primitives';
import { useToast } from '../components/ui/Toast';

export function StudentProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [student, setStudent] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('overview');
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [payAssignment, setPayAssignment] = useState<any | null>(null);

  const loadStudent = () => {
    if (!id) return;
    setLoading(true);
    apiRequest<any>(`/students/${id}`)
      .then(setStudent)
      .catch(() => toast({ title: 'Could not load student profile', variant: 'error' }))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadStudent();
  }, [id]);

  const handleToggleActive = async () => {
    if (!student) return;
    try {
      await apiRequest(`/students/${student.id}/deactivate`, { method: 'PATCH' });
      toast({
        title: student.isActive ? 'Student deactivated' : 'Student reactivated',
        variant: 'info',
      });
      loadStudent();
    } catch (err) {
      toast({ title: 'Action failed', description: (err as Error).message, variant: 'error' });
    }
  };

  if (loading || !student) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  const totalFees = student.feeAssignments?.reduce((s: number, a: any) => s + Number(a.totalPayable), 0) ?? 0;
  const paidFees = student.feeAssignments?.reduce((s: number, a: any) => s + Number(a.paidAmount), 0) ?? 0;
  const pendingFees = student.feeAssignments?.reduce((s: number, a: any) => s + Number(a.remainingAmount), 0) ?? 0;
  const canManage = user?.roleType === 'SUPER_ADMIN' || user?.roleType === 'BRANCH_ADMIN';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          onClick={() => navigate('/students')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#142B4A] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Students
        </button>
        {canManage && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleToggleActive}>
              <ShieldAlert className="h-3.5 w-3.5" />
              {student.isActive ? 'Deactivate Student' : 'Activate Student'}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('/fees')}>
              Record Payment
            </Button>
          </div>
        )}
      </div>

      {/* Header Summary Card */}
      <Card className="p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#142B4A] text-lg font-bold text-white">
              {student.fullName
                .split(' ')
                .map((p: string) => p[0])
                .slice(0, 2)
                .join('')}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-xl font-bold text-[#142B4A]">{student.fullName}</h1>
                <Badge tone="partial">{student.studentCode}</Badge>
                <Badge tone={student.isActive ? 'paid' : 'neutral'}>
                  {student.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <p className="text-sm text-[#64748B] mt-1">
                {student.course?.name} • {student.academicClass?.name} • {student.batch?.name}
              </p>
              <div className="flex flex-wrap items-center gap-4 mt-2.5 text-xs text-[#64748B]">
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5" /> {student.mobile}
                </span>
                {student.email && (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5" /> {student.email}
                  </span>
                )}
                {student.address && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {student.address}
                  </span>
                )}
              </div>
            </div>
          </div>

          {user?.roleType !== 'TEACHER' && (
            <div className="grid grid-cols-3 gap-4 rounded-xl border border-[#E5E9F0] bg-[#FAFBFD] p-4 shrink-0">
              <div>
                <p className="text-[11px] text-[#64748B]">Net Payable</p>
                <p className="font-display text-base font-bold text-[#142B4A] tabular-nums">
                  {formatInr(totalFees)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#64748B]">Verified Paid</p>
                <p className="font-display text-base font-bold text-emerald-700 tabular-nums">
                  {formatInr(paidFees)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#64748B]">Remaining</p>
                <p className="font-display text-base font-bold text-orange-700 tabular-nums">
                  {formatInr(pendingFees)}
                </p>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* 6 Required Profile Tabs */}
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'academic', label: 'Academic Information' },
          { id: 'fees', label: 'Fee Details', count: student.feeAssignments?.length },
          { id: 'payments', label: 'Payment History', count: student.payments?.length },
          { id: 'receipts', label: 'Receipts', count: student.receipts?.length },
          { id: 'parents', label: 'Parent Information', count: student.parents?.length },
        ]}
      />

      {tab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Card className="p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#142B4A]">Personal &amp; Enrollment Summary</h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1.5 border-b border-[#F1F5F9]">
                <span className="text-[#64748B]">Campus Branch</span>
                <span className="font-semibold text-[#182230]">{student.branch?.name}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#F1F5F9]">
                <span className="text-[#64748B]">Admission Date</span>
                <span className="font-semibold text-[#182230]">{formatDate(student.admissionDate)}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#F1F5F9]">
                <span className="text-[#64748B]">Date of Birth</span>
                <span className="font-semibold text-[#182230]">{formatDate(student.dob)}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#F1F5F9]">
                <span className="text-[#64748B]">Gender</span>
                <span className="font-semibold text-[#182230]">{student.gender}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-[#64748B]">Fee Frequency</span>
                <span className="font-semibold text-[#182230]">{student.feeFrequency}</span>
              </div>
            </div>
          </Card>

          <Card className="p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#142B4A]">Primary Guardian</h3>
            {student.parents?.[0]?.parent ? (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-[#F1F5F9]">
                  <span className="text-[#64748B]">Parent Name</span>
                  <span className="font-semibold text-[#182230]">{student.parents[0].parent.fullName}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-[#F1F5F9]">
                  <span className="text-[#64748B]">Mobile</span>
                  <span className="font-semibold text-[#182230]">{student.parents[0].parent.mobile}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-[#64748B]">Email</span>
                  <span className="font-semibold text-[#182230]">
                    {student.parents[0].parent.email || '—'}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#64748B]">No guardian linked.</p>
            )}
          </Card>
        </div>
      )}

      {tab === 'academic' && (
        <Card className="p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="rounded-xl border border-[#E5E9F0] p-4">
              <p className="text-[#64748B]">Academic Year</p>
              <p className="font-display text-base font-bold text-[#142B4A] mt-1">
                {student.academicYear?.name}
              </p>
            </div>
            <div className="rounded-xl border border-[#E5E9F0] p-4">
              <p className="text-[#64748B]">Course</p>
              <p className="font-display text-base font-bold text-[#142B4A] mt-1">
                {student.course?.name}
              </p>
            </div>
            <div className="rounded-xl border border-[#E5E9F0] p-4">
              <p className="text-[#64748B]">Class</p>
              <p className="font-display text-base font-bold text-[#142B4A] mt-1">
                {student.academicClass?.name}
              </p>
            </div>
            <div className="rounded-xl border border-[#E5E9F0] p-4">
              <p className="text-[#64748B]">Batch &amp; Timing</p>
              <p className="font-display text-base font-bold text-[#142B4A] mt-1">
                {student.batch?.name}
              </p>
              <p className="text-[#64748B] mt-0.5">{student.batch?.timing}</p>
            </div>
          </div>
        </Card>
      )}

      {tab === 'fees' && (
        <div className="space-y-4">
          {student.feeAssignments?.map((fa: any) => (
            <Card key={fa.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <h4 className="font-display text-sm font-bold text-[#142B4A]">{fa.title}</h4>
                  <FeeStatusBadge status={fa.status} />
                </div>
                <p className="text-xs text-[#64748B]">
                  Base: {formatInr(fa.baseAmount)} • Additional: {formatInr(fa.additionalCharges)} • Discount:{' '}
                  {formatInr(fa.discountAmount)} • Due: {formatDate(fa.dueDate)}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-xs text-[#64748B]">Remaining</p>
                  <p className="font-display text-lg font-bold text-[#142B4A] tabular-nums">
                    {formatInr(fa.remainingAmount)}
                  </p>
                </div>
                {Number(fa.remainingAmount) > 0 && (
                  <Button variant="secondary" size="sm" onClick={() => setPayAssignment(fa)}>
                    <CreditCard className="h-3.5 w-3.5" />
                    Pay Online
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'payments' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E9F0] bg-[#FAFBFD] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-sm">
                {student.payments?.map((p: any) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">{formatDate(p.paymentDate)}</td>
                    <td className="px-4 py-3">{p.paymentMethod.replace(/_/g, ' ')}</td>
                    <td className="px-4 py-3 font-mono text-xs">{p.referenceNumber || '—'}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-700">
                      {formatInr(p.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={p.isCorrection ? 'pending' : 'paid'}>
                        {p.isCorrection ? 'Correction' : 'Verified'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'receipts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {student.receipts?.map((r: any) => (
            <Card key={r.id} className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-display text-sm font-bold text-[#142B4A]">{r.receiptNumber}</p>
                <p className="text-xs text-[#64748B]">
                  {formatDate(r.paymentDate)} • {formatInr(r.amountPaid)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setReceiptId(r.id)}>
                  <FileText className="h-3.5 w-3.5" />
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
            </Card>
          ))}
        </div>
      )}

      {tab === 'parents' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {student.parents?.map((sp: any) => (
            <Card key={sp.id} className="p-5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-sm font-bold text-[#142B4A]">{sp.parent.fullName}</h4>
                <Badge tone="partial">{sp.relation}</Badge>
              </div>
              <p className="text-[#64748B]">Mobile: {sp.parent.mobile}</p>
              <p className="text-[#64748B]">Email: {sp.parent.email || '—'}</p>
              <p className="text-[#64748B]">Address: {sp.parent.address || '—'}</p>
            </Card>
          ))}
        </div>
      )}

      <ReceiptModal receiptId={receiptId} onClose={() => setReceiptId(null)} />

      {payAssignment && (
        <PayOnlineModal
          open={Boolean(payAssignment)}
          onClose={() => setPayAssignment(null)}
          studentId={student.id}
          studentName={student.fullName}
          feeAssignmentId={payAssignment.id}
          feeTitle={payAssignment.title}
          remainingAmount={Number(payAssignment.remainingAmount)}
          onSuccess={() => loadStudent()}
        />
      )}
    </div>
  );
}
