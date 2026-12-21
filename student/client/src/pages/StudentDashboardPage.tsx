import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, getApiErrorMessage } from '../api/client';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  createEmptyMarksState,
  EditableMarksState,
  MarksTable,
  marksGridToEditableState,
  validateAndBuildMarksGrid,
  validatePartialMarksGrid,
} from '../components/MarksTable';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { ExamId, SubjectId } from '../config/constants';
import { useAuth } from '../context/AuthContext';
import { StudentRecord } from '../types';

export function StudentDashboardPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editableMarks, setEditableMarks] = useState<EditableMarksState>(() =>
    createEmptyMarksState()
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fetchMe = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<{ student: StudentRecord }>('/student/me');
      setStudent(response.data.student);
      setEditableMarks(marksGridToEditableState(response.data.student.marks));
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to load your marksheet.');
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  const handleMarkChange = (subjectId: SubjectId, examId: ExamId, value: string) => {
    setValidationError(null);
    setEditableMarks((prev) => ({
      ...prev,
      [subjectId]: {
        ...prev[subjectId],
        [examId]: value,
      },
    }));
  };

  const handleSaveDraft = async () => {
    const check = validatePartialMarksGrid(editableMarks);
    if (!check.valid) {
      setValidationError(check.error);
      return;
    }

    setValidationError(null);
    setSaving(true);
    try {
      const response = await api.patch<{ student: StudentRecord }>('/student/marks', {
        marks: check.marks,
      });
      setStudent(response.data.student);
      setEditableMarks(marksGridToEditableState(response.data.student.marks));
      showToast('success', 'Draft saved. Click "Submit marks" when you are ready for verification.');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to save marks.');
      showToast('error', msg);
      await fetchMe();
    } finally {
      setSaving(false);
    }
  };

  const handlePreSubmit = () => {
    const check = validateAndBuildMarksGrid(editableMarks);
    if (!check.valid) {
      setValidationError(check.error);
      return;
    }
    setValidationError(null);
    setConfirmOpen(true);
  };

  const handleConfirmSubmit = async () => {
    const check = validateAndBuildMarksGrid(editableMarks);
    if (!check.valid) {
      setValidationError(check.error);
      setConfirmOpen(false);
      return;
    }

    setSubmitting(true);
    try {
      const response = await api.post<{ student: StudentRecord }>('/student/marks', {
        marks: check.marks,
      });
      setStudent(response.data.student);
      setConfirmOpen(false);
      showToast('success', 'Marks submitted successfully.');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to submit marks.');
      showToast('error', msg);
      setConfirmOpen(false);
      await fetchMe();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {student ? student.fullName : 'Student Dashboard'}
            </h1>
            {student && (
              <p className="text-sm text-slate-600">
                Class {student.class} &middot; Roll No. {student.rollNumber}
              </p>
            )}
          </div>
          <div className="flex items-center gap-3">
            {student && student.status !== 'NOT_SUBMITTED' && (
              <StatusBadge status={student.status} />
            )}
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
            Loading your marksheet...
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
            <p>{error}</p>
            <button
              type="button"
              onClick={fetchMe}
              className="mt-3 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && student && (
          <div className="space-y-6">
            {student.status === 'NOT_SUBMITTED' ? (
              <>
                <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
                  Enter your marks for all 10 subjects across all 5 exams. Click{' '}
                  <span className="font-semibold">Save</span> anytime to store your progress and
                  update it later. Your marks will only be sent for admin verification when you
                  click <span className="font-semibold">Submit marks</span> — after submitting, you
                  cannot edit.
                </div>

                {validationError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                    {validationError}
                  </div>
                )}

                <MarksTable
                  editable
                  editableMarks={editableMarks}
                  onChange={handleMarkChange}
                />

                <div className="flex flex-wrap justify-end gap-3">
                  <button
                    type="button"
                    disabled={saving || submitting}
                    onClick={handleSaveDraft}
                    className="rounded-lg border border-slate-300 bg-white px-6 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    type="button"
                    disabled={saving || submitting}
                    onClick={handlePreSubmit}
                    className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting ? 'Submitting...' : 'Submit marks'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
                  <span>
                    {student.status === 'VERIFIED'
                      ? 'Your marks have been verified by the admin.'
                      : 'Your marks have been submitted and are pending admin verification.'}
                  </span>
                  <StatusBadge status={student.status} />
                </div>

                <MarksTable editable={false} marks={student.marks} />
              </>
            )}
          </div>
        )}
      </main>

      <ConfirmDialog
        open={confirmOpen}
        title="Confirm Marks Submission"
        message="You can submit only once. You will not be able to edit after this."
        confirmLabel="Submit marks"
        loading={submitting}
        onConfirm={handleConfirmSubmit}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
