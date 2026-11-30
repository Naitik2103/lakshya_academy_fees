import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Eye, GraduationCap, Plus, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, downloadProtectedFile } from '../lib/api';
import { formatDate, formatInr } from '../lib/utils';
import { DataTable, type ColumnDef } from '../components/ui/DataTable';
import {
  Badge,
  Button,
  EmptyState,
  FeeStatusBadge,
  FieldLabel,
  Input,
  Modal,
  Select,
  Skeleton,
} from '../components/ui/Primitives';
import { useToast } from '../components/ui/Toast';

interface StudentRow {
  id: string;
  studentCode: string;
  fullName: string;
  mobile: string;
  email?: string;
  admissionDate: string;
  isActive: boolean;
  branch: { id: string; name: string; code: string };
  course: { id: string; name: string };
  academicClass: { id: string; name: string };
  batch: { id: string; name: string };
  feeSummary: {
    totalFees: number;
    paidFees: number;
    pendingFees: number;
    status: string;
  };
}

export function StudentsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [branchFilter, setBranchFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    dob: '2009-05-15',
    gender: 'MALE',
    mobile: '',
    email: '',
    address: '',
    branchId: '',
    courseId: '',
    classId: '',
    batchId: '',
    admissionDate: new Date().toISOString().slice(0, 10),
    totalCourseFees: '145000',
    discount: '0',
    feeFrequency: 'QUARTERLY',
    parentName: '',
    parentMobile: '',
    parentEmail: '',
    dueDate: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  });

  const canManage = user?.roleType === 'SUPER_ADMIN' || user?.roleType === 'BRANCH_ADMIN';

  const loadData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (branchFilter !== 'ALL') params.set('branchId', branchFilter);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);

      const [stRes, brRes, cRes, clRes, bRes] = await Promise.all([
        apiRequest<{ data: StudentRow[] }>(`/students?${params.toString()}`),
        apiRequest<any[]>('/branches').catch(() => []),
        apiRequest<any[]>('/academics/courses').catch(() => []),
        apiRequest<any[]>('/academics/classes').catch(() => []),
        apiRequest<any[]>('/academics/batches').catch(() => []),
      ]);
      setStudents(stRes.data);
      setBranches(brRes);
      setCourses(cRes);
      setClasses(clRes);
      setBatches(bRes);

      setForm((prev) => ({
        ...prev,
        branchId: prev.branchId || user?.branch?.id || brRes[0]?.id || '',
        courseId: prev.courseId || cRes[0]?.id || '',
        classId: prev.classId || clRes[0]?.id || '',
        batchId: prev.batchId || bRes[0]?.id || '',
      }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [branchFilter, statusFilter]);

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await apiRequest<{ id: string; studentCode: string }>('/students', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      toast({
        title: 'Student registered',
        description: `Assigned ID ${created.studentCode}`,
        variant: 'success',
      });
      setAddOpen(false);
      loadData();
    } catch (err) {
      toast({ title: 'Registration failed', description: (err as Error).message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) return;
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('file', importFile);
      const res = await apiRequest<{ importedCount: number; errors: string[] }>('/students/import', {
        method: 'POST',
        body: fd,
      });
      toast({
        title: `Imported ${res.importedCount} student(s)`,
        description: res.errors.length ? `${res.errors.length} row(s) had issues.` : undefined,
        variant: 'success',
      });
      setImportOpen(false);
      setImportFile(null);
      loadData();
    } catch (err) {
      toast({ title: 'Import failed', description: (err as Error).message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const columns: ColumnDef<StudentRow>[] = [
    {
      key: 'student',
      header: 'Student',
      sortValue: (r) => r.fullName,
      render: (r) => (
        <div>
          <p className="font-semibold text-[#142B4A]">{r.fullName}</p>
          <p className="text-xs text-[#64748B] font-mono">{r.studentCode} • {r.mobile}</p>
        </div>
      ),
    },
    {
      key: 'academic',
      header: 'Course & Batch',
      sortValue: (r) => r.course.name,
      render: (r) => (
        <div>
          <p className="text-xs font-medium text-[#182230]">{r.course.name}</p>
          <p className="text-xs text-[#64748B]">
            {r.academicClass.name} • {r.batch.name}
          </p>
        </div>
      ),
    },
    {
      key: 'branch',
      header: 'Branch',
      sortValue: (r) => r.branch.name,
      render: (r) => <span className="text-xs font-medium text-[#475569]">{r.branch.name}</span>,
    },
    {
      key: 'admissionDate',
      header: 'Admitted',
      sortValue: (r) => r.admissionDate,
      render: (r) => <span className="text-xs text-[#64748B]">{formatDate(r.admissionDate)}</span>,
    },
    {
      key: 'pending',
      header: 'Pending Fee',
      align: 'right',
      sortValue: (r) => r.feeSummary.pendingFees,
      render: (r) =>
        user?.roleType === 'TEACHER' ? (
          <span className="text-xs text-[#94A3B8]">Restricted</span>
        ) : (
          <span className="font-semibold tabular-nums text-[#142B4A]">
            {formatInr(r.feeSummary.pendingFees)}
          </span>
        ),
    },
    {
      key: 'status',
      header: 'Fee Status',
      render: (r) =>
        user?.roleType === 'TEACHER' ? (
          <Badge tone={r.isActive ? 'paid' : 'neutral'}>{r.isActive ? 'Active' : 'Inactive'}</Badge>
        ) : (
          <FeeStatusBadge status={r.feeSummary.status} />
        ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (r) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/students/${r.id}`);
          }}
        >
          <Eye className="h-3.5 w-3.5" />
          Profile
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#142B4A]">Student Management</h1>
          <p className="text-xs text-[#64748B] mt-1">
            Enrollments, academic batch assignments, parent links, and fee status.
          </p>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={() => downloadProtectedFile('/students/export/xlsx', 'lakshya-students.xlsx')}
            >
              <Download className="h-4 w-4" />
              Export Excel
            </Button>
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" />
              Import CSV/Excel
            </Button>
            <Button variant="primary" onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" />
              Register Student
            </Button>
          </div>
        )}
      </div>

      {loading ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <DataTable
          data={students}
          columns={columns}
          rowKey={(r) => r.id}
          onRowClick={(r) => navigate(`/students/${r.id}`)}
          searchPlaceholder="Search by name, ID, mobile..."
          searchFilter={(r, q) =>
            r.fullName.toLowerCase().includes(q) ||
            r.studentCode.toLowerCase().includes(q) ||
            r.mobile.includes(q)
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
              {user?.roleType !== 'TEACHER' && (
                <Select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-40 h-9 text-xs"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PAID">Paid</option>
                  <option value="PARTIAL">Partial</option>
                  <option value="PENDING">Pending</option>
                  <option value="OVERDUE">Overdue</option>
                </Select>
              )}
            </>
          }
          emptyState={
            <EmptyState
              icon={<GraduationCap className="h-6 w-6" />}
              title="No students found"
              description="Adjust your search or filters, or register a new student admission."
            />
          }
        />
      )}

      {/* Register Student Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="New Student Admission"
        description="Student ID is automatically generated upon registration."
        size="xl"
      >
        <form onSubmit={handleCreateStudent} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <FieldLabel required>Student Full Name</FieldLabel>
              <Input
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                required
              />
            </div>
            <div>
              <FieldLabel required>Gender</FieldLabel>
              <Select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <FieldLabel required>Mobile Number</FieldLabel>
              <Input
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                required
              />
            </div>
            <div>
              <FieldLabel>Email Address</FieldLabel>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel>Date of Birth</FieldLabel>
              <Input
                type="date"
                value={form.dob}
                onChange={(e) => setForm({ ...form, dob: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <FieldLabel required>Branch</FieldLabel>
              <Select
                value={form.branchId}
                onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                disabled={user?.roleType === 'BRANCH_ADMIN'}
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel required>Course</FieldLabel>
              <Select value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })}>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel required>Class</FieldLabel>
              <Select value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })}>
                {classes.map((cl) => (
                  <option key={cl.id} value={cl.id}>
                    {cl.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel required>Batch</FieldLabel>
              <Select value={form.batchId} onChange={(e) => setForm({ ...form, batchId: e.target.value })}>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 rounded-xl bg-[#FAFBFD] border border-[#E5E9F0] p-4">
            <div>
              <FieldLabel required>Total Course Fees (INR)</FieldLabel>
              <Input
                type="number"
                value={form.totalCourseFees}
                onChange={(e) => setForm({ ...form, totalCourseFees: e.target.value })}
                required
              />
            </div>
            <div>
              <FieldLabel>Discount / Scholarship</FieldLabel>
              <Input
                type="number"
                value={form.discount}
                onChange={(e) => setForm({ ...form, discount: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel>Payment Frequency</FieldLabel>
              <Select
                value={form.feeFrequency}
                onChange={(e) => setForm({ ...form, feeFrequency: e.target.value })}
              >
                <option value="MONTHLY">Monthly</option>
                <option value="QUARTERLY">Quarterly</option>
                <option value="YEARLY">Yearly</option>
                <option value="ONE_TIME">One Time</option>
              </Select>
            </div>
            <div>
              <FieldLabel>First Due Date</FieldLabel>
              <Input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <FieldLabel required>Parent / Guardian Name</FieldLabel>
              <Input
                value={form.parentName}
                onChange={(e) => setForm({ ...form, parentName: e.target.value })}
                required
              />
            </div>
            <div>
              <FieldLabel required>Parent Contact</FieldLabel>
              <Input
                value={form.parentMobile}
                onChange={(e) => setForm({ ...form, parentMobile: e.target.value })}
                required
              />
            </div>
            <div>
              <FieldLabel>Parent Email (for Portal)</FieldLabel>
              <Input
                type="email"
                value={form.parentEmail}
                onChange={(e) => setForm({ ...form, parentEmail: e.target.value })}
              />
            </div>
          </div>

          <div>
            <FieldLabel>Residential Address</FieldLabel>
            <Input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Registering...' : 'Complete Registration'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Import Excel/CSV Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Students from Excel / CSV"
        description="Upload a .xlsx or .csv file with columns: Full Name, Mobile, Email, Total Fees, Discount, Address."
        size="sm"
      >
        <form onSubmit={handleImport} className="space-y-4">
          <Input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => setImportFile(e.target.files?.[0] || null)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setImportOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting || !importFile}>
              {submitting ? 'Importing...' : 'Upload & Import'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
