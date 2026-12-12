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

module.exports = { getTidePredictions };
