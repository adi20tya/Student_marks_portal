import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { api, getApiErrorMessage } from '../api/client';
import { ClassId, normalizeFullName, ROLL_RANGES, VALID_CLASSES } from '../config/constants';
import { useAuth } from '../context/AuthContext';

const NAME_REGEX = /^[A-Za-z.\s']+$/;

const studentLoginSchema = z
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

type StudentLoginForm = z.infer<typeof studentLoginSchema>;

export function StudentLoginPage() {
  const { isAuthenticated, role, loginStudent } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthenticated && role === 'student') {
      navigate('/student/dashboard', { replace: true });
    }
  }, [isAuthenticated, role, navigate]);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<StudentLoginForm>({
    resolver: zodResolver(studentLoginSchema),
    defaultValues: {
      fullName: '',
      class: '8A',
      rollNumber: undefined,
    },
  });

  const selectedClass = watch('class') as ClassId;
  const rollRange = ROLL_RANGES[selectedClass] || ROLL_RANGES['8A'];

  const onSubmit = async (values: StudentLoginForm) => {
    setServerError(null);
    try {
      const response = await api.post<{ token: string }>('/student/login', values);
      loginStudent(response.data.token);
      navigate('/student/dashboard');
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Login failed. Please check your details.'));
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-slate-900">Student Marks Portal</h1>
          <p className="mt-1 text-sm text-slate-600">
            Log in with the name, class, and roll number registered by your school
          </p>
        </div>

        {serverError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="fullName" className="block text-sm font-medium text-slate-700">
              Full Name
            </label>
            <input
              id="fullName"
              type="text"
              autoComplete="name"
              placeholder="e.g. Rahul Kumar Sharma"
              {...register('fullName')}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
            {errors.fullName && (
              <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="class" className="block text-sm font-medium text-slate-700">
              Class
            </label>
            <select
              id="class"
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
            <label htmlFor="rollNumber" className="block text-sm font-medium text-slate-700">
              Roll Number
            </label>
            <input
              id="rollNumber"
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

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? 'Logging in...' : 'Continue'}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-4 text-center">
          <Link
            to="/admin/login"
            className="text-xs font-medium text-slate-500 hover:text-indigo-600"
          >
            Admin Login
          </Link>
        </div>
      </div>
    </div>
  );
}
