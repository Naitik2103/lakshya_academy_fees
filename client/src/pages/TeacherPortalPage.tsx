import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Clock, GraduationCap, Layers } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { Badge, Button, Card, KpiCard, Skeleton } from '../components/ui/Primitives';

export function TeacherDashboardPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<any>('/dashboard/teacher')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#3157C8]">
          Faculty Workspace • {data.teacher.branch.name}
        </p>
        <h1 className="font-display text-2xl font-bold text-[#142B4A] mt-0.5">
          Welcome, {data.teacher.qualification ? `${data.teacher.employeeCode}` : 'Faculty'}
        </h1>
        <p className="text-xs text-[#64748B] mt-1">
          Subjects: {data.teacher.subjects.join(', ')} • Access limited to assigned batches and students.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          label="Assigned Batches"
          value={data.batches.length}
          sublabel={data.teacher.branch.name}
          icon={<Layers className="h-5 w-5" />}
          accent="blue"
        />
        <KpiCard
          label="Assigned Students"
          value={data.students.length}
          sublabel="Active enrollments"
          icon={<GraduationCap className="h-5 w-5" />}
          accent="navy"
        />
        <KpiCard
          label="Subjects Taught"
          value={data.teacher.subjects.length}
          sublabel={data.teacher.subjects.join(' • ')}
          icon={<BookOpen className="h-5 w-5" />}
          accent="green"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5 p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-[#142B4A]">My Assigned Batches</h2>
          {data.batches.map((b: any) => (
            <div key={b.id} className="rounded-xl border border-[#E5E9F0] bg-[#FAFBFD] p-3.5 space-y-1">
              <div className="flex items-center justify-between">
                <p className="font-display text-sm font-bold text-[#142B4A]">{b.name}</p>
                <Badge tone="partial">{b.assignedSubject || b.course.name}</Badge>
              </div>
              <p className="text-xs text-[#64748B]">
                {b.course.name} • {b.academicClass.name}
              </p>
              <p className="text-xs text-[#64748B] flex items-center gap-1.5 pt-1">
                <Clock className="h-3.5 w-3.5" /> {b.timing} • {b._count?.students ?? 0} students
              </p>
            </div>
          ))}
        </Card>

        <Card className="lg:col-span-7 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#142B4A]">
              Assigned Students ({data.students.length})
            </h2>
            <Button variant="outline" size="sm" onClick={() => navigate('/students')}>
              Full Roster
            </Button>
          </div>
          <div className="divide-y divide-[#F1F5F9]">
            {data.students.map((s: any) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <button
                    onClick={() => navigate(`/students/${s.id}`)}
                    className="text-sm font-semibold text-[#142B4A] hover:text-[#3157C8] cursor-pointer"
                  >
                    {s.fullName}
                  </button>
                  <p className="text-xs text-[#64748B]">
                    {s.studentCode} • {s.batch.name}
                  </p>
                </div>
                <span className="text-xs text-[#64748B]">{s.mobile}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
