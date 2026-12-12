const mongoose = require('mongoose');
const Beach = require('../models/Beach');
const Report = require('../models/Report');
const { emitToBeach } = require('../config/socket');

// Only show the author's public name, never their email
const AUTHOR_FIELDS = 'displayName';

// Send a 400 for Mongoose validation problems, otherwise a 500
const handleError = (res, error, action) => {
    console.error(`Error trying to ${action}:`, error.message);

    if (error.name === 'ValidationError' || error.name === 'CastError') {
        return res.status(400).json({ error: error.message });
    }

    res.status(500).json({ error: `Failed to ${action}` });
};

// GET /api/beaches/:id/reports
// The 50 newest session reports for a beach (public)
const getBeachReports = async (req, res) => {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({ error: 'Invalid beach ID' });
    }

    try {
        const reports = await Report.find({ beach: id })
            .sort({ createdAt: -1 })
            .limit(50)
            .populate('user', AUTHOR_FIELDS);

        res.json(reports);

    } catch (error) {
        handleError(res, error, 'retrieve reports');
    }
};

// POST /api/beaches/:id/reports (logged-in users)
// Post a session report for a beach
const createReport = async (req, res) => {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({ error: 'Invalid beach ID' });
    }

    try {
        const beachExists = await Beach.exists({ _id: id });

        if (!beachExists) {
            return res.status(404).json({ error: 'Beach not found' });
        }

        const { rating, comment } = req.body || {};

        const report = await Report.create({
            beach: id,
            user: req.user._id, // Always the logged-in user, never taken from the body
            rating,
            comment
        });

        await report.populate('user', AUTHOR_FIELDS);

        // Show the new report live to everyone viewing this beach
        emitToBeach(id, 'report:created', report);

        res.status(201).json({
            message: 'Report created successfully',
            report
        });

    } catch (error) {
        handleError(res, error, 'create report');
    }
};

// Find a report by ID, sending a 400/404 response if it can't be found.
// Returns the report, or null if a response was already sent.
const findReport = async (req, res) => {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
        res.status(400).json({ error: 'Invalid report ID' });
        return null;
    }

    const report = await Report.findById(id);

    if (!report) {
        res.status(404).json({ error: 'Report not found' });
        return null;
    }

    return report;
};

// PUT /api/reports/:id (only the report's author)
// Edit your own report's rating or comment
const updateReport = async (req, res) => {
    try {
        const report = await findReport(req, res);
        if (!report) return;

        if (!report.user.equals(req.user._id)) {
            return res.status(403).json({ error: 'You can only edit your own reports' });
        }

        const { rating, comment } = req.body || {};

        if (rating === undefined && comment === undefined) {
            return res.status(400).json({ error: 'No valid fields provided for update' });
        }

        if (rating !== undefined) report.rating = rating;
        if (comment !== undefined) report.comment = comment;

        await report.save();
        await report.populate('user', AUTHOR_FIELDS);

        emitToBeach(report.beach.toString(), 'report:updated', report);

        res.json({
            message: 'Report updated successfully',
            report
        });

    } catch (error) {
        handleError(res, error, 'update report');
    }
};

// DELETE /api/reports/:id (the report's author, or any admin)
const deleteReport = async (req, res) => {
    try {
        const report = await findReport(req, res);
        if (!report) return;

        const isAuthor = report.user.equals(req.user._id);
        const isAdmin = req.user.role === 'admin';

        if (!isAuthor && !isAdmin) {
            return res.status(403).json({ error: 'You can only delete your own reports' });
        }

        await report.deleteOne();

        emitToBeach(report.beach.toString(), 'report:deleted', { id: report._id });

        res.json({
            message: 'Report deleted successfully',
            report
        });

    } catch (error) {
        handleError(res, error, 'delete report');
    }
};

module.exports = { getBeachReports, createReport, updateReport, deleteReport };
