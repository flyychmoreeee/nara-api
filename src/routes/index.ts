import { Router } from 'express';
import { nowWib } from '../lib/date';
import { successResponse } from '../lib/response';
import announcementsRoutes from './announcements.routes';
import coursePicsRoutes from './coursePics.routes';
import coursesRoutes from './courses.routes';
import holidaysRoutes from './holidays.routes';
import kasRoutes from './kas.routes';
import lecturersRoutes from './lecturers.routes';
import remindersRoutes from './reminders.routes';
import schedulesRoutes from './schedules.routes';
import semestersRoutes from './semesters.routes';
import studentsRoutes from './students.routes';
import tasksRoutes from './tasks.routes';
import webhookRoutes from './webhook.routes';

const router = Router();

router.get('/ping', (_req, res) => {
  successResponse(res, {
    app: 'NARA Academic Assistant API',
    status: 'online',
    server_time: nowWib().format('YYYY-MM-DD HH:mm:ss'),
  });
});

router.use('/semesters', semestersRoutes);
router.use('/lecturers', lecturersRoutes);
router.use('/course-pics', coursePicsRoutes);
router.use('/courses', coursesRoutes);
router.use('/schedules', schedulesRoutes);
router.use('/students', studentsRoutes);
router.use('/tasks', tasksRoutes);
router.use('/announcements', announcementsRoutes);
router.use('/holidays', holidaysRoutes);
router.use('/kas', kasRoutes);
router.use('/reminders', remindersRoutes);
router.use('/webhook', webhookRoutes);

export default router;
