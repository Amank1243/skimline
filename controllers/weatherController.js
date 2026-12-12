const { getCurrentWeather } = require('../services/weatherService');

// GET /api/weather?city=...
// Get the current weather of a city you query
const getWeather = async (req, res) => {
    const city = req.query.city;

    if (!city) {
        return res.status(400).json({ error: 'City is required' });
    }

    try {
        const weather = await getCurrentWeather(city);

        res.json(weather);

    } catch (error) {
        console.error(`Error fetching weather from ${city}:`, error.message);

        res.status(500).json({ error: `Failed to fetch weather from ${city}` });
    }
};

module.exports = { getWeather };
