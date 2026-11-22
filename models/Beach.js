const mongoose = require('mongoose');

// Beach Schema
// Will add more related information later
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

    // No idea how I am going to get the beach slope yet. Need to look into it because I couldn't find an api
    // or dataset to provide updated information
    slope: {
        type: Number,
        default: null
    },

    // NOAA tide station associated with the beach
    noaaStation: {
        type: String,
        default: null,
        match: /^\d{7}$/
    },

     // General description of the beach
    description: {
        type: String,
        default: ''
    }
    }, { timestamps: true});

// Beach Model
const Beach = mongoose.model('Beach', beachSchema);

module.exports = Beach;