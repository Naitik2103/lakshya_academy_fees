import { useEffect, useState } from 'react';
import {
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
import { Download, Printer } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, downloadProtectedFile } from '../lib/api';
import { formatDate, formatInr } from '../lib/utils';
import { DataTable, type ColumnDef } from '../components/ui/DataTable';
import {
  Button,
  Card,
  FeeStatusBadge,
  Input,
  KpiCard,
  Select,
  Skeleton,
  Tabs,
} from '../components/ui/Primitives';
import { Calendar, CreditCard, IndianRupee, Percent } from 'lucide-react';

const METHOD_COLORS = ['#142B4A', '#3157C8', '#059669', '#D97706', '#64748B'];

export function ReportsPage() {
  const { user } = useAuth();
  const [data, setData] = useState<any | null>(null);
  const [branches, setBranches] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('overview');

  const [filters, setFilters] = useState({
    branchId: 'ALL',
    classId: 'ALL',
    batchId: 'ALL',
    paymentMethod: 'ALL',
    fromDate: '',
    toDate: '',
  });

  useEffect(() => {
    Promise.all([
      apiRequest<any[]>('/branches').catch(() => []),
      apiRequest<any[]>('/academics/classes').catch(() => []),
      apiRequest<any[]>('/academics/batches').catch(() => []),
    ]).then(([br, cl, ba]) => {
      setBranches(br);
      setClasses(cl);
      setBatches(ba);
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v && v !== 'ALL') params.set(k, v);
    });
    apiRequest<any>(`/reports/summary?${params.toString()}`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [filters]);

  const studentColumns: ColumnDef<any>[] = [
    {
      key: 'student',
      header: 'Student',
      sortValue: (r) => r.studentName,
      render: (r) => (
        <div>
          <p className="font-semibold text-[#142B4A]">{r.studentName}</p>
          <p className="text-xs text-[#64748B]">
            {r.studentCode} • {r.branchName}
          </p>
        </div>
      ),
    },
    {
      key: 'course',
      header: 'Course & Batch',
      render: (r) => (
        <div className="text-xs">
          <p className="font-medium">{r.courseName}</p>
          <p className="text-[#64748B]">{r.batchName}</p>
        </div>
      ),
    },
    {
      key: 'payable',
      header: 'Net Payable',
      align: 'right',
      sortValue: (r) => r.totalPayable,
      render: (r) => <span className="tabular-nums">{formatInr(r.totalPayable)}</span>,
    },
    {
      key: 'discount',
      header: 'Discounts',
      align: 'right',
      sortValue: (r) => r.discountAmount,
      render: (r) => <span className="tabular-nums text-[#64748B]">{formatInr(r.discountAmount)}</span>,
    },
    {
      key: 'paid',
      header: 'Paid',
      align: 'right',
      sortValue: (r) => r.paidAmount,
      render: (r) => <span className="font-semibold tabular-nums text-emerald-700">{formatInr(r.paidAmount)}</span>,
    },
    {
      key: 'pending',
      header: 'Pending',
      align: 'right',
      sortValue: (r) => r.remainingAmount,
      render: (r) => <span className="font-bold tabular-nums text-[#142B4A]">{formatInr(r.remainingAmount)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <FeeStatusBadge status={r.status} />,
    },
  ];

  const overdueRows = (data?.studentWise || []).filter((s: any) => s.status === 'OVERDUE');
  const pendingRows = (data?.studentWise || []).filter((s: any) => s.remainingAmount > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#142B4A]">Reports &amp; Financial Analytics</h1>
          <p className="text-xs text-[#64748B] mt-1">
            Real-time collection summaries, overdue diagnostics, payment method breakdowns, and Excel/PDF exports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </Button>
          <Button
            variant="primary"
            onClick={() => downloadProtectedFile('/reports/export/xlsx', 'lakshya-financial-report.xlsx')}
          >
            <Download className="h-4 w-4" />
            Export Excel
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4 no-print">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {user?.roleType === 'SUPER_ADMIN' && (
            <Select
              value={filters.branchId}
              onChange={(e) => setFilters({ ...filters, branchId: e.target.value })}
              className="text-xs"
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
            value={filters.classId}
            onChange={(e) => setFilters({ ...filters, classId: e.target.value })}
            className="text-xs"
          >
            <option value="ALL">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select
            value={filters.batchId}
            onChange={(e) => setFilters({ ...filters, batchId: e.target.value })}
            className="text-xs"
          >
            <option value="ALL">All Batches</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <Select
            value={filters.paymentMethod}
            onChange={(e) => setFilters({ ...filters, paymentMethod: e.target.value })}
            className="text-xs"
          >
            <option value="ALL">All Payment Methods</option>
            <option value="ONLINE_GATEWAY">Online Gateway</option>
            <option value="UPI">UPI</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="CHEQUE">Cheque</option>
            <option value="CASH">Cash</option>
          </Select>
          <Input
            type="date"
            value={filters.fromDate}
            onChange={(e) => setFilters({ ...filters, fromDate: e.target.value })}
            className="text-xs"
            title="From date"
          />
          <Input
            type="date"
            value={filters.toDate}
            onChange={(e) => setFilters({ ...filters, toDate: e.target.value })}
            className="text-xs"
            title="To date"
          />
        </div>
      </Card>

      {loading || !data ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          {/* Collection Timeframes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard
              label="Daily / Weekly Collection"
              value={formatInr(data.totals.weeklyCollection)}
              sublabel={`Today: ${formatInr(data.totals.dailyCollection)}`}
              icon={<Calendar className="h-5 w-5" />}
              accent="blue"
            />
            <KpiCard
              label="Monthly / Yearly Collection"
              value={formatInr(data.totals.yearlyCollection)}
              sublabel={`This month: ${formatInr(data.totals.monthlyCollection)}`}
              icon={<IndianRupee className="h-5 w-5" />}
              accent="green"
            />
            <KpiCard
              label="Pending & Overdue"
              value={formatInr(data.totals.totalPending)}
              sublabel={`Overdue: ${formatInr(data.totals.totalOverdue)}`}
              icon={<CreditCard className="h-5 w-5" />}
              accent="orange"
            />
            <KpiCard
              label="Discounts & Scholarships"
              value={formatInr(data.totals.totalDiscounts)}
              sublabel={`${data.totals.transactionCount} verified receipts`}
              icon={<Percent className="h-5 w-5" />}
              accent="navy"
            />
          </div>

          <Tabs
            active={tab}
            onChange={setTab}
            tabs={[
              { id: 'overview', label: 'Charts & Method Breakdown' },
              { id: 'student-wise', label: 'Student-Wise Ledger', count: data.studentWise.length },
              { id: 'pending', label: 'Pending Fees', count: pendingRows.length },
              { id: 'overdue', label: 'Overdue Fees', count: overdueRows.length },
            ]}
          />

          {tab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <Card className="lg:col-span-7 p-5">
                <h3 className="font-display text-base font-bold text-[#142B4A] mb-4">
                  Branch-wise Revenue vs Pending
                </h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.branchRevenue}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E9F0" vertical={false} />
                      <XAxis dataKey="branchName" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(val: number) => formatInr(val)} />
                      <Bar dataKey="collected" name="Collected" fill="#142B4A" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="pending" name="Pending" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="lg:col-span-5 p-5">
                <h3 className="font-display text-base font-bold text-[#142B4A] mb-4">
                  Collection by Payment Method
                </h3>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.byMethod}
                        dataKey="amount"
                        nameKey="method"
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={78}
                      >
                        {data.byMethod.map((_: any, i: number) => (
                          <Cell key={i} fill={METHOD_COLORS[i % METHOD_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val: number) => formatInr(val)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-1.5 pt-2 border-t border-[#F1F5F9]">
                  {data.byMethod.map((m: any, i: number) => (
                    <div key={m.method} className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-2 text-[#475569]">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: METHOD_COLORS[i % METHOD_COLORS.length] }}
                        />
                        {m.method.replace(/_/g, ' ')} ({m.count})
                      </span>
                      <span className="font-semibold tabular-nums text-[#142B4A]">
                        {formatInr(m.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}

          {tab === 'student-wise' && (
            <DataTable
              data={data.studentWise}
              columns={studentColumns}
              rowKey={(r) => r.assignmentId}
              searchPlaceholder="Filter students..."
              searchFilter={(r, q) =>
                r.studentName.toLowerCase().includes(q) || r.studentCode.toLowerCase().includes(q)
              }
            />
          )}

          {tab === 'pending' && (
            <DataTable
              data={pendingRows}
              columns={studentColumns}
              rowKey={(r) => r.assignmentId}
              searchPlaceholder="Filter pending accounts..."
              searchFilter={(r, q) =>
                r.studentName.toLowerCase().includes(q) || r.studentCode.toLowerCase().includes(q)
              }
            />
          )}

          {tab === 'overdue' && (
            <DataTable
              data={overdueRows}
              columns={[
                ...studentColumns.slice(0, 2),
                {
                  key: 'dueDate',
                  header: 'Due Since',
                  render: (r) => <span className="text-xs font-semibold text-red-600">{formatDate(r.dueDate)}</span>,
                },
                ...studentColumns.slice(4),
              ]}
              rowKey={(r) => r.assignmentId}
            />
          )}
        </>
      )}
    </div>
  );
}
