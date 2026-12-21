import { z } from 'zod';
import {
  ClassId,
  EXAMS,
  normalizeFullName,
  ROLL_RANGES,
  SUBJECTS,
  VALID_CLASSES,
} from '../config/constants.js';

const NAME_REGEX = /^[A-Za-z.\s']+$/;

export const fullNameSchema = z
  .string({ required_error: 'Full name is required' })
  .transform((val) => normalizeFullName(val))
  .refine((val) => val.length >= 2 && val.length <= 60, {
    message: 'Full name must be between 2 and 60 characters',
  })
  .refine((val) => NAME_REGEX.test(val), {
    message: "Full name can only contain letters, spaces, '.' and \"'\"",
  });

export const classSchema = z.enum(VALID_CLASSES, {
  errorMap: () => ({ message: 'Class must be one of 6, 7, 8A, 8B' }),
});

export const rollNumberSchema = z.coerce
  .number({ invalid_type_error: 'Roll number must be a number' })
  .int('Roll number must be a whole number');

export function validateRollForClass(
  classId: ClassId,
  rollNumber: number,
  ctx: z.RefinementCtx
): void {
  const range = ROLL_RANGES[classId];
  if (rollNumber < range.min || rollNumber > range.max) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['rollNumber'],
      message: `Roll number for class ${classId} must be between ${range.min} and ${range.max}`,
    });
  }
}

export const studentLoginSchema = z
  .object({
    fullName: fullNameSchema,
    class: classSchema,
    rollNumber: rollNumberSchema,
  })
  .superRefine((data, ctx) => {
    validateRollForClass(data.class, data.rollNumber, ctx);
  });

export const createStudentSchema = studentLoginSchema;

const examShape: Record<string, z.ZodTypeAny> = {};
const partialExamShape: Record<string, z.ZodTypeAny> = {};
for (const exam of EXAMS) {
  const baseMark = z
    .number({
      required_error: `${exam.name} mark is required`,
      invalid_type_error: `${exam.name} mark must be a number`,
    })
    .int(`${exam.name} mark must be a whole number`)
    .min(0, `${exam.name} mark cannot be negative`)
    .max(exam.maxMarks, `${exam.name} mark cannot exceed ${exam.maxMarks}`);
  examShape[exam.id] = baseMark;
  partialExamShape[exam.id] = baseMark.optional();
}

const subjectShape: Record<string, z.ZodTypeAny> = {};
const partialSubjectShape: Record<string, z.ZodTypeAny> = {};
for (const subject of SUBJECTS) {
  subjectShape[subject.id] = z.object(examShape, {
    required_error: `Marks for ${subject.name} are required`,
  });
  partialSubjectShape[subject.id] = z.object(partialExamShape).optional();
}

export const marksSchema = z.object(subjectShape, {
  required_error: 'Marks are required',
});

export const partialMarksSchema = z.object(partialSubjectShape, {
  required_error: 'Marks are required',
});

export const submitMarksSchema = z.object({
  marks: marksSchema,
});

export const saveDraftMarksSchema = z.object({
  marks: partialMarksSchema,
});

export const adminLoginSchema = z.object({
  username: z.string({ required_error: 'Username is required' }).min(1, 'Username is required'),
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required'),
});

export const adminUpdateStudentSchema = z
  .object({
    fullName: fullNameSchema.optional(),
    class: classSchema.optional(),
    rollNumber: rollNumberSchema.optional(),
    marks: marksSchema.optional(),
  })
  .refine(
    (data) =>
      data.fullName !== undefined ||
      data.class !== undefined ||
      data.rollNumber !== undefined ||
      data.marks !== undefined,
    { message: 'At least one field must be provided to update' }
  );
