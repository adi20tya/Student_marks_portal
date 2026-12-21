import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, getApiErrorMessage } from '../api/client';
import { AddStudentModal } from '../components/AddStudentModal';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { ClassId, VALID_CLASSES } from '../config/constants';
import { useAuth } from '../context/AuthContext';
import { StudentRecord } from '../types';

export function AdminClassStudentsPage() {
  const { classId } = useParams<{ classId: string }>();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);

  const defaultClass: ClassId = VALID_CLASSES.includes(classId as ClassId)
    ? (classId as ClassId)
    : '8A';

  const fetchStudents = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<{ students: StudentRecord[] }>(
        `/admin/classes/${classId}/students`
      );
      setStudents(response.data.students);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load students.'));
    } finally {
      setLoading(false);
    }
  }, [classId]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => s.fullName.toLowerCase().includes(q));
  }, [students, search]);

  const handleLogout = () => {
    logout();
    navigate('/admin/login', { replace: true });
  };

  const handleStudentAdded = (student: StudentRecord) => {
    showToast('success', `${student.fullName} added to Class ${student.class}.`);
    if (student.class === classId) {
      fetchStudents();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <Link
              to="/admin"
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-sm text-slate-600 hover:bg-slate-50"
            >
              &larr; Classes
            </Link>
            <div>
              <h1 className="text-lg font-bold text-slate-900">Class {classId}</h1>
              <p className="text-sm text-slate-600">
                {students.length} registered {students.length === 1 ? 'student' : 'students'}
              </p>
            </div>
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

      <main className="mx-auto max-w-6xl space-y-4 px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name..."
            className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>

        {loading && (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Loading students...
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
            <p>{error}</p>
            <button
              type="button"
              onClick={fetchStudents}
              className="mt-3 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && students.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            No students registered in this class yet
          </div>
        )}

        {!loading && !error && students.length > 0 && filteredStudents.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            No students match "{search}"
          </div>
        )}

        {!loading && !error && filteredStudents.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-slate-700">Roll no.</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-700">Name</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-700">Class</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-700">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filteredStudents.map((student) => (
                  <tr
                    key={student._id}
                    onClick={() => navigate(`/admin/student/${student._id}`)}
                    className="cursor-pointer hover:bg-indigo-50/50"
                  >
                    <td className="px-4 py-3 font-medium text-slate-900">{student.rollNumber}</td>
                    <td className="px-4 py-3 font-medium text-indigo-700">{student.fullName}</td>
                    <td className="px-4 py-3 text-slate-600">{student.class}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={student.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

      <AddStudentModal
        open={addModalOpen}
        defaultClass={defaultClass}
        onClose={() => setAddModalOpen(false)}
        onSuccess={handleStudentAdded}
      />
    </div>
  );
}
