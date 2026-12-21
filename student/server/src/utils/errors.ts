import { Response } from 'express';

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function sendError(res: Response, statusCode: number, code: string, message: string): void {
  res.status(statusCode).json({
    error: {
      code,
      message,
    },
  });
}
