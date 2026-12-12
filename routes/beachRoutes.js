const express = require('express');
const { requireUser, loadUser, requireAdmin } = require('../middleware/auth');
const {
    getBeaches,
    createBeach,
    updateBeach,
    deleteBeach
} = require('../controllers/beachController');
const { getConditions } = require('../controllers/conditionsController');
const { getBeachReports, createReport } = require('../controllers/reportController');

const router = express.Router();

// Mounted at /api/beaches

// Anyone can view beaches, their conditions, and their reports
router.get('/', getBeaches);
router.get('/:id/conditions', getConditions);
router.get('/:id/reports', getBeachReports);

// Logged-in users can post session reports
router.post('/:id/reports', requireUser, loadUser, createReport);

// Only admins can create, update, or delete beaches
router.post('/', requireUser, loadUser, requireAdmin, createBeach);
router.put('/:id', requireUser, loadUser, requireAdmin, updateBeach);
router.delete('/:id', requireUser, loadUser, requireAdmin, deleteBeach);

module.exports = router;
