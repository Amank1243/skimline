const axios = require('axios'); // docs: https://axios.rest/pages/getting-started/first-steps

// Example request from the weatherAPI documentation
// JSON: https://api.weatherapi.com/v1/current.json?key=<YOUR_API_KEY>&q=London

// Get the current weather for a location (city name, "lat,lon", zip code, etc.)
const getCurrentWeather = async (location) => {
    if (!process.env.WEATHER_API_KEY) {
        throw new Error('WEATHER_API_KEY is not set. Please add it to your .env file.');
    }

    // https so the API key is not sent unencrypted
    const response = await axios.get('https://api.weatherapi.com/v1/current.json', {
        params: {
            key: process.env.WEATHER_API_KEY,
            q: location
        },
        timeout: 10000
    });

    return response.data;
};

// Get today's hourly forecast (wind, clouds, rain) for a lat/lon.
// Returns an object keyed by local hour, e.g. { '2026-12-12 07:00': { windMph, ... } }
const getHourlyForecast = async (lat, lon) => {
    if (!process.env.WEATHER_API_KEY) {
        throw new Error('WEATHER_API_KEY is not set. Please add it to your .env file.');
    }

    const response = await axios.get('https://api.weatherapi.com/v1/forecast.json', {
        params: {
            key: process.env.WEATHER_API_KEY,
            q: `${lat},${lon}`,
            days: 1
        },
        timeout: 10000
    });

    const hours = {};

    for (const hour of response.data.forecast.forecastday[0].hour) {
        // WeatherAPI times are local, e.g. '2026-12-12 07:00'
        hours[hour.time] = {
            windMph: hour.wind_mph,
            cloudPercent: hour.cloud,
            chanceOfRain: hour.chance_of_rain,
            isDaylight: hour.is_day === 1,
            condition: hour.condition.text
        };
    }

    return hours;
};

module.exports = { getCurrentWeather, getHourlyForecast };
