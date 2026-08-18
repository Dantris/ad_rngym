import { Router } from 'express';
import auth from './auth.js';
import users from './users.js';
import activities from './activities.js';
import notifications from './notifications.js';
import matches from './matches.js'
import reviews from './reviews.js'
import safety from './safety.js'
import admin from './admin.js'
import telemetry from './telemetry.js'
import locations from './locations.js'

const router = Router();

router.use('/auth', auth);
router.use('/users', users);
router.use('/activities', activities);
router.use('/notifications', notifications);
router.use('/matches', matches);
router.use('/reviews', reviews);
router.use('/safety', safety);
router.use('/admin', admin);
router.use('/telemetry', telemetry);
router.use('/locations', locations);

export default router;
