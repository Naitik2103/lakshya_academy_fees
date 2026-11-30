import React, { useEffect, useState } from 'react';
import { Building2, MapPin, Phone, Plus, UserPlus, Users } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatInr } from '../lib/utils';
import { Badge, Button, Card, FieldLabel, Input, Modal, Skeleton } from '../components/ui/Primitives';
import { useToast } from '../components/ui/Toast';

interface BranchRow {
  id: string;
  code: string;
  name: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email: string;
  isActive: boolean;
  branchAdmins: { id: string; fullName: string; email: string; mobile?: string }[];
  stats: {
    students: number;
    teachers: number;
    batches: number;
    totalCollected: number;
    totalPending: number;
  };
}

interface BranchDetail extends BranchRow {
  students: {
    id: string;
    studentCode: string;
    fullName: string;
    course: { name: string };
    academicClass: { name: string };
    batch: { name: string };
  }[];
  teachers: {
    id: string;
    employeeCode: string;
    subjects: string[];
    user: { fullName: string; email: string; isActive: boolean };
  }[];
}

export function BranchesPage() {
  const [branches, setBranches] = useState<BranchRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BranchRow | null>(null);
  const [detail, setDetail] = useState<BranchDetail | null>(null);
  const [adminModalBranch, setAdminModalBranch] = useState<BranchRow | null>(null);
  const { toast } = useToast();

  const [form, setForm] = useState({
    code: '',
    name: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    phone: '',
    email: '',
  });

  const [adminForm, setAdminForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    password: 'Password@123',
  });

  const loadBranches = () => {
    setLoading(true);
    apiRequest<BranchRow[]>('/branches')
      .then(setBranches)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadBranches();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ code: '', name: '', address: '', city: '', state: '', pincode: '', phone: '', email: '' });
    setFormOpen(true);
  };

  const openEdit = (b: BranchRow) => {
    setEditing(b);
    setForm({
      code: b.code,
      name: b.name,
      address: b.address,
      city: b.city,
      state: b.state,
      pincode: b.pincode,
      phone: b.phone,
      email: b.email,
    });
    setFormOpen(true);
  };

  const handleSaveBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiRequest(`/branches/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) });
        toast({ title: 'Branch updated', variant: 'success' });
      } else {
        await apiRequest('/branches', { method: 'POST', body: JSON.stringify(form) });
        toast({ title: 'New campus branch created', variant: 'success' });
      }
      setFormOpen(false);
      loadBranches();
    } catch (err) {
      toast({ title: 'Could not save branch', description: (err as Error).message, variant: 'error' });
    }
  };

  const toggleStatus = async (b: BranchRow) => {
    try {
      await apiRequest(`/branches/${b.id}/toggle-status`, { method: 'PATCH' });
      toast({ title: `Branch ${b.isActive ? 'deactivated' : 'activated'}`, variant: 'info' });
      loadBranches();
    } catch (err) {
      toast({ title: 'Action failed', description: (err as Error).message, variant: 'error' });
    }
  };

  const handleAssignAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminModalBranch) return;
    try {
      await apiRequest(`/branches/${adminModalBranch.id}/assign-admin`, {
        method: 'POST',
        body: JSON.stringify(adminForm),
      });
      toast({ title: 'Branch Admin assigned', variant: 'success' });
      setAdminModalBranch(null);
      setAdminForm({ fullName: '', email: '', mobile: '', password: 'Password@123' });
      loadBranches();
    } catch (err) {
      toast({ title: 'Assignment failed', description: (err as Error).message, variant: 'error' });
    }
  };

  const openDetail = async (id: string) => {
    try {
      const res = await apiRequest<BranchDetail>(`/branches/${id}`);
      setDetail(res);
    } catch (err) {
      toast({ title: 'Failed to load branch details', description: (err as Error).message, variant: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#142B4A]">Branch Management</h1>
          <p className="text-xs text-[#64748B] mt-1">
            Manage academy campuses, branch administrators, and branch-level financial performance.
          </p>
        </div>
        <Button variant="primary" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Create Branch
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-64 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {branches.map((b) => (
            <Card key={b.id} hover className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF3FF] text-[#3157C8]">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold text-[#142B4A]">{b.name}</h3>
                      <p className="text-xs font-mono text-[#64748B]">{b.code}</p>
                    </div>
                  </div>
                  <Badge tone={b.isActive ? 'paid' : 'neutral'}>
                    {b.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>

                <div className="space-y-1.5 text-xs text-[#64748B]">
                  <p className="flex items-start gap-2">
                    <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#94A3B8]" />
                    <span>
                      {b.address}, {b.city}, {b.state} {b.pincode}
                    </span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
                    <span>{b.phone} • {b.email}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Users className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
                    <span>
                      Admin:{' '}
                      <strong className="text-[#142B4A]">
                        {b.branchAdmins[0]?.fullName || 'Unassigned'}
                      </strong>
                    </span>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#FAFBFD] border border-[#E5E9F0] p-3">
                  <div>
                    <p className="text-[11px] text-[#64748B]">Collected</p>
                    <p className="font-display text-sm font-bold text-emerald-700 tabular-nums">
                      {formatInr(b.stats.totalCollected)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#64748B]">Pending Fees</p>
                    <p className="font-display text-sm font-bold text-orange-700 tabular-nums">
                      {formatInr(b.stats.totalPending)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#64748B]">Students</p>
                    <p className="text-xs font-semibold text-[#142B4A] tabular-nums">{b.stats.students}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#64748B]">Teachers / Batches</p>
                    <p className="text-xs font-semibold text-[#142B4A] tabular-nums">
                      {b.stats.teachers} / {b.stats.batches}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#F1F5F9]">
                <Button variant="outline" size="sm" onClick={() => openDetail(b.id)}>
                  View Details
                </Button>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setAdminModalBranch(b)}
                    title="Assign Branch Admin"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => openEdit(b)}>
                    Edit
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => toggleStatus(b)}>
                    {b.isActive ? 'Deactivate' : 'Activate'}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create/Edit Branch Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Branch' : 'Create New Branch'}
        size="md"
      >
        <form onSubmit={handleSaveBranch} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <FieldLabel required>Branch Code</FieldLabel>
              <Input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="PUN-01"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel required>Branch Name</FieldLabel>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Pune Main Campus"
                required
              />
            </div>
          </div>
          <div>
            <FieldLabel required>Street Address</FieldLabel>
            <Input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <FieldLabel required>City</FieldLabel>
              <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} required />
            </div>
            <div>
              <FieldLabel required>State</FieldLabel>
              <Input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} required />
            </div>
            <div>
              <FieldLabel required>Pincode</FieldLabel>
              <Input value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} required />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel required>Contact Phone</FieldLabel>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
            </div>
            <div>
              <FieldLabel required>Branch Email</FieldLabel>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editing ? 'Save Changes' : 'Create Branch'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Assign Branch Admin Modal */}
      <Modal
        open={Boolean(adminModalBranch)}
        onClose={() => setAdminModalBranch(null)}
        title={`Assign Branch Admin — ${adminModalBranch?.name}`}
        size="sm"
      >
        <form onSubmit={handleAssignAdmin} className="space-y-4">
          <div>
            <FieldLabel required>Full Name</FieldLabel>
            <Input
              value={adminForm.fullName}
              onChange={(e) => setAdminForm({ ...adminForm, fullName: e.target.value })}
              required
            />
          </div>
          <div>
            <FieldLabel required>Email</FieldLabel>
            <Input
              type="email"
              value={adminForm.email}
              onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
              required
            />
          </div>
          <div>
            <FieldLabel required>Mobile</FieldLabel>
            <Input
              value={adminForm.mobile}
              onChange={(e) => setAdminForm({ ...adminForm, mobile: e.target.value })}
              required
            />
          </div>
          <div>
            <FieldLabel required>Initial Password</FieldLabel>
            <Input
              type="password"
              value={adminForm.password}
              onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAdminModalBranch(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Assign Admin
            </Button>
          </div>
        </form>
      </Modal>

      {/* Branch Detail Modal */}
      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `${detail.name} (${detail.code})` : 'Branch Detail'}
        size="xl"
      >
        {detail && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-[#E5E9F0] p-3">
                <p className="text-xs text-[#64748B]">Students</p>
                <p className="font-display text-lg font-bold text-[#142B4A]">{detail.students.length}</p>
              </div>
              <div className="rounded-xl border border-[#E5E9F0] p-3">
                <p className="text-xs text-[#64748B]">Teachers</p>
                <p className="font-display text-lg font-bold text-[#142B4A]">{detail.teachers.length}</p>
              </div>
              <div className="rounded-xl border border-[#E5E9F0] p-3">
                <p className="text-xs text-[#64748B]">Fee Collection</p>
                <p className="font-display text-lg font-bold text-emerald-700 tabular-nums">
                  {formatInr(detail.stats.totalCollected)}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E9F0] p-3">
                <p className="text-xs text-[#64748B]">Pending Fees</p>
                <p className="font-display text-lg font-bold text-orange-700 tabular-nums">
                  {formatInr(detail.stats.totalPending)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[#E5E9F0] p-4">
                <h4 className="font-display text-sm font-bold text-[#142B4A] mb-3">
                  Branch Students ({detail.students.length})
                </h4>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {detail.students.map((s) => (
                    <div key={s.id} className="flex justify-between text-xs py-1.5 border-b border-[#F1F5F9]">
                      <div>
                        <p className="font-semibold text-[#182230]">{s.fullName}</p>
                        <p className="text-[#64748B]">{s.course.name}</p>
                      </div>
                      <span className="font-mono text-[#3157C8]">{s.studentCode}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[#E5E9F0] p-4">
                <h4 className="font-display text-sm font-bold text-[#142B4A] mb-3">
                  Branch Faculty ({detail.teachers.length})
                </h4>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {detail.teachers.map((t) => (
                    <div key={t.id} className="flex justify-between text-xs py-1.5 border-b border-[#F1F5F9]">
                      <div>
                        <p className="font-semibold text-[#182230]">{t.user.fullName}</p>
                        <p className="text-[#64748B]">{t.subjects.join(', ')}</p>
                      </div>
                      <span className="font-mono text-[#64748B]">{t.employeeCode}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
