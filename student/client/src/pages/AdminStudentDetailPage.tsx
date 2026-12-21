import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, getApiErrorMessage } from '../api/client';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  createEmptyMarksState,
  EditableMarksState,
  MarksTable,
  marksGridToEditableState,
  validateAndBuildMarksGrid,
} from '../components/MarksTable';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import {
  ClassId,
  ExamId,
  normalizeFullName,
  ROLL_RANGES,
  SubjectId,
  VALID_CLASSES,
} from '../config/constants';
import { useAuth } from '../context/AuthContext';
import { StudentRecord } from '../types';

const NAME_REGEX = /^[A-Za-z.\s']+$/;

function hasAnyMarkEntered(state: EditableMarksState): boolean {
  return Object.values(state).some((row) =>
    Object.values(row).some((val) => val.trim() !== '')
  );
}

export function AdminStudentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editClass, setEditClass] = useState<ClassId>('8A');
  const [editRoll, setEditRoll] = useState('');
  const [editableMarks, setEditableMarks] = useState<EditableMarksState>(() =>
    createEmptyMarksState()
  );
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [resetOpen, setResetOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const syncEditFields = useCallback((record: StudentRecord) => {
    setEditName(record.fullName);
    setEditClass(record.class);
    setEditRoll(String(record.rollNumber));
    setEditableMarks(marksGridToEditableState(record.marks));
    setEditError(null);
  }, []);

  const fetchStudent = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<{ student: StudentRecord }>(`/admin/students/${id}`);
      setStudent(response.data.student);
      syncEditFields(response.data.student);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load student details.'));
    } finally {
      setLoading(false);
    }
  }, [id, syncEditFields]);

  useEffect(() => {
    fetchStudent();
  }, [fetchStudent]);

  const handleLogout = () => {
    logout();
    navigate('/admin/login', { replace: true });
  };

  const handleMarkChange = (subjectId: SubjectId, examId: ExamId, value: string) => {
    setEditError(null);
    setEditableMarks((prev) => ({
      ...prev,
      [subjectId]: {
        ...prev[subjectId],
        [examId]: value,
      },
    }));
  };

  const handleSave = async () => {
    if (!student) return;
    setEditError(null);

    const normalizedName = normalizeFullName(editName);
    if (normalizedName.length < 2 || normalizedName.length > 60 || !NAME_REGEX.test(normalizedName)) {
      setEditError("Full name must be 2–60 characters and contain only letters, spaces, '.' and \"'\".");
      return;
    }

    const rollNum = Number(editRoll);
    const range = ROLL_RANGES[editClass];
    if (!Number.isInteger(rollNum) || rollNum < range.min || rollNum > range.max) {
      setEditError(`Roll number for class ${editClass} must be between ${range.min} and ${range.max}.`);
      return;
    }

    const payload: Record<string, unknown> = {
      fullName: normalizedName,
      class: editClass,
      rollNumber: rollNum,
    };

    if (hasAnyMarkEntered(editableMarks)) {
      const check = validateAndBuildMarksGrid(editableMarks);
      if (!check.valid) {
        setEditError(check.error);
        return;
      }
      payload.marks = check.marks;
    }

    setSaving(true);
    try {
      const response = await api.patch<{ student: StudentRecord }>(
        `/admin/students/${student._id}`,
        payload
      );
      setStudent(response.data.student);
      syncEditFields(response.data.student);
      setIsEditing(false);
      showToast('success', 'Student record updated and marked as verified.');
    } catch (err) {
      setEditError(getApiErrorMessage(err, 'Failed to save changes.'));
    } finally {
      setSaving(false);
    }
  };

  const handleVerify = async () => {
    if (!student) return;
    setActionLoading(true);
    try {
      const response = await api.post<{ student: StudentRecord }>(
        `/admin/students/${student._id}/verify`
      );
      setStudent(response.data.student);
      showToast('success', 'Student marks marked as verified.');
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Failed to verify student.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleReset = async () => {
    if (!student) return;
    setActionLoading(true);
    try {
      const response = await api.post<{ student: StudentRecord }>(
        `/admin/students/${student._id}/reset`
      );
      setStudent(response.data.student);
      syncEditFields(response.data.student);
      setIsEditing(false);
      setResetOpen(false);
      showToast('success', 'Submission reset. Student can submit marks again.');
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Failed to reset submission.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!student) return;
    const targetClass = student.class;
    setActionLoading(true);
    try {
      await api.delete(`/admin/students/${student._id}`);
      setDeleteOpen(false);
      showToast('success', 'Student record deleted.');
      navigate(`/admin/class/${targetClass}`, { replace: true });
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Failed to delete student.'));
      setActionLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <Link
              to={student ? `/admin/class/${student.class}` : '/admin'}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-sm text-slate-600 hover:bg-slate-50"
            >
              &larr; {student ? `Class ${student.class}` : 'Classes'}
            </Link>
            <h1 className="text-lg font-bold text-slate-900">Student Detail</h1>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {loading && (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Loading student details...
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
            <p>{error}</p>
            <button
              type="button"
              onClick={fetchStudent}
              className="mt-3 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && student && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              {!isEditing ? (
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-xl font-bold text-slate-900">{student.fullName}</h2>
                      <StatusBadge status={student.status} />
                    </div>
                    <p className="mt-1 text-sm text-slate-600">
                      Class {student.class} &middot; Roll No. {student.rollNumber}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        syncEditFields(student);
                        setIsEditing(true);
                      }}
                      className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                    >
                      Edit
                    </button>
                    {student.status !== 'VERIFIED' && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={handleVerify}
                        className="rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        Mark as verified
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => setResetOpen(true)}
                      className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-sm font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                    >
                      Reset submission
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => setDeleteOpen(true)}
                      className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-sm font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
                    >
                      Delete student
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-slate-900">Edit Student & Marks</h2>
                    <StatusBadge status={student.status} />
                  </div>

                  {editError && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                      {editError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-sm font-medium text-slate-700">Full Name</label>
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => {
                          setEditError(null);
                          setEditName(e.target.value);
                        }}
                        className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700">Class</label>
                      <select
                        value={editClass}
                        onChange={(e) => {
                          setEditError(null);
                          setEditClass(e.target.value as ClassId);
                        }}
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                      >
                        {VALID_CLASSES.map((cls) => (
                          <option key={cls} value={cls}>
                            Class {cls}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700">
                        Roll Number ({ROLL_RANGES[editClass].min}–{ROLL_RANGES[editClass].max})
                      </label>
                      <input
                        type="number"
                        value={editRoll}
                        onChange={(e) => {
                          setEditError(null);
                          setEditRoll(e.target.value);
                        }}
                        className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        syncEditFields(student);
                        setIsEditing(false);
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSave}
                      className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {saving ? 'Saving...' : 'Save changes'}
                    </button>
                  </div>
                </div>
              )}
            </section>

            <MarksTable
              editable={isEditing}
              marks={student.marks}
              editableMarks={editableMarks}
              onChange={handleMarkChange}
            />
          </div>
        )}
      </main>

      <ConfirmDialog
        open={resetOpen}
        title="Reset Student Submission"
        message="This will clear all marks and set the student's status back to Not Submitted so they can submit again."
        confirmLabel="Reset submission"
        loading={actionLoading}
        onConfirm={handleReset}
        onCancel={() => setResetOpen(false)}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete Student"
        message={`Are you sure you want to permanently delete ${student?.fullName ?? 'this student'}? This cannot be undone.`}
        confirmLabel="Delete student"
        variant="danger"
        loading={actionLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
