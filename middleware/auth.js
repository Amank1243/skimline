const { getAuth } = require('@clerk/express');
const User = require('../models/User');

// Verify the user's Clerk authentication
const requireUser = (req, res, next) => {
    const { userId } = getAuth(req);

    if (!userId) {
        return res.status(401).json({
            error: 'Authentication required'
        });
    }

    req.clerkUserId = userId;

    next();
};

// Verify that the authenticated user is an administrator
const requireAdmin = async (req, res, next) => {
    try {
        const user = await User.findOne({
            clerkId: req.clerkUserId
        });

        if (!user) {
            return res.status(403).json({
                error: 'User profile not found'
            });
        }

        if (user.role !== 'admin') {
            return res.status(403).json({
                error: 'Admin access required'
            });
        }

        next();

    } catch (error) {
        console.error('Authorization error:', error.message);

        res.status(500).json({
            error: 'Failed to verify user permissions'
        });
    }
};

module.exports = { requireUser, requireAdmin };