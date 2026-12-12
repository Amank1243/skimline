const mongoose = require('mongoose');
const Beach = require('../models/Beach');
const { getHourlyTides } = require('../services/tideService');
const { getHourlyWaves } = require('../services/marineService');
const { getHourlyForecast } = require('../services/weatherService');
const { scoreHours, findBestWindow, WEIGHTS } = require('../services/skimScoreService');

// GET /api/beaches/:id/conditions
// Today's hour-by-hour skim score for a beach, plus the best window to go.
const getConditions = async (req, res) => {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({ error: 'Invalid beach ID' });
    }

    try {
        const beach = await Beach.findById(id);

        if (!beach) {
            return res.status(404).json({ error: 'Beach not found' });
        }

        // The score needs coordinates, a tide station, and the beach's ideal tide range
        const missing = [];
        if (beach.lat == null || beach.lon == null) missing.push('lat/lon');
        if (!beach.noaaStation) missing.push('noaaStation');
        if (beach.idealTide?.min == null || beach.idealTide?.max == null) missing.push('idealTide');

        if (missing.length > 0) {
            return res.status(400).json({
                error: `Beach is missing ${missing.join(', ')}. An admin needs to add it before conditions can be calculated.`
            });
        }

        // Call all three APIs at the same time
        const [tides, waves, weather] = await Promise.all([
            getHourlyTides(beach.noaaStation),
            getHourlyWaves(beach.lat, beach.lon),
            getHourlyForecast(beach.lat, beach.lon)
        ]);

        const hours = scoreHours(tides, waves, weather, beach.idealTide);

        res.json({
            beach: {
                id: beach._id,
                name: beach.name,
                city: beach.city,
                idealTide: beach.idealTide
            },
            weights: WEIGHTS,
            bestWindow: findBestWindow(hours),
            hours
        });

    } catch (error) {
        console.error('Error calculating conditions:', error.message);

        res.status(502).json({
            error: 'Failed to retrieve conditions for this beach'
        });
    }
};

module.exports = { getConditions };
