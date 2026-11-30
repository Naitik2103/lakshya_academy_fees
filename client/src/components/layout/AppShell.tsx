import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
  GraduationCap,
  IndianRupee,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { cn, ROLE_LABELS, type RoleType } from '../../lib/utils';
import { LakshyaLogo } from '../brand/LakshyaLogo';
import { Select } from '../ui/Primitives';

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

function getNavForRole(role: RoleType): NavItem[] {
  if (role === 'SUPER_ADMIN') {
    return [
      { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
      { label: 'Branches', to: '/branches', icon: Building2 },
      { label: 'Students', to: '/students', icon: GraduationCap },
      { label: 'Teachers', to: '/teachers', icon: UserCheck },
      { label: 'Courses', to: '/courses', icon: BookOpen },
      { label: 'Batches', to: '/batches', icon: Layers },
      { label: 'Fee Management', to: '/fees', icon: IndianRupee },
      { label: 'Payments', to: '/payments', icon: CreditCard },
      { label: 'Receipts', to: '/receipts', icon: FileText },
      { label: 'Reports & Analytics', to: '/reports', icon: BarChart3 },
      { label: 'Notifications', to: '/notifications', icon: Bell },
      { label: 'Activity Logs', to: '/activity-logs', icon: Activity },
      { label: 'Settings', to: '/settings', icon: Settings },
    ];
  }
  if (role === 'BRANCH_ADMIN') {
    return [
      { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
      { label: 'Students', to: '/students', icon: GraduationCap },
      { label: 'Teachers', to: '/teachers', icon: UserCheck },
      { label: 'Courses', to: '/courses', icon: BookOpen },
      { label: 'Batches', to: '/batches', icon: Layers },
      { label: 'Fee Management', to: '/fees', icon: IndianRupee },
      { label: 'Payments', to: '/payments', icon: CreditCard },
      { label: 'Receipts', to: '/receipts', icon: FileText },
      { label: 'Reports & Analytics', to: '/reports', icon: BarChart3 },
      { label: 'Notifications', to: '/notifications', icon: Bell },
      { label: 'Activity Logs', to: '/activity-logs', icon: Activity },
      { label: 'Settings', to: '/settings', icon: Settings },
    ];
  }
  if (role === 'TEACHER') {
    return [
      { label: 'Dashboard', to: '/teacher', icon: LayoutDashboard },
      { label: 'Assigned Students', to: '/students', icon: Users },
      { label: 'My Batches', to: '/batches', icon: Layers },
      { label: 'Notifications', to: '/notifications', icon: Bell },
      { label: 'Settings', to: '/settings', icon: Settings },
    ];
  }
  if (role === 'STUDENT') {
    return [
      { label: 'Dashboard', to: '/student', icon: LayoutDashboard },
      { label: 'My Profile', to: '/student/profile', icon: GraduationCap },
      { label: 'My Fees', to: '/student/fees', icon: IndianRupee },
      { label: 'Payment History', to: '/student/payments', icon: CreditCard },
      { label: 'My Receipts', to: '/student/receipts', icon: FileText },
      { label: 'Notifications', to: '/notifications', icon: Bell },
      { label: 'Settings', to: '/settings', icon: Settings },
    ];
  }
  // PARENT
  return [
    { label: 'Dashboard', to: '/parent', icon: LayoutDashboard },
    { label: 'Child Profile', to: '/parent/profile', icon: GraduationCap },
    { label: 'Fee Status', to: '/parent/fees', icon: IndianRupee },
    { label: 'Payment History', to: '/parent/payments', icon: CreditCard },
    { label: 'Receipts', to: '/parent/receipts', icon: FileText },
    { label: 'Notifications', to: '/notifications', icon: Bell },
    { label: 'Settings', to: '/settings', icon: Settings },
  ];
}

export function AppShell() {
  const { user, logout, selectedChildId, setSelectedChildId } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    apiRequest<{ unreadCount: number }>('/notifications')
      .then((res) => {
        if (active) setUnreadCount(res.unreadCount);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [location.pathname]);

  if (!user) return null;

  const navItems = getNavForRole(user.roleType);
  const initials = user.fullName
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => (
    <div className="flex h-full flex-col bg-[#142B4A] text-white select-none">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-white/10">
        <LakshyaLogo compact={collapsed && !isMobile} tone="light" />
        {!isMobile ? (
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:flex h-7 w-7 items-center justify-center rounded-md text-blue-200/70 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        ) : (
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1.5 text-blue-200 hover:bg-white/10 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Role / Branch Context Chip */}
      {(!collapsed || isMobile) && (
        <div className="px-4 pt-3.5 pb-1">
          <div className="rounded-lg bg-white/7 border border-white/10 px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-blue-200/70">
              {ROLE_LABELS[user.roleType]}
            </p>
            <p className="text-xs font-medium text-white truncate mt-0.5">
              {user.branch ? user.branch.name : 'All Campuses • Central'}
            </p>
          </div>
        </div>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/dashboard' || item.to === '/student' || item.to === '/parent' || item.to === '/teacher'}
              className={({ isActive }) =>
                cn(
                  'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-all duration-150',
                  isActive
                    ? 'bg-[#3157C8] text-white shadow-xs'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white',
                  collapsed && !isMobile && 'justify-center px-2'
                )
              }
              title={collapsed && !isMobile ? item.label : undefined}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-blue-200" />
                  )}
                  <Icon className="h-4.5 w-4.5 shrink-0" />
                  {(!collapsed || isMobile) && (
                    <span className="truncate flex-1">{item.label}</span>
                  )}
                  {(!collapsed || isMobile) && item.to === '/notifications' && unreadCount > 0 && (
                    <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">
                      {unreadCount}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* User Footer */}
      <div className="border-t border-white/10 p-3">
        <div className={cn('flex items-center gap-2.5', collapsed && !isMobile && 'justify-center')}>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#3157C8] text-xs font-bold text-white">
            {initials}
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">{user.fullName}</p>
              <p className="text-[11px] text-blue-200/70 truncate">{user.email}</p>
            </div>
          )}
          {(!collapsed || isMobile) && (
            <button
              onClick={handleLogout}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
        {collapsed && !isMobile && (
          <button
            onClick={handleLogout}
            className="mt-2 flex w-full justify-center rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="min-h-screen flex bg-[#FAFBFD] text-[#182230]">
      {/* Desktop Sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 76 : 260 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className="hidden lg:block shrink-0 border-r border-[#142B4A] no-print sticky top-0 h-screen"
      >
        <SidebarContent />
      </motion.aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-[#142B4A]/50 backdrop-blur-[1px]"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="fixed inset-y-0 left-0 w-72 z-10 shadow-2xl"
            >
              <SidebarContent isMobile />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-30 h-16 border-b border-[#E5E9F0] bg-white/95 backdrop-blur-sm px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg border border-[#E5E9F0] p-2 text-[#142B4A] hover:bg-[#F3F5F8]"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-[#64748B]">
              <span className="font-medium text-[#142B4A]">Academic Year 2026–27</span>
              <span className="text-slate-300">•</span>
              <span>{todayFormatted}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Parent Child Switcher */}
            {user.roleType === 'PARENT' && user.linkedChildren.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="hidden md:inline text-xs font-medium text-[#64748B]">Viewing Child:</span>
                <Select
                  value={selectedChildId || user.linkedChildren[0].id}
                  onChange={(e) => setSelectedChildId(e.target.value)}
                  className="h-8.5 text-xs font-semibold text-[#142B4A] bg-[#EEF3FF] border-[#C7D7FE] w-48 sm:w-64 whitespace-nowrap"
                >
                  {user.linkedChildren.map((child) => (
                    <option key={child.id} value={child.id}>
                      {child.fullName} ({child.studentCode})
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <button
              onClick={() => navigate('/notifications')}
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E9F0] bg-white text-[#64748B] hover:text-[#142B4A] hover:bg-[#F3F5F8] transition-colors cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#3157C8] px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
