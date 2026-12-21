import { ClassId, MarksGrid, StudentStatus } from '../config/constants';

export interface StudentRecord {
  _id: string;
  fullName: string;
  class: ClassId;
  rollNumber: number;
  marks: Partial<MarksGrid> | Record<string, never>;
  status: StudentStatus;
  submittedAt: string | null;
  verifiedAt: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ClassSummary {
  classId: ClassId;
  totalStudents: number;
  submittedCount: number;
  verifiedCount: number;
}

export interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}
