const express = require('express');
const { requireUser, loadUser } = require('../middleware/auth');
const { updateReport, deleteReport } = require('../controllers/reportController');

const router = express.Router();

// Mounted at /api/reports
// Ownership (author vs. admin) is checked inside the controller
router.put('/:id', requireUser, loadUser, updateReport);
router.delete('/:id', requireUser, loadUser, deleteReport);

module.exports = router;
