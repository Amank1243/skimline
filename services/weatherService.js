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

module.exports = { getCurrentWeather };
