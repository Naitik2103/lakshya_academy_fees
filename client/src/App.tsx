import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/ui/Toast';
import { AppShell } from './components/layout/AppShell';
import { getHomeRouteForRole, type RoleType } from './lib/utils';

import { LoginPage } from './pages/LoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { BranchesPage } from './pages/BranchesPage';
import { BatchesPage, CoursesPage } from './pages/CoursesBatchesPage';
import { StudentsPage } from './pages/StudentsPage';
import { StudentProfilePage } from './pages/StudentProfilePage';
import { TeachersPage } from './pages/TeachersPage';
import { FeesPage } from './pages/FeesPage';
import { PaymentsPage, ReceiptsPage } from './pages/PaymentsReceiptsPage';
import { ReportsPage } from './pages/ReportsPage';
import {
  ActivityLogsPage,
  NotificationsPage,
  SettingsPage,
} from './pages/NotificationsLogsSettingsPage';
import { TeacherDashboardPage } from './pages/TeacherPortalPage';
import { StudentPortalPage } from './pages/StudentPortalPage';
import { ParentPortalPage } from './pages/ParentPortalPage';

function RequireRole({
  roles,
  children,
}: {
  roles?: RoleType[];
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFBFD] text-sm text-[#64748B]">
        Loading Lakshya Academy...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.roleType)) {
    return <Navigate to={getHomeRouteForRole(user.roleType)} replace />;
  }
  return <>{children}</>;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getHomeRouteForRole(user.roleType)} replace />;
}

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<HomeRedirect />} />

            <Route
              element={
                <RequireRole>
                  <AppShell />
                </RequireRole>
              }
            >
              {/* Super Admin & Branch Admin */}
              <Route
                path="/dashboard"
                element={
                  <RequireRole roles={['SUPER_ADMIN', 'BRANCH_ADMIN']}>
                    <AdminDashboardPage />
                  </RequireRole>
                }
              />
              <Route
                path="/branches"
                element={
                  <RequireRole roles={['SUPER_ADMIN']}>
                    <BranchesPage />
                  </RequireRole>
                }
              />
              <Route
                path="/teachers"
                element={
                  <RequireRole roles={['SUPER_ADMIN', 'BRANCH_ADMIN']}>
                    <TeachersPage />
                  </RequireRole>
                }
              />
              <Route
                path="/courses"
                element={
                  <RequireRole roles={['SUPER_ADMIN', 'BRANCH_ADMIN']}>
                    <CoursesPage />
                  </RequireRole>
                }
              />
              <Route
                path="/batches"
                element={
                  <RequireRole roles={['SUPER_ADMIN', 'BRANCH_ADMIN', 'TEACHER']}>
                    <BatchesPage />
                  </RequireRole>
                }
              />
              <Route
                path="/students"
                element={
                  <RequireRole roles={['SUPER_ADMIN', 'BRANCH_ADMIN', 'TEACHER']}>
                    <StudentsPage />
                  </RequireRole>
                }
              />
              <Route
                path="/students/:id"
                element={
                  <RequireRole roles={['SUPER_ADMIN', 'BRANCH_ADMIN', 'TEACHER']}>
                    <StudentProfilePage />
                  </RequireRole>
                }
              />
              <Route
                path="/fees"
                element={
                  <RequireRole roles={['SUPER_ADMIN', 'BRANCH_ADMIN']}>
                    <FeesPage />
                  </RequireRole>
                }
              />
              <Route
                path="/payments"
                element={
                  <RequireRole roles={['SUPER_ADMIN', 'BRANCH_ADMIN']}>
                    <PaymentsPage />
                  </RequireRole>
                }
              />
              <Route
                path="/receipts"
                element={
                  <RequireRole roles={['SUPER_ADMIN', 'BRANCH_ADMIN']}>
                    <ReceiptsPage />
                  </RequireRole>
                }
              />
              <Route
                path="/reports"
                element={
                  <RequireRole roles={['SUPER_ADMIN', 'BRANCH_ADMIN']}>
                    <ReportsPage />
                  </RequireRole>
                }
              />
              <Route
                path="/activity-logs"
                element={
                  <RequireRole roles={['SUPER_ADMIN', 'BRANCH_ADMIN']}>
                    <ActivityLogsPage />
                  </RequireRole>
                }
              />

              {/* Teacher Portal */}
              <Route
                path="/teacher"
                element={
                  <RequireRole roles={['TEACHER']}>
                    <TeacherDashboardPage />
                  </RequireRole>
                }
              />

              {/* Student Portal */}
              <Route
                path="/student"
                element={
                  <RequireRole roles={['STUDENT']}>
                    <StudentPortalPage section="dashboard" />
                  </RequireRole>
                }
              />
              <Route
                path="/student/profile"
                element={
                  <RequireRole roles={['STUDENT']}>
                    <StudentPortalPage section="profile" />
                  </RequireRole>
                }
              />
              <Route
                path="/student/fees"
                element={
                  <RequireRole roles={['STUDENT']}>
                    <StudentPortalPage section="fees" />
                  </RequireRole>
                }
              />
              <Route
                path="/student/payments"
                element={
                  <RequireRole roles={['STUDENT']}>
                    <StudentPortalPage section="payments" />
                  </RequireRole>
                }
              />
              <Route
                path="/student/receipts"
                element={
                  <RequireRole roles={['STUDENT']}>
                    <StudentPortalPage section="receipts" />
                  </RequireRole>
                }
              />

              {/* Parent Portal */}
              <Route
                path="/parent"
                element={
                  <RequireRole roles={['PARENT']}>
                    <ParentPortalPage section="dashboard" />
                  </RequireRole>
                }
              />
              <Route
                path="/parent/profile"
                element={
                  <RequireRole roles={['PARENT']}>
                    <ParentPortalPage section="profile" />
                  </RequireRole>
                }
              />
              <Route
                path="/parent/fees"
                element={
                  <RequireRole roles={['PARENT']}>
                    <ParentPortalPage section="fees" />
                  </RequireRole>
                }
              />
              <Route
                path="/parent/payments"
                element={
                  <RequireRole roles={['PARENT']}>
                    <ParentPortalPage section="payments" />
                  </RequireRole>
                }
              />
              <Route
                path="/parent/receipts"
                element={
                  <RequireRole roles={['PARENT']}>
                    <ParentPortalPage section="receipts" />
                  </RequireRole>
                }
              />

              {/* Shared */}
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<HomeRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
