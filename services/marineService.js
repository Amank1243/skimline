const axios = require('axios');

// Open-Meteo Marine API docs: https://open-meteo.com/en/docs/marine-weather-api
// Free, no API key required.

const METERS_TO_FEET = 3.28084;

// Get today's hourly wave height (feet) and wave period (seconds) for a location.
// Returns an object keyed by local hour, e.g. { '2026-12-12 07:00': { waveHeightFt, wavePeriodS } }
const getHourlyWaves = async (lat, lon) => {
    const response = await axios.get('https://marine-api.open-meteo.com/v1/marine', {
        params: {
            latitude: lat,
            longitude: lon,
            hourly: 'wave_height,wave_period',
            timezone: 'auto', // Times come back in the beach's local time
            forecast_days: 1
        },
        timeout: 10000
    });

    const { time, wave_height, wave_period } = response.data.hourly;
    const hours = {};

    for (let i = 0; i < time.length; i++) {
        // Skip hours with missing data
        if (wave_height[i] == null || wave_period[i] == null) {
            continue;
        }

        // Open-Meteo uses '2026-12-12T07:00', the other APIs use '2026-12-12 07:00'
        const key = time[i].replace('T', ' ');

        hours[key] = {
            waveHeightFt: wave_height[i] * METERS_TO_FEET,
            wavePeriodS: wave_period[i]
        };
    }

    return hours;
};

module.exports = { getHourlyWaves };
