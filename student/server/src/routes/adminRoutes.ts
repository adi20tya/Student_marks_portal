import { Router } from 'express';
import {
  adminLogin,
  createStudent,
  deleteStudentById,
  getAdminClasses,
  getClassStudents,
  getStudentById,
  resetStudentById,
  updateStudentById,
  verifyStudentById,
} from '../controllers/adminController.js';
import { requireAdmin } from '../middleware/auth.js';
import { loginRateLimiter } from '../middleware/rateLimit.js';

const router = Router();

router.post('/login', loginRateLimiter, adminLogin);
router.get('/classes', requireAdmin, getAdminClasses);
router.get('/classes/:classId/students', requireAdmin, getClassStudents);
router.post('/students', requireAdmin, createStudent);
router.get('/students/:id', requireAdmin, getStudentById);
router.patch('/students/:id', requireAdmin, updateStudentById);
router.post('/students/:id/verify', requireAdmin, verifyStudentById);
router.post('/students/:id/reset', requireAdmin, resetStudentById);
router.delete('/students/:id', requireAdmin, deleteStudentById);

export default router;
