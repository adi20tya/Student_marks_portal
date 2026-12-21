export const VALID_CLASSES = ['6', '7', '8A', '8B'] as const;
export type ClassId = (typeof VALID_CLASSES)[number];

export const ADMIN_CLASS_ORDER: ClassId[] = ['8A', '8B', '7', '6'];

export const ROLL_RANGES: Record<ClassId, { min: number; max: number }> = {
  '6': { min: 601, max: 634 },
  '7': { min: 701, max: 738 },
  '8A': { min: 801, max: 831 },
  '8B': { min: 801, max: 828 },
};

export interface SubjectConfig {
  id: SubjectId;
  name: string;
}

export const SUBJECTS = [
  { id: 'hindi', name: 'Hindi' },
  { id: 'english', name: 'English' },
  { id: 'maths', name: 'Maths' },
  { id: 'science', name: 'Science' },
  { id: 'socialScience', name: 'Social Science' },
  { id: 'environmentScience', name: 'Environment Science' },
  { id: 'homeScience', name: 'Home Science' },
  { id: 'sanskrit', name: 'Sanskrit' },
  { id: 'arts', name: 'Arts' },
  { id: 'physicalEducation', name: 'Physical Education' },
] as const;

export type SubjectId = (typeof SUBJECTS)[number]['id'];

export const EXAMS = [
  { id: 'unitTest1', name: 'Unit Test 1', maxMarks: 100 },
  { id: 'halfYearly', name: 'Half Yearly', maxMarks: 100 },
  { id: 'unitTest2', name: 'Unit Test 2', maxMarks: 100 },
  { id: 'yearlyExam', name: 'Yearly Exam', maxMarks: 100 },
  { id: 'viva', name: 'Viva', maxMarks: 100 },
] as const;

export type ExamId = (typeof EXAMS)[number]['id'];

export type StudentStatus = 'NOT_SUBMITTED' | 'SUBMITTED' | 'VERIFIED';

export type MarksGrid = Record<SubjectId, Record<ExamId, number>>;

export function normalizeFullName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export function buildUniqueKey(name: string, classId: ClassId, rollNumber: number): string {
  const normalizedName = name.toLowerCase().replace(/\s+/g, '');
  return `${normalizedName}${classId}${rollNumber}`;
}
