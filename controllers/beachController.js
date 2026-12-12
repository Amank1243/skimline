const mongoose = require('mongoose');
const Beach = require('../models/Beach');
const Report = require('../models/Report');

// Fields that can be set when creating or updating a beach
const allowedFields = [
    'name',
    'city',
    'state',
    'lat',
    'lon',
    'noaaStation',
    'idealTide',
    'description'
];

// Copy only the allowed fields from the request body
const pickAllowedFields = (body) => {
    const fields = {};

    for (const field of allowedFields) {
        if (Object.hasOwn(body, field)) {
            fields[field] = body[field];
        }
    }

    return fields;
};

// Make sure idealTide is { min, max } with min <= max.
// Returns an error message, or null if it is fine.
const checkIdealTide = (idealTide) => {
    if (idealTide === undefined || idealTide === null) {
        return null;
    }

    const { min, max } = idealTide;

    if (typeof min !== 'number' || typeof max !== 'number') {
        return 'idealTide must have numeric min and max values (meters, MLLW)';
    }

    if (min > max) {
        return 'idealTide.min must be less than or equal to idealTide.max';
    }

    return null;
};

// GET /api/beaches
// Retrieve all beaches from MongoDB
const getBeaches = async (req, res) => {
    try {
        const beaches = await Beach.find();

        res.json(beaches);

    } catch (error) {
        console.error('Error retrieving beaches:', error.message);

        res.status(500).json({
            error: 'Failed to retrieve beaches'
        });
    }
};

// POST /api/beaches (admin only)
// Create a new beach in MongoDB
const createBeach = async (req, res) => {
    try {
        const fields = pickAllowedFields(req.body || {});

        const tideError = checkIdealTide(fields.idealTide);
        if (tideError) {
            return res.status(400).json({ error: tideError });
        }

        const newBeach = new Beach(fields);

        const savedBeach = await newBeach.save();

        res.status(201).json({
            message: 'Beach created successfully',
            beach: savedBeach
        });

    } catch (error) {
        console.error('Error creating beach:', error.message);

        if (error.name === 'ValidationError') {
            return res.status(400).json({
                error: error.message
            });
        }

        res.status(500).json({
            error: 'Failed to create beach'
        });
    }
};

// PUT /api/beaches/:id (admin only)
// Update a beach using its MongoDB ID
const updateBeach = async (req, res) => {
    try {
        const { id } = req.params;

        // Check if the MongoDB ID is valid
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                error: 'Invalid beach ID'
            });
        }

        const updates = pickAllowedFields(req.body || {});

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                error: 'No valid fields provided for update'
            });
        }

        const tideError = checkIdealTide(updates.idealTide);
        if (tideError) {
            return res.status(400).json({ error: tideError });
        }

        // Update the beach document in MongoDB
        const updatedBeach = await Beach.findByIdAndUpdate(
            id,
            { $set: updates },
            {
                returnDocument: 'after', // Return the beach after the update
                runValidators: true
            }
        );

        if (!updatedBeach) {
            return res.status(404).json({
                error: 'Beach not found'
            });
        }

        res.status(200).json({
            message: 'Beach updated successfully',
            beach: updatedBeach
        });

    } catch (error) {
        console.error('Error updating beach:', error.message);

        if (error.name === 'ValidationError' ||
            error.name === 'CastError') {
            return res.status(400).json({
                error: error.message
            });
        }

        res.status(500).json({
            error: 'Failed to update beach'
        });
    }
};

// DELETE /api/beaches/:id (admin only)
// Delete a beach from MongoDB using its ID
const deleteBeach = async (req, res) => {
    try {
        const { id } = req.params;

        // Check if the MongoDB ID is valid
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                error: 'Invalid beach ID'
            });
        }

        const deletedBeach = await Beach.findByIdAndDelete(id);

        if (!deletedBeach) {
            return res.status(404).json({
                error: 'Beach not found'
            });
        }

        // Remove the beach's session reports too, so none point to a deleted beach
        await Report.deleteMany({ beach: id });

        res.status(200).json({
            message: 'Beach deleted successfully',
            beach: deletedBeach
        });

    } catch (error) {
        console.error('Error deleting beach:', error.message);

        res.status(500).json({
            error: 'Failed to delete beach'
        });
    }
};

module.exports = { getBeaches, createBeach, updateBeach, deleteBeach };
