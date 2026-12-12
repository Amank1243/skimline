const mongoose = require('mongoose');

// Beach Schema
const beachSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },

    city: {
        type: String,
        required: true
    },

    state: {
        type: String,
        default: 'California'
    },

    // Coordinates are used to look up wave and weather forecasts
    lat: {
        type: Number,
        required: true,
        min: -90,
        max: 90
    },

    lon: {
        type: Number,
        required: true,
        min: -180,
        max: 180
    },

    // NOAA tide station associated with the beach
    noaaStation: {
        type: String,
        default: null,
        match: /^\d{7}$/
    },

    // The tide range (in meters, NOAA MLLW datum) where this beach is best for skimming.
    // Every beach is different, so admins set this using local knowledge.
    idealTide: {
        min: {
            type: Number,
            default: null
        },
        // min <= max is checked in controllers/beachController.js
        max: {
            type: Number,
            default: null
        }
    },

    // General description of the beach
    description: {
        type: String,
        default: ''
    }
}, { timestamps: true });

// Beach Model
const Beach = mongoose.model('Beach', beachSchema);

module.exports = Beach;
