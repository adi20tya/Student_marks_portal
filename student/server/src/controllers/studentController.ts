import { Request, Response } from 'express';
import { buildUniqueKey } from '../config/constants.js';
import { Student } from '../models/Student.js';
import { signStudentToken } from '../middleware/auth.js';
import { sendError } from '../utils/errors.js';
import { saveDraftMarksSchema, studentLoginSchema, submitMarksSchema } from '../validators/schemas.js';

export async function studentLogin(req: Request, res: Response): Promise<void> {
  const parsed = studentLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    sendError(res, 400, 'VALIDATION_ERROR', firstIssue?.message || 'Invalid login details');
    return;
  }

  const { fullName, class: classId, rollNumber } = parsed.data;
  const uniqueKey = buildUniqueKey(fullName, classId, rollNumber);

  try {
    const student = await Student.findOne({ uniqueKey });

    if (!student) {
      const existingRoll = await Student.findOne({ class: classId, rollNumber });
      if (existingRoll) {
        sendError(
          res,
          409,
          'ROLL_NUMBER_TAKEN',
          'This roll number is already registered with a different name. Check your name or contact admin.'
        );
        return;
      }

      sendError(
        res,
        404,
        'STUDENT_NOT_FOUND',
        'No student record found for these details. Please check your name, class, and roll number or contact admin.'
      );
      return;
    }

    const token = signStudentToken(student._id.toString());
    res.json({
      token,
      student: {
        _id: student._id,
        fullName: student.fullName,
        class: student.class,
        rollNumber: student.rollNumber,
        status: student.status,
      },
    });
  } catch (err: unknown) {
    console.error('studentLogin error:', err);
    sendError(res, 500, 'INTERNAL_ERROR', 'Failed to log in. Please try again.');
  }
}

export async function getStudentMe(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'student') {
    sendError(res, 403, 'FORBIDDEN', 'Student access required');
    return;
  }

  try {
    const student = await Student.findById(req.user.studentId).select('-uniqueKey -__v');
    if (!student) {
      sendError(res, 404, 'NOT_FOUND', 'Student record not found');
      return;
    }

    res.json({ student });
  } catch (err) {
    console.error('getStudentMe error:', err);
    sendError(res, 500, 'INTERNAL_ERROR', 'Failed to fetch student profile');
  }
}

export async function saveStudentDraftMarks(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'student') {
    sendError(res, 403, 'FORBIDDEN', 'Student access required');
    return;
  }

  const parsed = saveDraftMarksSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    sendError(res, 400, 'VALIDATION_ERROR', firstIssue?.message || 'Invalid marks data');
    return;
  }

  try {
    const updated = await Student.findOneAndUpdate(
      { _id: req.user.studentId, status: 'NOT_SUBMITTED' },
      {
        $set: {
          marks: parsed.data.marks,
        },
      },
      { new: true }
    ).select('-uniqueKey -__v');

    if (!updated) {
      const exists = await Student.exists({ _id: req.user.studentId });
      if (!exists) {
        sendError(res, 404, 'NOT_FOUND', 'Student record not found');
        return;
      }
      sendError(
        res,
        409,
        'ALREADY_SUBMITTED',
        'Marks have already been submitted and cannot be edited.'
      );
      return;
    }

    res.json({ student: updated });
  } catch (err) {
    console.error('saveStudentDraftMarks error:', err);
    sendError(res, 500, 'INTERNAL_ERROR', 'Failed to save marks. Please try again.');
  }
}

export async function submitStudentMarks(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'student') {
    sendError(res, 403, 'FORBIDDEN', 'Student access required');
    return;
  }

  const parsed = submitMarksSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    sendError(res, 400, 'VALIDATION_ERROR', firstIssue?.message || 'Invalid marks data');
    return;
  }

  try {
    const updated = await Student.findOneAndUpdate(
      { _id: req.user.studentId, status: 'NOT_SUBMITTED' },
      {
        $set: {
          marks: parsed.data.marks,
          status: 'SUBMITTED',
          submittedAt: new Date(),
        },
      },
      { new: true }
    ).select('-uniqueKey -__v');

    if (!updated) {
      const exists = await Student.exists({ _id: req.user.studentId });
      if (!exists) {
        sendError(res, 404, 'NOT_FOUND', 'Student record not found');
        return;
      }
      sendError(
        res,
        409,
        'ALREADY_SUBMITTED',
        'Marks have already been submitted and cannot be edited.'
      );
      return;
    }

    res.json({ student: updated });
  } catch (err) {
    console.error('submitStudentMarks error:', err);
    sendError(res, 500, 'INTERNAL_ERROR', 'Failed to submit marks. Please try again.');
  }
}
