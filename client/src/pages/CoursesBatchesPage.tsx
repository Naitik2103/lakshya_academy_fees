import React, { useEffect, useState } from 'react';
import { BookOpen, Clock, Layers, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { formatInr } from '../lib/utils';
import { Badge, Button, Card, FieldLabel, Input, Modal, Select, Textarea } from '../components/ui/Primitives';
import { useToast } from '../components/ui/Toast';

export function CoursesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [courses, setCourses] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    code: '',
    name: '',
    description: '',
    durationMonths: '12',
    defaultFee: '75000',
    branchId: '',
  });

  const load = () => {
    apiRequest<any[]>('/academics/courses').then(setCourses);
    apiRequest<any[]>('/branches').then(setBranches).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/academics/courses', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          branchId: form.branchId || null,
        }),
      });
      toast({ title: 'Course created', variant: 'success' });
      setOpen(false);
      load();
    } catch (err) {
      toast({ title: 'Error creating course', description: (err as Error).message, variant: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#142B4A]">Course Management</h1>
          <p className="text-xs text-[#64748B] mt-1">
            Academic programs, tuition baselines, and enrollment distribution.
          </p>
        </div>
        {(user?.roleType === 'SUPER_ADMIN' || user?.roleType === 'BRANCH_ADMIN') && (
          <Button variant="primary" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Course
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {courses.map((c) => (
          <Card key={c.id} hover className="p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF3FF] text-[#3157C8]">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#142B4A]">{c.name}</h3>
                  <p className="text-xs font-mono text-[#64748B]">{c.code}</p>
                </div>
              </div>
              <Badge tone={c.isActive ? 'paid' : 'neutral'}>{c.isActive ? 'Active' : 'Archived'}</Badge>
            </div>
            {c.description && <p className="text-xs text-[#64748B] leading-relaxed">{c.description}</p>}
            <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[#F1F5F9] text-xs">
              <div>
                <span className="text-[#64748B]">Standard Fee</span>
                <p className="font-display font-bold text-[#142B4A] mt-0.5 tabular-nums">
                  {formatInr(c.defaultFee)}
                </p>
              </div>
              <div>
                <span className="text-[#64748B]">Duration</span>
                <p className="font-semibold text-[#142B4A] mt-0.5">{c.durationMonths} Months</p>
              </div>
              <div>
                <span className="text-[#64748B]">Students / Batches</span>
                <p className="font-semibold text-[#142B4A] mt-0.5 tabular-nums">
                  {c._count?.students ?? 0} / {c._count?.batches ?? 0}
                </p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Create Course" size="md">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <FieldLabel required>Course Code</FieldLabel>
              <Input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="JEE-2027"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel required>Course Title</FieldLabel>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
          </div>
          <div>
            <FieldLabel>Description</FieldLabel>
            <Textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <FieldLabel required>Duration (Months)</FieldLabel>
              <Input
                type="number"
                value={form.durationMonths}
                onChange={(e) => setForm({ ...form, durationMonths: e.target.value })}
                required
              />
            </div>
            <div>
              <FieldLabel required>Standard Fee (INR)</FieldLabel>
              <Input
                type="number"
                value={form.defaultFee}
                onChange={(e) => setForm({ ...form, defaultFee: e.target.value })}
                required
              />
            </div>
            {user?.roleType === 'SUPER_ADMIN' && (
              <div>
                <FieldLabel>Campus Scope</FieldLabel>
                <Select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
                  <option value="">All Branches</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Course
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function BatchesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [batches, setBatches] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [years, setYears] = useState<any[]>([]);
  const [open, setOpen] = useState(false);

  const [form, setForm] = useState({
    code: '',
    name: '',
    timing: '08:00 AM - 11:30 AM',
    capacity: '40',
    branchId: '',
    courseId: '',
    classId: '',
    academicYearId: '',
  });

  const load = async () => {
    const [b, br, c, cl, y] = await Promise.all([
      apiRequest<any[]>('/academics/batches'),
      apiRequest<any[]>('/branches').catch(() => []),
      apiRequest<any[]>('/academics/courses'),
      apiRequest<any[]>('/academics/classes'),
      apiRequest<any[]>('/academics/academic-years'),
    ]);
    setBatches(b);
    setBranches(br);
    setCourses(c);
    setClasses(cl);
    setYears(y);
    setForm((prev) => ({
      ...prev,
      branchId: prev.branchId || br[0]?.id || user?.branch?.id || '',
      courseId: prev.courseId || c[0]?.id || '',
      classId: prev.classId || cl[0]?.id || '',
      academicYearId: prev.academicYearId || y.find((yr: any) => yr.isCurrent)?.id || y[0]?.id || '',
    }));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/academics/batches', { method: 'POST', body: JSON.stringify(form) });
      toast({ title: 'Batch created', variant: 'success' });
      setOpen(false);
      load();
    } catch (err) {
      toast({ title: 'Could not create batch', description: (err as Error).message, variant: 'error' });
    }
  };

  const canManage = user?.roleType === 'SUPER_ADMIN' || user?.roleType === 'BRANCH_ADMIN';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#142B4A]">Batch Management</h1>
          <p className="text-xs text-[#64748B] mt-1">
            Class schedules, capacity utilization, and faculty allocations.
          </p>
        </div>
        {canManage && (
          <Button variant="primary" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" />
            Create Batch
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {batches.map((b) => (
          <Card key={b.id} hover className="p-5 space-y-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EEF3FF] text-[#3157C8]">
                  <Layers className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-[#142B4A]">{b.name}</h3>
                  <p className="text-[11px] font-mono text-[#64748B]">{b.code}</p>
                </div>
              </div>
              <Badge tone="partial">{b.branch?.code}</Badge>
            </div>
            <div className="space-y-1 text-xs text-[#64748B]">
              <p>
                Course: <strong className="text-[#182230]">{b.course?.name}</strong>
              </p>
              <p>
                Class: <strong className="text-[#182230]">{b.academicClass?.name}</strong>
              </p>
              <p className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#94A3B8]" />
                {b.timing}
              </p>
            </div>
            <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-xs">
              <span className="text-[#64748B]">
                Enrolled:{' '}
                <strong className="text-[#142B4A] tabular-nums">
                  {b._count?.students ?? 0} / {b.capacity}
                </strong>
              </span>
              <span className="text-[#64748B]">
                Faculty: <strong className="text-[#142B4A]">{b._count?.teachers ?? 0}</strong>
              </span>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Create New Batch" size="md">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <FieldLabel required>Batch Code</FieldLabel>
              <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel required>Batch Name</FieldLabel>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel required>Schedule Timing</FieldLabel>
              <Input value={form.timing} onChange={(e) => setForm({ ...form, timing: e.target.value })} required />
            </div>
            <div>
              <FieldLabel required>Seat Capacity</FieldLabel>
              <Input
                type="number"
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel required>Branch</FieldLabel>
              <Select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
                {branches.map((br) => (
                  <option key={br.id} value={br.id}>
                    {br.name}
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
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel required>Class</FieldLabel>
              <Select value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })}>
                {classes.map((cl) => (
                  <option key={cl.id} value={cl.id}>
                    {cl.name} ({cl.branch?.code})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel required>Academic Year</FieldLabel>
              <Select
                value={form.academicYearId}
                onChange={(e) => setForm({ ...form, academicYearId: e.target.value })}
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
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create Batch
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
