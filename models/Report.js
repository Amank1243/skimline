const mongoose = require('mongoose');

// A session report: a user's own rating of how a beach actually was
const reportSchema = new mongoose.Schema({
    beach: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Beach',
        required: true,
        index: true
    },

    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },

    // How good the session was, 1 (unskimmable) to 10 (perfect)
    rating: {
        type: Number,
        required: true,
        min: 1,
        max: 10
    },

    comment: {
        type: String,
        trim: true,
        maxlength: 500,
        default: ''
    }
}, { timestamps: true });

module.exports = mongoose.model('Report', reportSchema);
