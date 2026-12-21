import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { sendError } from '../utils/errors.js';

export interface StudentJwtPayload {
  role: 'student';
  studentId: string;
}

export interface AdminJwtPayload {
  role: 'admin';
}

export type AuthJwtPayload = StudentJwtPayload | AdminJwtPayload;

declare global {
  namespace Express {
    interface Request {
      user?: AuthJwtPayload;
    }
  }
}

export function signStudentToken(studentId: string): string {
  return jwt.sign({ role: 'student', studentId } satisfies StudentJwtPayload, env.JWT_SECRET, {
    expiresIn: '8h',
  });
}

export function signAdminToken(): string {
  return jwt.sign({ role: 'admin' } satisfies AdminJwtPayload, env.JWT_SECRET, {
    expiresIn: '8h',
  });
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.slice(7).trim() || null;
}

export function requireStudent(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    sendError(res, 401, 'UNAUTHORIZED', 'Authentication token is required');
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthJwtPayload;
    if (decoded.role !== 'student' || !decoded.studentId) {
      sendError(res, 403, 'FORBIDDEN', 'Student access required');
      return;
    }
    req.user = decoded;
    next();
  } catch {
    sendError(res, 401, 'INVALID_TOKEN', 'Session expired or invalid. Please log in again.');
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    sendError(res, 401, 'UNAUTHORIZED', 'Authentication token is required');
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthJwtPayload;
    if (decoded.role !== 'admin') {
      sendError(res, 403, 'FORBIDDEN', 'Admin access required');
      return;
    }
    req.user = decoded;
    next();
  } catch {
    sendError(res, 401, 'INVALID_TOKEN', 'Session expired or invalid. Please log in again.');
  }
}
