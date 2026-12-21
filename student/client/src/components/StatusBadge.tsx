import { StudentStatus } from '../config/constants';

const STATUS_STYLES: Record<StudentStatus, { label: string; className: string }> = {
  NOT_SUBMITTED: {
    label: 'Not submitted',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  SUBMITTED: {
    label: 'Pending verification',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  VERIFIED: {
    label: 'Verified by admin',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
};

export function StatusBadge({ status }: { status: StudentStatus }) {
  const style = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${style.className}`}
    >
      {style.label}
    </span>
  );
}
