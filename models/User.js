
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    clerkId: {
        type: String,
        required: true,
        unique: true
    },

    email: {
        type: String,
        required: true,
        trim: true,
        lowercase: true
    },

    // Shown publicly on session reports instead of the email
    displayName: {
        type: String,
        trim: true,
        default: 'Skimmer'
    },

    role: {
        type: String,
        enum: ['user', 'admin'],
        default: 'user'
    }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
