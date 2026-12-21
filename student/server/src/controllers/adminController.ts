import bcrypt from 'bcrypt';
import { Request, Response } from 'express';
import mongoose from 'mongoose';
import {
  ADMIN_CLASS_ORDER,
  buildUniqueKey,
  ClassId,
  ROLL_RANGES,
  VALID_CLASSES,
} from '../config/constants.js';
import { env } from '../config/env.js';
import { signAdminToken } from '../middleware/auth.js';
import { Student } from '../models/Student.js';
import { sendError } from '../utils/errors.js';
import {
  adminLoginSchema,
  adminUpdateStudentSchema,
  createStudentSchema,
} from '../validators/schemas.js';

export async function adminLogin(req: Request, res: Response): Promise<void> {
  const parsed = adminLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    sendError(res, 400, 'VALIDATION_ERROR', firstIssue?.message || 'Username and password are required');
    return;
  }

  const { username, password } = parsed.data;

  try {
    const usernameMatches = username === env.ADMIN_USERNAME;
    const passwordMatches = usernameMatches
      ? await bcrypt.compare(password, env.ADMIN_PASSWORD_HASH)
      : false;

    if (!usernameMatches || !passwordMatches) {
      sendError(res, 401, 'INVALID_CREDENTIALS', 'Invalid username or password');
      return;
    }

    const token = signAdminToken();
    res.json({ token });
  } catch (err) {
    console.error('adminLogin error:', err);
    sendError(res, 500, 'INTERNAL_ERROR', 'Failed to log in');
  }
}

export async function getAdminClasses(_req: Request, res: Response): Promise<void> {
  try {
    const stats = await Student.aggregate<{
      _id: ClassId;
      total: number;
      submitted: number;
      verified: number;
    }>([
      {
        $group: {
          _id: '$class',
          total: { $sum: 1 },
          submitted: {
            $sum: {
              $cond: [{ $in: ['$status', ['SUBMITTED', 'VERIFIED']] }, 1, 0],
            },
          },
          verified: {
            $sum: {
              $cond: [{ $eq: ['$status', 'VERIFIED'] }, 1, 0],
            },
          },
        },
      },
    ]);

    const statsMap = new Map(stats.map((s) => [s._id, s]));

    const classes = ADMIN_CLASS_ORDER.map((classId) => {
      const entry = statsMap.get(classId);
      return {
        classId,
        totalStudents: entry?.total ?? 0,
        submittedCount: entry?.submitted ?? 0,
        verifiedCount: entry?.verified ?? 0,
      };
    });

    res.json({ classes });
  } catch (err) {
    console.error('getAdminClasses error:', err);
    sendError(res, 500, 'INTERNAL_ERROR', 'Failed to load classes');
  }
}

export async function createStudent(req: Request, res: Response): Promise<void> {
  const parsed = createStudentSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    sendError(res, 400, 'VALIDATION_ERROR', firstIssue?.message || 'Invalid student details');
    return;
  }

  const { fullName, class: classId, rollNumber } = parsed.data;
  const uniqueKey = buildUniqueKey(fullName, classId, rollNumber);

  try {
    const conflicting = await Student.findOne({
      $or: [{ uniqueKey }, { class: classId, rollNumber }],
    });

    if (conflicting) {
      sendError(
        res,
        409,
        'DUPLICATE_STUDENT',
        `Roll number ${rollNumber} in class ${classId} is already assigned to ${conflicting.fullName}.`
      );
      return;
    }

    const student = await Student.create({
      fullName,
      class: classId,
      rollNumber,
      uniqueKey,
      marks: {},
      status: 'NOT_SUBMITTED',
      submittedAt: null,
      verifiedAt: null,
    });

    const { uniqueKey: _uk, __v: _v, ...safeStudent } = student.toObject();
    res.status(201).json({ student: safeStudent });
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: number }).code === 11000) {
      sendError(res, 409, 'DUPLICATE_STUDENT', 'Another student already has that class and roll number.');
      return;
    }
    console.error('createStudent error:', err);
    sendError(res, 500, 'INTERNAL_ERROR', 'Failed to add student');
  }
}

export async function getClassStudents(req: Request, res: Response): Promise<void> {
  const { classId } = req.params;
  if (!VALID_CLASSES.includes(classId as ClassId)) {
    sendError(res, 400, 'INVALID_CLASS', 'Class must be one of 6, 7, 8A, 8B');
    return;
  }

  try {
    const students = await Student.find({ class: classId })
      .sort({ rollNumber: 1 })
      .select('_id fullName class rollNumber status submittedAt verifiedAt');

    res.json({ students });
  } catch (err) {
    console.error('getClassStudents error:', err);
    sendError(res, 500, 'INTERNAL_ERROR', 'Failed to load students');
  }
}

export async function getStudentById(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  if (!mongoose.Types.ObjectId.isValid(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid student ID');
    return;
  }

  try {
    const student = await Student.findById(id).select('-uniqueKey -__v');
    if (!student) {
      sendError(res, 404, 'NOT_FOUND', 'Student not found');
      return;
    }

    res.json({ student });
  } catch (err) {
    console.error('getStudentById error:', err);
    sendError(res, 500, 'INTERNAL_ERROR', 'Failed to load student details');
  }
}

export async function updateStudentById(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  if (!mongoose.Types.ObjectId.isValid(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid student ID');
    return;
  }

  const parsed = adminUpdateStudentSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    sendError(res, 400, 'VALIDATION_ERROR', firstIssue?.message || 'Invalid update payload');
    return;
  }

  try {
    const student = await Student.findById(id);
    if (!student) {
      sendError(res, 404, 'NOT_FOUND', 'Student not found');
      return;
    }

    const nextFullName = parsed.data.fullName ?? student.fullName;
    const nextClass = parsed.data.class ?? student.class;
    const nextRollNumber = parsed.data.rollNumber ?? student.rollNumber;

    const range = ROLL_RANGES[nextClass];
    if (nextRollNumber < range.min || nextRollNumber > range.max) {
      sendError(
        res,
        400,
        'VALIDATION_ERROR',
        `Roll number for class ${nextClass} must be between ${range.min} and ${range.max}`
      );
      return;
    }

    const nextUniqueKey = buildUniqueKey(nextFullName, nextClass, nextRollNumber);

    const conflicting = await Student.findOne({
      _id: { $ne: student._id },
      $or: [
        { uniqueKey: nextUniqueKey },
        { class: nextClass, rollNumber: nextRollNumber },
      ],
    });

    if (conflicting) {
      sendError(
        res,
        409,
        'DUPLICATE_STUDENT',
        `Roll number ${nextRollNumber} in class ${nextClass} is already assigned to ${conflicting.fullName}.`
      );
      return;
    }

    student.fullName = nextFullName;
    student.class = nextClass;
    student.rollNumber = nextRollNumber;
    student.uniqueKey = nextUniqueKey;

    if (parsed.data.marks) {
      student.marks = parsed.data.marks as typeof student.marks;
      if (!student.submittedAt) {
        student.submittedAt = new Date();
      }
    }

    student.status = 'VERIFIED';
    student.verifiedAt = new Date();

    await student.save();

    const { uniqueKey: _uk, __v: _v, ...safeStudent } = student.toObject();

    res.json({ student: safeStudent });
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: number }).code === 11000) {
      sendError(res, 409, 'DUPLICATE_STUDENT', 'Another student already has that class and roll number.');
      return;
    }
    console.error('updateStudentById error:', err);
    sendError(res, 500, 'INTERNAL_ERROR', 'Failed to update student');
  }
}

export async function verifyStudentById(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  if (!mongoose.Types.ObjectId.isValid(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid student ID');
    return;
  }

  try {
    const student = await Student.findByIdAndUpdate(
      id,
      {
        $set: {
          status: 'VERIFIED',
          verifiedAt: new Date(),
        },
      },
      { new: true }
    ).select('-uniqueKey -__v');

    if (!student) {
      sendError(res, 404, 'NOT_FOUND', 'Student not found');
      return;
    }

    res.json({ student });
  } catch (err) {
    console.error('verifyStudentById error:', err);
    sendError(res, 500, 'INTERNAL_ERROR', 'Failed to verify student');
  }
}

export async function resetStudentById(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  if (!mongoose.Types.ObjectId.isValid(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid student ID');
    return;
  }

  try {
    const student = await Student.findByIdAndUpdate(
      id,
      {
        $set: {
          status: 'NOT_SUBMITTED',
          marks: {},
          submittedAt: null,
          verifiedAt: null,
        },
      },
      { new: true }
    ).select('-uniqueKey -__v');

    if (!student) {
      sendError(res, 404, 'NOT_FOUND', 'Student not found');
      return;
    }

    res.json({ student });
  } catch (err) {
    console.error('resetStudentById error:', err);
    sendError(res, 500, 'INTERNAL_ERROR', 'Failed to reset student submission');
  }
}

export async function deleteStudentById(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  if (!mongoose.Types.ObjectId.isValid(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid student ID');
    return;
  }

  try {
    const deleted = await Student.findByIdAndDelete(id);
    if (!deleted) {
      sendError(res, 404, 'NOT_FOUND', 'Student not found');
      return;
    }

    res.json({ deleted: true, id });
  } catch (err) {
    console.error('deleteStudentById error:', err);
    sendError(res, 500, 'INTERNAL_ERROR', 'Failed to delete student');
  }
}
