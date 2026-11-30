import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, Download, Send, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, downloadProtectedFile } from '../lib/api';
import { formatDateTime } from '../lib/utils';
import { DataTable, type ColumnDef } from '../components/ui/DataTable';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  FieldLabel,
  Input,
  Modal,
  Select,
  Skeleton,
  Tabs,
  Textarea,
} from '../components/ui/Primitives';
import { useToast } from '../components/ui/Toast';

export function NotificationsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [form, setForm] = useState({ title: '', message: '', targetRole: '' });

  const load = () => {
    setLoading(true);
    apiRequest<{ notifications: any[] }>('/notifications')
      .then((res) => setNotifications(res.notifications))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: string) => {
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
    load();
  };

  const markAllRead = async () => {
    await apiRequest('/notifications/mark-all-read', { method: 'POST' });
    toast({ title: 'All notifications marked as read', variant: 'info' });
    load();
  };

  const runDueReminders = async () => {
    const res = await apiRequest<{ evaluated: number; notificationsSent: number }>(
      '/notifications/evaluate-reminders',
      { method: 'POST' }
    );
    toast({
      title: 'Due reminder scan complete',
      description: `Evaluated ${res.evaluated} accounts, sent ${res.notificationsSent} reminder(s).`,
      variant: 'success',
    });
    load();
  };

  const sendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest<{ sentTo: number }>('/notifications/broadcast', {
      method: 'POST',
      body: JSON.stringify({
        title: form.title,
        message: form.message,
        targetRole: form.targetRole || undefined,
      }),
    });
    toast({ title: `Update sent to ${res.sentTo} user(s)`, variant: 'success' });
    setBroadcastOpen(false);
    setForm({ title: '', message: '', targetRole: '' });
    load();
  };

  const isAdmin = user?.roleType === 'SUPER_ADMIN' || user?.roleType === 'BRANCH_ADMIN';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#142B4A]">Notifications &amp; Reminders</h1>
          <p className="text-xs text-[#64748B] mt-1">
            Payment confirmations, receipt alerts, and configurable fee due reminders.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={markAllRead}>
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </Button>
          {isAdmin && (
            <>
              <Button variant="outline" size="sm" onClick={runDueReminders}>
                Run Due Reminders
              </Button>
              <Button variant="primary" size="sm" onClick={() => setBroadcastOpen(true)}>
                <Send className="h-4 w-4" />
                Send Update
              </Button>
            </>
          )}
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-72 w-full" />
      ) : notifications.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title="You're all caught up"
            description="No alerts or reminders in your inbox right now."
          />
        </Card>
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <Card
              key={n.id}
              className={`p-4 flex items-start justify-between gap-4 ${
                !n.isRead ? 'border-[#C7D7FE] bg-[#EEF3FF]/35' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge tone={n.type === 'OVERDUE_FEE' ? 'overdue' : n.type === 'PAYMENT_SUCCESS' ? 'paid' : 'partial'}>
                    {n.type.replace(/_/g, ' ')}
                  </Badge>
                  {!n.isRead && <span className="h-2 w-2 rounded-full bg-[#3157C8]" />}
                </div>
                <h4 className="font-display text-sm font-bold text-[#142B4A]">{n.title}</h4>
                <p className="text-xs text-[#475569] leading-relaxed">{n.message}</p>
                <p className="text-[11px] text-[#94A3B8]">{formatDateTime(n.createdAt)}</p>
              </div>
              {!n.isRead && (
                <Button variant="ghost" size="sm" onClick={() => markRead(n.id)}>
                  Mark read
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal open={broadcastOpen} onClose={() => setBroadcastOpen(false)} title="Broadcast Admin Update" size="sm">
        <form onSubmit={sendBroadcast} className="space-y-4">
          <div>
            <FieldLabel>Target Audience</FieldLabel>
            <Select value={form.targetRole} onChange={(e) => setForm({ ...form, targetRole: e.target.value })}>
              <option value="">All Users</option>
              <option value="STUDENT">Students Only</option>
              <option value="PARENT">Parents Only</option>
              <option value="TEACHER">Faculty Only</option>
            </Select>
          </div>
          <div>
            <FieldLabel required>Subject / Title</FieldLabel>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div>
            <FieldLabel required>Message</FieldLabel>
            <Textarea
              rows={3}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setBroadcastOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Send Broadcast
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function ActivityLogsPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [entityFilter, setEntityFilter] = useState('ALL');

  useEffect(() => {
    setLoading(true);
    const q = entityFilter !== 'ALL' ? `?entityType=${entityFilter}&limit=100` : '?limit=100';
    apiRequest<{ data: any[] }>(`/activity-logs${q}`)
      .then((res) => setLogs(res.data))
      .finally(() => setLoading(false));
  }, [entityFilter]);

  const columns: ColumnDef<any>[] = [
    {
      key: 'time',
      header: 'Timestamp',
      sortValue: (r) => r.createdAt,
      render: (r) => <span className="text-xs text-[#64748B] whitespace-nowrap">{formatDateTime(r.createdAt)}</span>,
    },
    {
      key: 'user',
      header: 'Actor',
      render: (r) => (
        <div>
          <p className="text-xs font-semibold text-[#142B4A]">{r.userName || 'System'}</p>
          <p className="text-[11px] text-[#64748B]">{r.userRole || 'AUTOMATED'}</p>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Event',
      render: (r) => <Badge tone="neutral">{r.action}</Badge>,
    },
    {
      key: 'description',
      header: 'Details',
      render: (r) => <span className="text-xs text-[#182230]">{r.description}</span>,
    },
    {
      key: 'branch',
      header: 'Campus',
      render: (r) => <span className="text-xs text-[#64748B]">{r.branch?.name || 'Central'}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#142B4A]">System Activity &amp; Audit Logs</h1>
        <p className="text-xs text-[#64748B] mt-1">
          Immutable chronological audit record of admissions, payments, corrections, receipts, and permissions.
        </p>
      </div>

      {loading ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <DataTable
          data={logs}
          columns={columns}
          rowKey={(r) => r.id}
          searchPlaceholder="Search activity description or actor..."
          searchFilter={(r, q) =>
            r.description.toLowerCase().includes(q) ||
            (r.userName || '').toLowerCase().includes(q) ||
            r.action.toLowerCase().includes(q)
          }
          toolbarExtra={
            <Select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className="w-44 h-9 text-xs"
            >
              <option value="ALL">All Modules</option>
              <option value="Student">Students</option>
              <option value="FeePayment">Payments</option>
              <option value="PaymentTransaction">Online Gateway</option>
              <option value="Teacher">Teachers</option>
              <option value="Branch">Branches</option>
              <option value="AcademySettings">Settings</option>
            </Select>
          }
        />
      )}
    </div>
  );
}

export function SettingsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [tab, setTab] = useState('account');
  const [settings, setSettings] = useState<any>(null);
  const [years, setYears] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [newYear, setNewYear] = useState({
    name: '2027-28',
    startDate: '2027-04-01',
    endDate: '2028-03-31',
    isCurrent: false,
  });

  const isSuperAdmin = user?.roleType === 'SUPER_ADMIN';

  const load = () => {
    apiRequest<{ settings: any; academicYears: any[]; roles: any[] }>('/settings').then((res) => {
      setSettings(res.settings);
      setYears(res.academicYears);
      setRoles(res.roles);
      if (res.settings && isSuperAdmin) setTab((prev) => (prev === 'account' ? 'academy' : prev));
    });
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/settings', { method: 'PUT', body: JSON.stringify(settings) });
      toast({ title: 'Academy settings saved', variant: 'success' });
    } catch (err) {
      toast({ title: 'Save failed', description: (err as Error).message, variant: 'error' });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(passwords),
      });
      toast({ title: 'Password updated successfully', variant: 'success' });
      setPasswords({ currentPassword: '', newPassword: '' });
    } catch (err) {
      toast({ title: 'Could not update password', description: (err as Error).message, variant: 'error' });
    }
  };

  const handleAddYear = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/settings/academic-years', { method: 'POST', body: JSON.stringify(newYear) });
      toast({ title: 'Academic year added', variant: 'success' });
      load();
    } catch (err) {
      toast({ title: 'Failed to add year', description: (err as Error).message, variant: 'error' });
    }
  };

  const togglePermission = async (rpId: string, enabled: boolean) => {
    try {
      await apiRequest(`/settings/permissions/${rpId}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled }),
      });
      toast({ title: 'Permission matrix updated', variant: 'info' });
      load();
    } catch (err) {
      toast({ title: 'Update failed', description: (err as Error).message, variant: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#142B4A]">Settings &amp; Configuration</h1>
          <p className="text-xs text-[#64748B] mt-1">
            Academy identity, receipt templates, fee reminders, permissions, and account security.
          </p>
        </div>
        {isSuperAdmin && (
          <Button
            variant="outline"
            onClick={() => downloadProtectedFile('/settings/backup', 'lakshya-academy-backup.json')}
          >
            <Download className="h-4 w-4" />
            Export Database Backup
          </Button>
        )}
      </div>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          ...(isSuperAdmin
            ? [
                { id: 'academy', label: 'Academy & Receipts' },
                { id: 'reminders', label: 'Fee & Reminders' },
                { id: 'years', label: 'Academic Years' },
                { id: 'permissions', label: 'Role Permissions' },
              ]
            : []),
          { id: 'account', label: 'Password & Security' },
        ]}
      />

      {tab === 'academy' && settings && isSuperAdmin && (
        <Card className="p-6">
          <form onSubmit={handleSaveSettings} className="space-y-4 max-w-2xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel>Academy Name</FieldLabel>
                <Input
                  value={settings.academyName}
                  onChange={(e) => setSettings({ ...settings, academyName: e.target.value })}
                />
              </div>
              <div>
                <FieldLabel>Tagline</FieldLabel>
                <Input
                  value={settings.tagline}
                  onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                />
              </div>
              <div>
                <FieldLabel>Official Email</FieldLabel>
                <Input
                  value={settings.email}
                  onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                />
              </div>
              <div>
                <FieldLabel>Contact Phone</FieldLabel>
                <Input
                  value={settings.phone}
                  onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                />
              </div>
              <div>
                <FieldLabel>Receipt Number Prefix</FieldLabel>
                <Input
                  value={settings.receiptPrefix}
                  onChange={(e) => setSettings({ ...settings, receiptPrefix: e.target.value })}
                />
              </div>
              <div>
                <FieldLabel>Authorized Signatory</FieldLabel>
                <Input
                  value={settings.authorizedSignatory}
                  onChange={(e) => setSettings({ ...settings, authorizedSignatory: e.target.value })}
                />
              </div>
            </div>
            <div>
              <FieldLabel>Headquarters Address</FieldLabel>
              <Input
                value={settings.address}
                onChange={(e) => setSettings({ ...settings, address: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel>Receipt Footer Disclaimer</FieldLabel>
              <Textarea
                rows={2}
                value={settings.receiptFooterNote}
                onChange={(e) => setSettings({ ...settings, receiptFooterNote: e.target.value })}
              />
            </div>
            <Button type="submit" variant="primary">
              Save Academy Settings
            </Button>
          </form>
        </Card>
      )}

      {tab === 'reminders' && settings && isSuperAdmin && (
        <Card className="p-6">
          <form onSubmit={handleSaveSettings} className="space-y-4 max-w-xl">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <FieldLabel>Default Late Fee (INR)</FieldLabel>
                <Input
                  type="number"
                  value={settings.defaultLateFee}
                  onChange={(e) => setSettings({ ...settings, defaultLateFee: e.target.value })}
                />
              </div>
              <div>
                <FieldLabel>Days Before Due</FieldLabel>
                <Input
                  type="number"
                  value={settings.reminderDaysBefore}
                  onChange={(e) => setSettings({ ...settings, reminderDaysBefore: e.target.value })}
                />
              </div>
              <div>
                <FieldLabel>Days After Due</FieldLabel>
                <Input
                  type="number"
                  value={settings.reminderDaysAfter}
                  onChange={(e) => setSettings({ ...settings, reminderDaysAfter: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.reminderOnDueDate}
                  onChange={(e) => setSettings({ ...settings, reminderOnDueDate: e.target.checked })}
                />
                Send in-app reminder on the exact due date
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.enableSmsReminders}
                  onChange={(e) => setSettings({ ...settings, enableSmsReminders: e.target.checked })}
                />
                Enable optional SMS gateway notifications
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.enableWhatsappReminders}
                  onChange={(e) => setSettings({ ...settings, enableWhatsappReminders: e.target.checked })}
                />
                Enable optional WhatsApp reminder notifications
              </label>
            </div>
            <Button type="submit" variant="primary">
              Save Preferences
            </Button>
          </form>
        </Card>
      )}

      {tab === 'years' && isSuperAdmin && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Card className="p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#142B4A]">Configured Academic Years</h3>
            {years.map((y) => (
              <div key={y.id} className="flex items-center justify-between border-b border-[#F1F5F9] py-2 text-xs">
                <div>
                  <p className="font-bold text-[#142B4A]">{y.name}</p>
                  <p className="text-[#64748B]">
                    {y.startDate.slice(0, 10)} → {y.endDate.slice(0, 10)}
                  </p>
                </div>
                {y.isCurrent && <Badge tone="paid">Current Session</Badge>}
              </div>
            ))}
          </Card>

          <Card className="p-5">
            <h3 className="font-display text-sm font-bold text-[#142B4A] mb-3">Add Academic Year</h3>
            <form onSubmit={handleAddYear} className="space-y-3">
              <div>
                <FieldLabel required>Session Label</FieldLabel>
                <Input value={newYear.name} onChange={(e) => setNewYear({ ...newYear, name: e.target.value })} required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <FieldLabel required>Start Date</FieldLabel>
                  <Input
                    type="date"
                    value={newYear.startDate}
                    onChange={(e) => setNewYear({ ...newYear, startDate: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <FieldLabel required>End Date</FieldLabel>
                  <Input
                    type="date"
                    value={newYear.endDate}
                    onChange={(e) => setNewYear({ ...newYear, endDate: e.target.value })}
                    required
                  />
                </div>
              </div>
              <Button type="submit" variant="primary" size="sm">
                Add Session
              </Button>
            </form>
          </Card>
        </div>
      )}

      {tab === 'permissions' && isSuperAdmin && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {roles.map((r) => (
            <Card key={r.id} className="p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-[#3157C8]" />
                <h3 className="font-display text-sm font-bold text-[#142B4A]">{r.label}</h3>
              </div>
              <p className="text-xs text-[#64748B]">{r.description}</p>
              <div className="space-y-1.5 pt-2 border-t border-[#F1F5F9]">
                {r.permissions.map((rp: any) => (
                  <label key={rp.id} className="flex items-center justify-between text-xs py-1 cursor-pointer">
                    <span className="text-[#182230]">{rp.permission.description}</span>
                    <input
                      type="checkbox"
                      checked={rp.enabled}
                      onChange={(e) => togglePermission(rp.id, e.target.checked)}
                    />
                  </label>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'account' && (
        <Card className="p-6 max-w-md">
          <h3 className="font-display text-base font-bold text-[#142B4A] mb-4">Change Account Password</h3>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <FieldLabel required>Current Password</FieldLabel>
              <Input
                type="password"
                value={passwords.currentPassword}
                onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                required
              />
            </div>
            <div>
              <FieldLabel required>New Password (min 8 chars)</FieldLabel>
              <Input
                type="password"
                minLength={8}
                value={passwords.newPassword}
                onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                required
              />
            </div>
            <Button type="submit" variant="primary">
              Update Password
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
