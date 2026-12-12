const express = require('express');
const { getWeather } = require('../controllers/weatherController');

const router = express.Router();

// Mounted at /api/weather
router.get('/', getWeather);

module.exports = router;
