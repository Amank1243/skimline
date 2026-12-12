const express = require('express');
const { requireUser } = require('../middleware/auth');
const { syncUser, getMe } = require('../controllers/userController');

const router = express.Router();

// Mounted at /api/users
// Every user route requires the person to be logged in
router.post('/sync', requireUser, syncUser);
router.get('/me', requireUser, getMe);

module.exports = router;
