const express = require('express');
const { requireUser, requireAdmin } = require('../middleware/auth');
const {
    getBeaches,
    createBeach,
    updateBeach,
    deleteBeach
} = require('../controllers/beachController');
const { getConditions } = require('../controllers/conditionsController');

const router = express.Router();

// Mounted at /api/beaches

// Anyone can view beaches
router.get('/', getBeaches);
router.get('/:id/conditions', getConditions);

// Only admins can create, update, or delete beaches
router.post('/', requireUser, requireAdmin, createBeach);
router.put('/:id', requireUser, requireAdmin, updateBeach);
router.delete('/:id', requireUser, requireAdmin, deleteBeach);

module.exports = router;
