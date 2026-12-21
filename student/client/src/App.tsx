import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { RequireAdmin, RequireStudent } from './components/RouteGuards';
import { ToastProvider } from './components/Toast';
import { AuthProvider } from './context/AuthContext';
import { AdminClassesPage } from './pages/AdminClassesPage';
import { AdminClassStudentsPage } from './pages/AdminClassStudentsPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminStudentDetailPage } from './pages/AdminStudentDetailPage';
import { StudentDashboardPage } from './pages/StudentDashboardPage';
import { StudentLoginPage } from './pages/StudentLoginPage';

export function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<StudentLoginPage />} />

            <Route element={<RequireStudent />}>
              <Route path="/student/dashboard" element={<StudentDashboardPage />} />
            </Route>

            <Route path="/admin/login" element={<AdminLoginPage />} />

            <Route element={<RequireAdmin />}>
              <Route path="/admin" element={<AdminClassesPage />} />
              <Route path="/admin/class/:classId" element={<AdminClassStudentsPage />} />
              <Route path="/admin/student/:id" element={<AdminStudentDetailPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
