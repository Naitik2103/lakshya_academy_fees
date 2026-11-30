import React, { useEffect, useState } from 'react';
import { Plus, Shield, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { Badge, Button, Card, FieldLabel, Input, Modal, Select, Skeleton } from '../components/ui/Primitives';
import { useToast } from '../components/ui/Toast';

export function TeachersPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [teachers, setTeachers] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    branchId: '',
    subjectsText: 'Physics, Mathematics',
    qualification: '',
    experienceYears: '5',
    selectedBatchIds: [] as string[],
    canManageAttendance: true,
    canViewFees: false,
    canExportData: false,
  });

  const load = async () => {
    setLoading(true);
    try {
      const [t, br, ba] = await Promise.all([
        apiRequest<any[]>('/teachers'),
        apiRequest<any[]>('/branches').catch(() => []),
        apiRequest<any[]>('/academics/batches').catch(() => []),
      ]);
      setTeachers(t);
      setBranches(br);
      setBatches(ba);
      setForm((prev) => ({
        ...prev,
        branchId: prev.branchId || user?.branch?.id || br[0]?.id || '',
      }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      fullName: '',
      email: '',
      mobile: '',
      branchId: user?.branch?.id || branches[0]?.id || '',
      subjectsText: 'Physics',
      qualification: '',
      experienceYears: '4',
      selectedBatchIds: [],
      canManageAttendance: true,
      canViewFees: false,
      canExportData: false,
    });
    setOpen(true);
  };

  const openEdit = (t: any) => {
    setEditing(t);
    setForm({
      fullName: t.user.fullName,
      email: t.user.email,
      mobile: t.user.mobile || '',
      branchId: t.branchId,
      subjectsText: t.subjects.join(', '),
      qualification: t.qualification || '',
      experienceYears: String(t.experienceYears || 0),
      selectedBatchIds: t.batches.map((tb: any) => tb.batch.id),
      canManageAttendance: t.canManageAttendance,
      canViewFees: t.canViewFees,
      canExportData: t.canExportData,
    });
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      fullName: form.fullName,
      email: form.email,
      mobile: form.mobile,
      branchId: form.branchId,
      subjects: form.subjectsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      qualification: form.qualification,
      experienceYears: Number(form.experienceYears || 0),
      canManageAttendance: form.canManageAttendance,
      canViewFees: form.canViewFees,
      canExportData: form.canExportData,
      batchAssignments: form.selectedBatchIds.map((batchId) => ({ batchId })),
    };

    try {
      if (editing) {
        await apiRequest(`/teachers/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        toast({ title: 'Faculty profile updated', variant: 'success' });
      } else {
        await apiRequest('/teachers', { method: 'POST', body: JSON.stringify(payload) });
        toast({ title: 'Teacher added to faculty roster', variant: 'success' });
      }
      setOpen(false);
      load();
    } catch (err) {
      toast({ title: 'Could not save teacher', description: (err as Error).message, variant: 'error' });
    }
  };

  const toggleStatus = async (t: any) => {
    try {
      await apiRequest(`/teachers/${t.id}/toggle-status`, { method: 'PATCH' });
      toast({ title: `Account ${t.isActive ? 'deactivated' : 'activated'}`, variant: 'info' });
      load();
    } catch (err) {
      toast({ title: 'Action failed', description: (err as Error).message, variant: 'error' });
    }
  };

  const toggleBatchSelection = (batchId: string) => {
    setForm((prev) => ({
      ...prev,
      selectedBatchIds: prev.selectedBatchIds.includes(batchId)
        ? prev.selectedBatchIds.filter((id) => id !== batchId)
        : [...prev.selectedBatchIds, batchId],
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#142B4A]">Teacher &amp; Staff Management</h1>
          <p className="text-xs text-[#64748B] mt-1">
            Assign faculty to branches, subjects, batches, and manage staff permissions.
          </p>
        </div>
        <Button variant="primary" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Faculty Member
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-56 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {teachers.map((t) => (
            <Card key={t.id} hover className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF3FF] text-[#3157C8]">
                      <UserCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-sm font-bold text-[#142B4A]">{t.user.fullName}</h3>
                      <p className="text-[11px] font-mono text-[#64748B]">
                        {t.employeeCode} • {t.branch.name}
                      </p>
                    </div>
                  </div>
                  <Badge tone={t.isActive ? 'paid' : 'neutral'}>
                    {t.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>

                <div className="text-xs text-[#64748B] space-y-1">
                  <p>{t.qualification || 'Faculty Member'} • {t.experienceYears} yrs exp</p>
                  <p>{t.user.email} • {t.user.mobile}</p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {t.subjects.map((sub: string) => (
                    <Badge key={sub} tone="partial">
                      {sub}
                    </Badge>
                  ))}
                </div>

                <div className="rounded-lg bg-[#FAFBFD] border border-[#E5E9F0] p-2.5 text-xs">
                  <p className="font-semibold text-[#142B4A] mb-1">
                    Assigned Batches ({t.batches.length})
                  </p>
                  {t.batches.length === 0 ? (
                    <p className="text-[#94A3B8]">No batches assigned yet</p>
                  ) : (
                    t.batches.map((tb: any) => (
                      <p key={tb.id} className="text-[#64748B] truncate">
                        • {tb.batch.name} ({tb.batch._count?.students ?? 0} students)
                      </p>
                    ))
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#F1F5F9]">
                <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                  <Shield className="h-3.5 w-3.5" />
                  {t.canViewFees ? 'Fee Read Enabled' : 'Academic Only'}
                </span>
                <div className="flex items-center gap-1.5">
                  <Button variant="outline" size="sm" onClick={() => openEdit(t)}>
                    Edit
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => toggleStatus(t)}>
                    {t.isActive ? 'Deactivate' : 'Activate'}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit Teacher & Permissions' : 'Add Faculty Member'}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <FieldLabel required>Full Name</FieldLabel>
              <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
            </div>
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel required>Email Address</FieldLabel>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            </div>
            <div>
              <FieldLabel required>Mobile Number</FieldLabel>
              <Input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} required />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <FieldLabel required>Subjects (comma separated)</FieldLabel>
              <Input
                value={form.subjectsText}
                onChange={(e) => setForm({ ...form, subjectsText: e.target.value })}
                required
              />
            </div>
            <div>
              <FieldLabel>Qualification</FieldLabel>
              <Input
                value={form.qualification}
                onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                placeholder="M.Tech, IIT"
              />
            </div>
            <div>
              <FieldLabel>Experience (Years)</FieldLabel>
              <Input
                type="number"
                value={form.experienceYears}
                onChange={(e) => setForm({ ...form, experienceYears: e.target.value })}
              />
            </div>
          </div>

          <div>
            <FieldLabel>Assign Batches</FieldLabel>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto rounded-lg border border-[#E5E9F0] p-3">
              {batches
                .filter((b) => !form.branchId || b.branchId === form.branchId)
                .map((b) => (
                  <label key={b.id} className="flex items-center gap-2 text-xs text-[#182230] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.selectedBatchIds.includes(b.id)}
                      onChange={() => toggleBatchSelection(b.id)}
                      className="rounded border-slate-300"
                    />
                    <span>
                      {b.name} ({b.course?.name})
                    </span>
                  </label>
                ))}
            </div>
          </div>

          <div className="rounded-xl bg-[#FAFBFD] border border-[#E5E9F0] p-3.5 space-y-2">
            <p className="text-xs font-semibold text-[#142B4A]">Staff Access Permissions</p>
            <div className="flex flex-wrap gap-4 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.canManageAttendance}
                  onChange={(e) => setForm({ ...form, canManageAttendance: e.target.checked })}
                />
                Manage Batch Attendance
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.canViewFees}
                  onChange={(e) => setForm({ ...form, canViewFees: e.target.checked })}
                />
                View Student Fee Status
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.canExportData}
                  onChange={(e) => setForm({ ...form, canExportData: e.target.checked })}
                />
                Export Batch Roster
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editing ? 'Save Changes' : 'Create Teacher'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
