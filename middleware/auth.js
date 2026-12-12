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

// Load the authenticated user's MongoDB profile into req.user.
// Use after requireUser on any route that needs to know who the user is.
const loadUser = async (req, res, next) => {
    try {
        const user = await User.findOne({
            clerkId: req.clerkUserId
        });

        if (!user) {
            return res.status(403).json({
                error: 'User profile not found'
            });
        }

        req.user = user;

        next();

    } catch (error) {
        console.error('Error loading user:', error.message);

        res.status(500).json({
            error: 'Failed to load user profile'
        });
    }
};

// Verify that the authenticated user is an administrator.
// Use after requireUser and loadUser.
const requireAdmin = (req, res, next) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({
            error: 'Admin access required'
        });
    }

    next();
};

module.exports = { requireUser, loadUser, requireAdmin };
