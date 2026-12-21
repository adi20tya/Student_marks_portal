import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, getApiErrorMessage } from '../api/client';
import { AddStudentModal } from '../components/AddStudentModal';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { ClassSummary, StudentRecord } from '../types';

export function AdminClassesPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [classes, setClasses] = useState<ClassSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);

  const fetchClasses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<{ classes: ClassSummary[] }>('/admin/classes');
      setClasses(response.data.classes);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load classes.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  const handleLogout = () => {
    logout();
    navigate('/admin/login', { replace: true });
  };

  const handleStudentAdded = (student: StudentRecord) => {
    showToast('success', `${student.fullName} added to Class ${student.class}.`);
    fetchClasses();
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <h1 className="text-lg font-bold text-slate-900">Admin Dashboard</h1>
            <p className="text-sm text-slate-600">Select a class to view and verify marks</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              + Add student
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {loading && (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Loading classes...
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
            <p>{error}</p>
            <button
              type="button"
              onClick={fetchClasses}
              className="mt-3 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {classes.map((cls) => (
              <Link
                key={cls.classId}
                to={`/admin/class/${cls.classId}`}
                className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl font-bold text-slate-900 group-hover:text-indigo-600">
                    Class {cls.classId}
                  </span>
                  <span className="text-sm font-medium text-indigo-600">&rarr;</span>
                </div>
                <div className="mt-4 space-y-1 text-sm text-slate-600">
                  <div className="flex justify-between">
                    <span>Registered</span>
                    <span className="font-semibold text-slate-900">{cls.totalStudents}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Submitted</span>
                    <span className="font-semibold text-slate-900">{cls.submittedCount}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>

      <AddStudentModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onSuccess={handleStudentAdded}
      />
    </div>
  );
}
