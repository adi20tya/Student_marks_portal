import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { api, getApiErrorMessage } from '../api/client';
import { ClassId, normalizeFullName, ROLL_RANGES, VALID_CLASSES } from '../config/constants';
import { StudentRecord } from '../types';

const NAME_REGEX = /^[A-Za-z.\s']+$/;

const addStudentSchema = z
  .object({
    fullName: z
      .string()
      .transform((val) => normalizeFullName(val))
      .refine((val) => val.length >= 2 && val.length <= 60, {
        message: 'Full name must be between 2 and 60 characters',
      })
      .refine((val) => NAME_REGEX.test(val), {
        message: "Full name can only contain letters, spaces, '.' and \"'\"",
      }),
    class: z.enum(VALID_CLASSES, {
      errorMap: () => ({ message: 'Please select a valid class' }),
    }),
    rollNumber: z.coerce
      .number({ invalid_type_error: 'Roll number must be a number' })
      .int('Roll number must be a whole number'),
  })
  .superRefine((data, ctx) => {
    const range = ROLL_RANGES[data.class];
    if (data.rollNumber < range.min || data.rollNumber > range.max) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['rollNumber'],
        message: `Roll number for class ${data.class} must be between ${range.min} and ${range.max}`,
      });
    }
  });

type AddStudentForm = z.infer<typeof addStudentSchema>;

interface AddStudentModalProps {
  open: boolean;
  defaultClass?: ClassId;
  onClose: () => void;
  onSuccess: (student: StudentRecord) => void;
}

export function AddStudentModal({
  open,
  defaultClass = '8A',
  onClose,
  onSuccess,
}: AddStudentModalProps) {
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AddStudentForm>({
    resolver: zodResolver(addStudentSchema),
    defaultValues: {
      fullName: '',
      class: defaultClass,
      rollNumber: undefined,
    },
  });

  useEffect(() => {
    if (open) {
      setServerError(null);
      reset({
        fullName: '',
        class: defaultClass,
        rollNumber: undefined,
      });
    }
  }, [open, defaultClass, reset]);

  if (!open) return null;

  const selectedClass = (watch('class') as ClassId) || defaultClass;
  const rollRange = ROLL_RANGES[selectedClass] || ROLL_RANGES['8A'];

  const onSubmit = async (values: AddStudentForm) => {
    setServerError(null);
    try {
      const response = await api.post<{ student: StudentRecord }>('/admin/students', values);
      onSuccess(response.data.student);
      onClose();
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Failed to add student. Please try again.'));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-student-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h3 id="add-student-modal-title" className="text-lg font-semibold text-slate-900">
            Add Student
          </h3>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            aria-label="Close"
          >
            &times;
          </button>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Pre-register a student so they can log in and fill their marks.
        </p>

        {serverError && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4" noValidate>
          <div>
            <label htmlFor="add-fullName" className="block text-sm font-medium text-slate-700">
              Full Name
            </label>
            <input
              id="add-fullName"
              type="text"
              placeholder="e.g. Rahul Kumar Sharma"
              {...register('fullName')}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
            {errors.fullName && (
              <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="add-class" className="block text-sm font-medium text-slate-700">
              Class
            </label>
            <select
              id="add-class"
              {...register('class')}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            >
              {VALID_CLASSES.map((cls) => (
                <option key={cls} value={cls}>
                  Class {cls}
                </option>
              ))}
            </select>
            {errors.class && <p className="mt-1 text-xs text-red-600">{errors.class.message}</p>}
          </div>

          <div>
            <label htmlFor="add-rollNumber" className="block text-sm font-medium text-slate-700">
              Roll Number
            </label>
            <input
              id="add-rollNumber"
              type="number"
              inputMode="numeric"
              min={rollRange.min}
              max={rollRange.max}
              placeholder={`${rollRange.min} – ${rollRange.max}`}
              {...register('rollNumber')}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
            <p className="mt-1 text-xs text-slate-500">
              Valid roll numbers for Class {selectedClass}: {rollRange.min} to {rollRange.max}
            </p>
            {errors.rollNumber && (
              <p className="mt-1 text-xs text-red-600">{errors.rollNumber.message}</p>
            )}
          </div>

          <div className="mt-6 flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? 'Adding...' : 'Add student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
