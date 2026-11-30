import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  Building2,
  CalendarClock,
  CreditCard,
  FileText,
  GraduationCap,
  IndianRupee,
  Plus,
  Receipt as ReceiptIcon,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { formatDate, formatDateTime, formatInr } from '../lib/utils';
import { ReceiptModal } from '../components/receipts/ReceiptModal';
import { Button, Card, KpiCard, Select, Skeleton } from '../components/ui/Primitives';

interface DashboardData {
  kpis: {
    totalStudents: number;
    totalTeachers: number;
    totalBranches: number;
    totalFeeCollection: number;
    totalPendingFees: number;
    monthlyCollection: number;
    totalTransactions: number;
  };
  charts: {
    monthlyRevenue: { month: string; collected: number; admissions: number }[];
    yearlyRevenue: { year: string; revenue: number }[];
    paidVsPending: { name: string; value: number }[];
    branchCollection: {
      branchId: string;
      branchName: string;
      code: string;
      collected: number;
      pending: number;
    }[];
    feeStatusBreakdown: { paid: number; partial: number; pending: number; overdue: number };
  };
  recent: {
    admissions: {
      id: string;
      studentCode: string;
      fullName: string;
      admissionDate: string;
      branch: { name: string };
      course: { name: string };
    }[];
    payments: {
      id: string;
      amount: string;
      paymentDate: string;
      paymentMethod: string;
      student: { id: string; fullName: string; studentCode: string };
      branch: { name: string };
      receipt?: { id: string; receiptNumber: string } | null;
    }[];
    receipts: {
      id: string;
      receiptNumber: string;
      studentName: string;
      amountPaid: string;
      paymentDate: string;
    }[];
    activities: {
      id: string;
      userName: string | null;
      action: string;
      description: string;
      createdAt: string;
    }[];
  };
}

export function AdminDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewReceiptId, setPreviewReceiptId] = useState<string | null>(null);

  useEffect(() => {
    if (user?.roleType === 'SUPER_ADMIN') {
      apiRequest<{ id: string; name: string }[]>('/branches').then(setBranches).catch(() => {});
    }
  }, [user?.roleType]);

  useEffect(() => {
    setLoading(true);
    const query =
      user?.roleType === 'SUPER_ADMIN' && branchFilter !== 'ALL'
        ? `?branchId=${branchFilter}`
        : '';
    apiRequest<DashboardData>(`/dashboard/admin${query}`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [branchFilter, user?.roleType]);

  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#3157C8]">
            {user?.roleType === 'SUPER_ADMIN' ? 'Executive Overview' : `${user?.branch?.name || 'Branch'} Operations`}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#142B4A] mt-0.5">
            Welcome back, {user?.fullName.split(' ')[0]}
          </h1>
          <p className="text-xs text-[#64748B] mt-1">{today}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user?.roleType === 'SUPER_ADMIN' && (
            <Select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="w-48 h-9.5 text-xs font-medium"
            >
              <option value="ALL">All Campus Branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          )}
          <Button variant="outline" onClick={() => navigate('/reports')}>
            <FileText className="h-4 w-4" />
            Reports
          </Button>
          <Button variant="secondary" onClick={() => navigate('/fees')}>
            <IndianRupee className="h-4 w-4" />
            Record Payment
          </Button>
          <Button variant="primary" onClick={() => navigate('/students')}>
            <Plus className="h-4 w-4" />
            Add Student
          </Button>
        </div>
      </div>

      {/* KPI Grid */}
      {loading || !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard
              label="Total Fee Collection"
              value={formatInr(data.kpis.totalFeeCollection)}
              sublabel={`${data.kpis.totalTransactions} verified transactions`}
              icon={<IndianRupee className="h-5 w-5" />}
              accent="green"
            />
            <KpiCard
              label="Total Pending Fees"
              value={formatInr(data.kpis.totalPendingFees)}
              sublabel={`${data.charts.feeStatusBreakdown.overdue} accounts overdue`}
              icon={<CalendarClock className="h-5 w-5" />}
              accent="orange"
            />
            <KpiCard
              label="This Month Collection"
              value={formatInr(data.kpis.monthlyCollection)}
              sublabel="Verified current month ledger"
              icon={<CreditCard className="h-5 w-5" />}
              accent="blue"
            />
            <KpiCard
              label="Active Students & Faculty"
              value={`${data.kpis.totalStudents} / ${data.kpis.totalTeachers}`}
              sublabel={`Across ${data.kpis.totalBranches} active campus${data.kpis.totalBranches === 1 ? '' : 'es'}`}
              icon={<GraduationCap className="h-5 w-5" />}
              accent="navy"
            />
          </div>

          {/* Primary Analytics Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Monthly Collection & Enrollment Trend */}
            <Card className="lg:col-span-8 p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
                <div>
                  <h2 className="font-display text-base font-bold text-[#142B4A]">
                    Monthly Fee Collection
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Verified revenue settled across recent academic months
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md bg-[#EEF3FF] px-2.5 py-1 text-xs font-semibold text-[#3157C8]">
                  Live Database Ledger
                </span>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.charts.monthlyRevenue} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="laBlueFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3157C8" stopOpacity={0.18} />
                        <stop offset="95%" stopColor="#3157C8" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E9F0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                    />
                    <Tooltip
                      formatter={(val: number) => [formatInr(val), 'Collected']}
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #E5E9F0',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="collected"
                      stroke="#3157C8"
                      strokeWidth={2.5}
                      fill="url(#laBlueFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Paid vs Pending Breakdown */}
            <Card className="lg:col-span-4 p-5 sm:p-6 flex flex-col justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-[#142B4A]">
                  Collection vs Pending
                </h2>
                <p className="text-xs text-[#64748B]">Overall receivables position</p>
              </div>

              <div className="h-52 w-full my-2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.charts.paidVsPending}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      <Cell fill="#142B4A" />
                      <Cell fill="#F59E0B" />
                    </Pie>
                    <Tooltip formatter={(val: number) => formatInr(val)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#E5E9F0] text-xs">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                    <span className="h-2 w-2 rounded-full bg-[#142B4A]" />
                    Collected
                  </span>
                  <p className="font-display font-bold text-[#142B4A] mt-0.5 tabular-nums">
                    {formatInr(data.kpis.totalFeeCollection)}
                  </p>
                </div>
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                    <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
                    Pending
                  </span>
                  <p className="font-display font-bold text-[#142B4A] mt-0.5 tabular-nums">
                    {formatInr(data.kpis.totalPendingFees)}
                  </p>
                </div>
              </div>
            </Card>
          </div>

          {/* Secondary Charts Row: Branch-wise Collection & Student Enrollment */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-7 p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-base font-bold text-[#142B4A]">
                    Branch-wise Collection &amp; Pending
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Comparison of realized fees against pending dues
                  </p>
                </div>
                <Building2 className="h-4.5 w-4.5 text-[#64748B]" />
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.branchCollection} barGap={6}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E9F0" vertical={false} />
                    <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                    />
                    <Tooltip formatter={(val: number) => formatInr(val)} />
                    <Bar dataKey="collected" name="Collected" fill="#142B4A" radius={[5, 5, 0, 0]} />
                    <Bar dataKey="pending" name="Pending" fill="#93B4FF" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="lg:col-span-5 p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-base font-bold text-[#142B4A]">
                    Monthly Student Admissions
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Enrollment intake over the last 6 months
                  </p>
                </div>
                <UserCheck className="h-4.5 w-4.5 text-[#64748B]" />
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.monthlyRevenue}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E9F0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Bar dataKey="admissions" name="New Admissions" fill="#3157C8" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Activity Feeds */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Latest Payments */}
            <Card className="p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-base font-bold text-[#142B4A]">Latest Payments</h2>
                  <p className="text-xs text-[#64748B]">Recent verified transactions &amp; receipts</p>
                </div>
                <button
                  onClick={() => navigate('/payments')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#3157C8] hover:underline cursor-pointer"
                >
                  View all <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="divide-y divide-[#F1F5F9]">
                {data.recent.payments.map((p) => (
                  <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <button
                        onClick={() => navigate(`/students/${p.student.id}`)}
                        className="text-sm font-semibold text-[#142B4A] hover:text-[#3157C8] truncate block cursor-pointer"
                      >
                        {p.student.fullName}
                      </button>
                      <p className="text-xs text-[#64748B] truncate">
                        {p.student.studentCode} • {p.paymentMethod.replace(/_/g, ' ')} • {formatDate(p.paymentDate)}
                      </p>
                    </div>
                    <div className="text-right shrink-0 flex items-center gap-3">
                      <div>
                        <p className="text-sm font-bold text-emerald-700 tabular-nums">
                          {formatInr(p.amount)}
                        </p>
                        <p className="text-[11px] text-[#64748B]">{p.branch.name}</p>
                      </div>
                      {p.receipt && (
                        <button
                          onClick={() => setPreviewReceiptId(p.receipt!.id)}
                          className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#3157C8] hover:bg-[#EEF3FF] cursor-pointer"
                          title={`View ${p.receipt.receiptNumber}`}
                        >
                          <ReceiptIcon className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Recent Admissions & Admin Activity */}
            <Card className="p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-base font-bold text-[#142B4A]">
                    Recent Admissions &amp; Audit Trail
                  </h2>
                  <p className="text-xs text-[#64748B]">Latest enrollments and operational events</p>
                </div>
                <button
                  onClick={() => navigate('/activity-logs')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#3157C8] hover:underline cursor-pointer"
                >
                  Audit logs <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-3">
                {data.recent.admissions.slice(0, 3).map((st) => (
                  <div
                    key={st.id}
                    onClick={() => navigate(`/students/${st.id}`)}
                    className="flex items-center justify-between rounded-lg border border-[#E5E9F0] bg-[#FAFBFD] px-3.5 py-2.5 hover:border-[#3157C8]/40 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#142B4A] truncate">{st.fullName}</p>
                      <p className="text-xs text-[#64748B] truncate">
                        {st.course.name} • {st.branch.name}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-[#3157C8] shrink-0 ml-2">
                      {st.studentCode}
                    </span>
                  </div>
                ))}
                <div className="pt-2 border-t border-[#F1F5F9] space-y-2">
                  {data.recent.activities.slice(0, 3).map((act) => (
                    <div key={act.id} className="flex items-start justify-between gap-2 text-xs">
                      <p className="text-[#475569] leading-snug">{act.description}</p>
                      <span className="text-[11px] text-[#94A3B8] shrink-0">
                        {formatDateTime(act.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        </>
      )}

      <ReceiptModal receiptId={previewReceiptId} onClose={() => setPreviewReceiptId(null)} />
    </div>
  );
}
