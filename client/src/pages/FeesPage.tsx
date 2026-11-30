import React, { useEffect, useState } from 'react';
import { CreditCard, IndianRupee, Plus, SlidersHorizontal } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { formatDate, formatInr } from '../lib/utils';
import { PayOnlineModal } from '../components/payments/PayOnlineModal';
import { ReceiptModal } from '../components/receipts/ReceiptModal';
import { DataTable, type ColumnDef } from '../components/ui/DataTable';
import {
  Badge,
  Button,
  Card,
  FeeStatusBadge,
  FieldLabel,
  Input,
  Modal,
  Select,
  Skeleton,
  Tabs,
} from '../components/ui/Primitives';
import { useToast } from '../components/ui/Toast';

export function FeesPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [tab, setTab] = useState('ledgers');
  const [assignments, setAssignments] = useState<any[]>([]);
  const [structures, setStructures] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [years, setYears] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [branchFilter, setBranchFilter] = useState('ALL');

  // Record Offline / Direct Payment Modal
  const [recordTarget, setRecordTarget] = useState<any | null>(null);
  const [payForm, setPayForm] = useState({
    amount: '',
    paymentDate: new Date().toISOString().slice(0, 10),
    paymentMethod: 'UPI',
    referenceNumber: '',
    notes: '',
  });

  // Fee Adjustments (Charges / Discounts / Scholarships / Late Fee) Modal
  const [adjustTarget, setAdjustTarget] = useState<any | null>(null);
  const [adjustForm, setAdjustForm] = useState({
    additionalCharges: '0',
    discountAmount: '0',
    scholarshipAmount: '0',
    lateFeeAmount: '0',
    dueDate: '',
    notes: '',
  });

  // Online Razorpay Modal
  const [onlineTarget, setOnlineTarget] = useState<any | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);

  // New Fee Structure Modal
  const [structureOpen, setStructureOpen] = useState(false);
  const [structureForm, setStructureForm] = useState({
    name: '',
    feeType: 'COURSE',
    frequency: 'QUARTERLY',
    amount: '25000',
    lateFeeAmount: '250',
    dueDayOfMonth: '10',
    branchId: '',
    courseId: '',
    academicYearId: '',
  });

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (branchFilter !== 'ALL') params.set('branchId', branchFilter);

      const [a, st, br, cr, yr] = await Promise.all([
        apiRequest<any[]>(`/fees/assignments?${params.toString()}`),
        apiRequest<any[]>('/fees/structures'),
        apiRequest<any[]>('/branches').catch(() => []),
        apiRequest<any[]>('/academics/courses').catch(() => []),
        apiRequest<any[]>('/academics/academic-years').catch(() => []),
      ]);
      setAssignments(a);
      setStructures(st);
      setBranches(br);
      setCourses(cr);
      setYears(yr);
      setStructureForm((prev) => ({
        ...prev,
        academicYearId: prev.academicYearId || yr.find((y: any) => y.isCurrent)?.id || yr[0]?.id || '',
      }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter, branchFilter]);

  const openRecordPayment = (fa: any) => {
    setRecordTarget(fa);
    setPayForm({
      amount: String(fa.remainingAmount),
      paymentDate: new Date().toISOString().slice(0, 10),
      paymentMethod: 'UPI',
      referenceNumber: '',
      notes: '',
    });
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recordTarget) return;
    try {
      const res = await apiRequest<{ receipt: { id: string; receiptNumber: string } }>(
        '/payments/record',
        {
          method: 'POST',
          body: JSON.stringify({
            studentId: recordTarget.studentId,
            feeAssignmentId: recordTarget.id,
            amount: Number(payForm.amount),
            paymentDate: payForm.paymentDate,
            paymentMethod: payForm.paymentMethod,
            referenceNumber: payForm.referenceNumber || undefined,
            notes: payForm.notes || undefined,
          }),
        }
      );
      toast({
        title: 'Payment recorded & verified',
        description: `Receipt ${res.receipt.receiptNumber} generated automatically.`,
        variant: 'success',
      });
      setRecordTarget(null);
      setReceiptId(res.receipt.id);
      load();
    } catch (err) {
      toast({ title: 'Could not record payment', description: (err as Error).message, variant: 'error' });
    }
  };

  const openAdjustments = (fa: any) => {
    setAdjustTarget(fa);
    setAdjustForm({
      additionalCharges: String(fa.additionalCharges),
      discountAmount: String(fa.discountAmount),
      scholarshipAmount: String(fa.scholarshipAmount),
      lateFeeAmount: String(fa.lateFeeAmount),
      dueDate: new Date(fa.dueDate).toISOString().slice(0, 10),
      notes: fa.notes || '',
    });
  };

  const handleSaveAdjustments = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    try {
      await apiRequest(`/fees/assignments/${adjustTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify(adjustForm),
      });
      toast({ title: 'Fee ledger recalculated', variant: 'success' });
      setAdjustTarget(null);
      load();
    } catch (err) {
      toast({ title: 'Update failed', description: (err as Error).message, variant: 'error' });
    }
  };

  const handleCreateStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/fees/structures', {
        method: 'POST',
        body: JSON.stringify({
          ...structureForm,
          branchId: structureForm.branchId || null,
          courseId: structureForm.courseId || null,
        }),
      });
      toast({ title: 'Fee structure configured', variant: 'success' });
      setStructureOpen(false);
      load();
    } catch (err) {
      toast({ title: 'Creation failed', description: (err as Error).message, variant: 'error' });
    }
  };

  const columns: ColumnDef<any>[] = [
    {
      key: 'student',
      header: 'Student',
      sortValue: (r) => r.student.fullName,
      render: (r) => (
        <div>
          <p className="font-semibold text-[#142B4A]">{r.student.fullName}</p>
          <p className="text-xs text-[#64748B]">
            {r.student.studentCode} • {r.student.branch.name}
          </p>
        </div>
      ),
    },
    {
      key: 'title',
      header: 'Fee Plan',
      render: (r) => (
        <div>
          <p className="text-xs font-medium text-[#182230]">{r.title}</p>
          <p className="text-[11px] text-[#64748B]">Due {formatDate(r.dueDate)}</p>
        </div>
      ),
    },
    {
      key: 'payable',
      header: 'Net Payable',
      align: 'right',
      sortValue: (r) => Number(r.totalPayable),
      render: (r) => <span className="font-medium tabular-nums">{formatInr(r.totalPayable)}</span>,
    },
    {
      key: 'paid',
      header: 'Verified Paid',
      align: 'right',
      sortValue: (r) => Number(r.paidAmount),
      render: (r) => <span className="font-medium tabular-nums text-emerald-700">{formatInr(r.paidAmount)}</span>,
    },
    {
      key: 'remaining',
      header: 'Remaining',
      align: 'right',
      sortValue: (r) => Number(r.remainingAmount),
      render: (r) => <span className="font-bold tabular-nums text-[#142B4A]">{formatInr(r.remainingAmount)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <FeeStatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button variant="ghost" size="sm" onClick={() => openAdjustments(r)} title="Charges, Discounts & Late Fees">
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </Button>
          {Number(r.remainingAmount) > 0 && (
            <>
              <Button variant="outline" size="sm" onClick={() => setOnlineTarget(r)}>
                <CreditCard className="h-3.5 w-3.5" />
                Online
              </Button>
              <Button variant="primary" size="sm" onClick={() => openRecordPayment(r)}>
                <IndianRupee className="h-3.5 w-3.5" />
                Collect
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#142B4A]">Fee Management</h1>
          <p className="text-xs text-[#64748B] mt-1">
            Configure fee structures, apply scholarships or late fees, and record verified payments.
          </p>
        </div>
        <Button variant="primary" onClick={() => setStructureOpen(true)}>
          <Plus className="h-4 w-4" />
          New Fee Structure
        </Button>
      </div>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'ledgers', label: 'Student Fee Ledgers', count: assignments.length },
          { id: 'structures', label: 'Fee Configuration Templates', count: structures.length },
        ]}
      />

      {tab === 'ledgers' ? (
        loading ? (
          <Skeleton className="h-96 w-full" />
        ) : (
          <DataTable
            data={assignments}
            columns={columns}
            rowKey={(r) => r.id}
            searchPlaceholder="Search student name or code..."
            searchFilter={(r, q) =>
              r.student.fullName.toLowerCase().includes(q) ||
              r.student.studentCode.toLowerCase().includes(q)
            }
            toolbarExtra={
              <>
                {user?.roleType === 'SUPER_ADMIN' && (
                  <Select
                    value={branchFilter}
                    onChange={(e) => setBranchFilter(e.target.value)}
                    className="w-44 h-9 text-xs"
                  >
                    <option value="ALL">All Branches</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </Select>
                )}
                <Select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-40 h-9 text-xs"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="OVERDUE">Overdue</option>
                  <option value="PARTIAL">Partial</option>
                  <option value="PENDING">Pending</option>
                  <option value="PAID">Paid</option>
                </Select>
              </>
            }
          />
        )
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {structures.map((s) => (
            <Card key={s.id} className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#142B4A]">{s.name}</h3>
                  <p className="text-xs text-[#64748B]">
                    {s.feeType} • {s.frequency}
                  </p>
                </div>
                <Badge tone="partial">{s.academicYear?.name}</Badge>
              </div>
              <p className="font-display text-2xl font-bold text-[#142B4A] tabular-nums">
                {formatInr(s.amount)}
              </p>
              <div className="text-xs text-[#64748B] space-y-1 pt-2 border-t border-[#F1F5F9]">
                <p>Branch: {s.branch?.name || 'All Branches'}</p>
                <p>Course: {s.course?.name || 'General'}</p>
                <p>Late Fee: {formatInr(s.lateFeeAmount)} • Due Day: {s.dueDayOfMonth}th</p>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(recordTarget)}
        onClose={() => setRecordTarget(null)}
        title="Record Fee Payment"
        description={
          recordTarget
            ? `${recordTarget.student.fullName} (${recordTarget.student.studentCode}) • Remaining: ${formatInr(recordTarget.remainingAmount)}`
            : ''
        }
        size="md"
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel required>Amount (INR)</FieldLabel>
              <Input
                type="number"
                step="0.01"
                min={1}
                max={Number(recordTarget?.remainingAmount || 0)}
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                required
              />
            </div>
            <div>
              <FieldLabel required>Payment Date</FieldLabel>
              <Input
                type="date"
                value={payForm.paymentDate}
                onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel required>Payment Method</FieldLabel>
              <Select
                value={payForm.paymentMethod}
                onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value })}
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="BANK_TRANSFER">Bank Transfer (NEFT/RTGS)</option>
                <option value="CHEQUE">Cheque</option>
                <option value="ONLINE_GATEWAY">Online Gateway</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Reference / Cheque / UTR No.</FieldLabel>
              <Input
                value={payForm.referenceNumber}
                onChange={(e) => setPayForm({ ...payForm, referenceNumber: e.target.value })}
                placeholder="e.g. UTR-882910"
              />
            </div>
          </div>

          <div>
            <FieldLabel>Remarks</FieldLabel>
            <Input
              value={payForm.notes}
              onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
              placeholder="Installment note or collector remark"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setRecordTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Confirm &amp; Issue Receipt
            </Button>
          </div>
        </form>
      </Modal>

      {/* Adjustments Modal */}
      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title="Adjust Charges, Discounts & Late Fees"
        description={adjustTarget ? `${adjustTarget.student.fullName} — ${adjustTarget.title}` : ''}
        size="md"
      >
        <form onSubmit={handleSaveAdjustments} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Additional Charges (INR)</FieldLabel>
              <Input
                type="number"
                min={0}
                value={adjustForm.additionalCharges}
                onChange={(e) => setAdjustForm({ ...adjustForm, additionalCharges: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel>Late Fee (INR)</FieldLabel>
              <Input
                type="number"
                min={0}
                value={adjustForm.lateFeeAmount}
                onChange={(e) => setAdjustForm({ ...adjustForm, lateFeeAmount: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel>Discount (INR)</FieldLabel>
              <Input
                type="number"
                min={0}
                value={adjustForm.discountAmount}
                onChange={(e) => setAdjustForm({ ...adjustForm, discountAmount: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel>Scholarship (INR)</FieldLabel>
              <Input
                type="number"
                min={0}
                value={adjustForm.scholarshipAmount}
                onChange={(e) => setAdjustForm({ ...adjustForm, scholarshipAmount: e.target.value })}
              />
            </div>
          </div>
          <div>
            <FieldLabel>Due Date</FieldLabel>
            <Input
              type="date"
              value={adjustForm.dueDate}
              onChange={(e) => setAdjustForm({ ...adjustForm, dueDate: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAdjustTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Recalculate Ledger
            </Button>
          </div>
        </form>
      </Modal>

      {/* New Fee Structure Modal */}
      <Modal
        open={structureOpen}
        onClose={() => setStructureOpen(false)}
        title="Configure Fee Structure"
        size="md"
      >
        <form onSubmit={handleCreateStructure} className="space-y-4">
          <div>
            <FieldLabel required>Structure Name</FieldLabel>
            <Input
              value={structureForm.name}
              onChange={(e) => setStructureForm({ ...structureForm, name: e.target.value })}
              placeholder="e.g. Admission & Lab Fee 2026-27"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel required>Fee Category</FieldLabel>
              <Select
                value={structureForm.feeType}
                onChange={(e) => setStructureForm({ ...structureForm, feeType: e.target.value })}
              >
                <option value="COURSE">Course Fee</option>
                <option value="ADMISSION">Admission Fee</option>
                <option value="MONTHLY">Monthly Fee</option>
                <option value="QUARTERLY">Quarterly Fee</option>
                <option value="YEARLY">Yearly Fee</option>
                <option value="EXAMINATION">Examination Fee</option>
                <option value="OTHER">Other Charges</option>
              </Select>
            </div>
            <div>
              <FieldLabel required>Billing Frequency</FieldLabel>
              <Select
                value={structureForm.frequency}
                onChange={(e) => setStructureForm({ ...structureForm, frequency: e.target.value })}
              >
                <option value="ONE_TIME">One Time</option>
                <option value="MONTHLY">Monthly</option>
                <option value="QUARTERLY">Quarterly</option>
                <option value="YEARLY">Yearly</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <FieldLabel required>Amount (INR)</FieldLabel>
              <Input
                type="number"
                value={structureForm.amount}
                onChange={(e) => setStructureForm({ ...structureForm, amount: e.target.value })}
                required
              />
            </div>
            <div>
              <FieldLabel>Late Fee</FieldLabel>
              <Input
                type="number"
                value={structureForm.lateFeeAmount}
                onChange={(e) => setStructureForm({ ...structureForm, lateFeeAmount: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel>Due Day</FieldLabel>
              <Input
                type="number"
                min={1}
                max={28}
                value={structureForm.dueDayOfMonth}
                onChange={(e) => setStructureForm({ ...structureForm, dueDayOfMonth: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Course (Optional)</FieldLabel>
              <Select
                value={structureForm.courseId}
                onChange={(e) => setStructureForm({ ...structureForm, courseId: e.target.value })}
              >
                <option value="">All Courses</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel required>Academic Year</FieldLabel>
              <Select
                value={structureForm.academicYearId}
                onChange={(e) => setStructureForm({ ...structureForm, academicYearId: e.target.value })}
              >
                {years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setStructureOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Structure
            </Button>
          </div>
        </form>
      </Modal>

      {onlineTarget && (
        <PayOnlineModal
          open={Boolean(onlineTarget)}
          onClose={() => setOnlineTarget(null)}
          studentId={onlineTarget.studentId}
          studentName={onlineTarget.student.fullName}
          feeAssignmentId={onlineTarget.id}
          feeTitle={onlineTarget.title}
          remainingAmount={Number(onlineTarget.remainingAmount)}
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
