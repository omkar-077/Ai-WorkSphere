import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { NotificationProvider } from './context/NotificationContext';
import ProtectedRoute from './routes/ProtectedRoute';
import AppLayout from './layouts/AppLayout';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import HrDashboardPage from './pages/HrDashboardPage';
import ManagerDashboardPage from './pages/ManagerDashboardPage';
import EmployeeDashboardPage from './pages/EmployeeDashboardPage';
import EmployeeManagementPage from './pages/EmployeeManagementPage';
import DepartmentManagementPage from './pages/DepartmentManagementPage';
import TaskManagementPage from './pages/TaskManagementPage';
import TaskDetailsPage from './pages/TaskDetailsPage';
import MyTasksPage from './pages/MyTasksPage';
import DocumentManagementPage from './pages/DocumentManagementPage';
import ChatbotPage from './pages/ChatbotPage';
import LeaveManagementPage from './pages/LeaveManagementPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfileSettingsPage from './pages/ProfileSettingsPage';

function RootRedirect() {
  const { user, loading, homePath } = useAuth();
  if (loading) return null;
  return <Navigate to={user ? homePath : '/login'} replace />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <NotificationProvider>
          <Routes>
            {/* Public Auth Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* Protected App Routes */}
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                {/* Role Dashboards */}
                <Route element={<ProtectedRoute allowedRoles={['hr_admin']} />}>
                  <Route path="/hr/dashboard" element={<HrDashboardPage />} />
                  <Route path="/employees" element={<EmployeeManagementPage />} />
                  <Route path="/departments" element={<DepartmentManagementPage />} />
                </Route>

                <Route element={<ProtectedRoute allowedRoles={['manager']} />}>
                  <Route path="/manager/dashboard" element={<ManagerDashboardPage />} />
                </Route>

                <Route element={<ProtectedRoute allowedRoles={['employee']} />}>
                  <Route path="/employee/dashboard" element={<EmployeeDashboardPage />} />
                </Route>

                <Route element={<ProtectedRoute allowedRoles={['hr_admin', 'manager']} />}>
                  <Route path="/tasks" element={<TaskManagementPage />} />
                </Route>

                {/* Shared Authenticated Routes */}
                <Route path="/my-tasks" element={<MyTasksPage />} />
                <Route path="/tasks/:id" element={<TaskDetailsPage />} />
                <Route path="/documents" element={<DocumentManagementPage />} />
                <Route path="/chatbot" element={<ChatbotPage />} />
                <Route path="/leaves" element={<LeaveManagementPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/profile" element={<ProfileSettingsPage />} />
              </Route>
            </Route>

            <Route path="/" element={<RootRedirect />} />
            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </NotificationProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
