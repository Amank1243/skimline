const express = require('express');
const { getTides } = require('../controllers/tideController');

const router = express.Router();

// Mounted at /api/tides
router.get('/', getTides);

module.exports = router;
