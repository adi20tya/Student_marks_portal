import { Router } from 'express';
import {
  getStudentMe,
  saveStudentDraftMarks,
  studentLogin,
  submitStudentMarks,
} from '../controllers/studentController.js';
import { requireStudent } from '../middleware/auth.js';
import { loginRateLimiter } from '../middleware/rateLimit.js';

const router = Router();

router.post('/login', loginRateLimiter, studentLogin);
router.get('/me', requireStudent, getStudentMe);
router.patch('/marks', requireStudent, saveStudentDraftMarks);
router.post('/marks', requireStudent, submitStudentMarks);

export default router;
