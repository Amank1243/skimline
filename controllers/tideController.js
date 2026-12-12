const { getTidePredictions } = require('../services/tideService');

// GET /api/tides?station=...&interval=hilo|h
// Retrieves high and low (or hourly) tide predictions for a NOAA station.
const getTides = async (req, res) => {
    const station = req.query.station;
    const interval = req.query.interval || 'hilo';

    // Make sure a station ID was provided
    if (!station) {
        return res.status(400).json({
            error: 'Station ID is required'
        });
    }

    if (!['hilo', 'h'].includes(interval)) {
        return res.status(400).json({
            error: 'Invalid interval. Use hilo or h.'
        });
    }

    try {
        const predictions = await getTidePredictions(station, interval);

        res.json({
            station: station,
            predictions: predictions
        });

    } catch (error) {
        console.error('NOAA API error:', error.message);

        // Bad station ID or similar problem reported by NOAA
        if (error.isNoaaError) {
            return res.status(400).json({
                error: error.message
            });
        }

        res.status(502).json({
            error: 'Failed to retrieve tide predictions'
        });
    }
};

module.exports = { getTides };
