const axios = require('axios');

// NOAA Tides and Currents API docs: https://api.tidesandcurrents.noaa.gov/api/prod/

// Get today's tide predictions for a NOAA station.
// interval 'hilo' = only high and low tides, 'h' = hourly predictions
const getTidePredictions = async (station, interval = 'hilo') => {
    const response = await axios.get(
        'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter',
        {
            params: {
                date: 'today',
                station: station,
                product: 'predictions',
                datum: 'MLLW',
                time_zone: 'lst_ldt', // Local time at the station (handles daylight saving)
                units: 'metric',
                interval: interval,
                format: 'json',
                application: 'Skimline'
            },
            timeout: 10000
        }
    );

    // NOAA can return an error inside a successful JSON response
    if (response.data.error) {
        const error = new Error(response.data.error.message);
        error.isNoaaError = true;
        throw error;
    }

    return response.data.predictions;
};

// Get today's hourly tide heights (meters) for a NOAA station.
// Returns an object keyed by local hour, e.g. { '2026-12-12 07:00': 0.84 }
const getHourlyTides = async (station) => {
    const predictions = await getTidePredictions(station, 'h');
    const hours = {};

    for (const prediction of predictions) {
        hours[prediction.t] = Number(prediction.v);
    }

    return hours;
};

module.exports = { getTidePredictions, getHourlyTides };
