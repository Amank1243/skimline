const { clerkClient } = require('@clerk/express');
const User = require('../models/User');

// POST /api/users/sync
// Create (or update) the logged-in Clerk user's MongoDB profile.
// Called by public/auth.js every time a signed-in user loads the page.
const syncUser = async (req, res) => {
    try {
        // Retrieve the verified user's information from Clerk
        const clerkUser = await clerkClient.users.getUser(req.clerkUserId);

        const primaryEmail = clerkUser.emailAddresses.find(
            email => email.id === clerkUser.primaryEmailAddressId
        );

        if (!primaryEmail) {
            return res.status(400).json({
                error: 'No primary email address found'
            });
        }

        // Create the user if they don't exist yet, otherwise just update their email.
        // The role is only set on creation, so syncing never resets an admin back to user.
        const user = await User.findOneAndUpdate(
            { clerkId: req.clerkUserId },
            {
                $set: {
                    email: primaryEmail.emailAddress,
                    displayName: clerkUser.username || clerkUser.firstName || 'Skimmer'
                },
                $setOnInsert: {
                    clerkId: req.clerkUserId,
                    role: 'user'
                }
            },
            {
                upsert: true,
                returnDocument: 'after',
                runValidators: true
            }
        );

        res.status(200).json({
            message: 'User synchronized successfully',
            user
        });

    } catch (error) {
        console.error('User synchronization error:', error.message);

        res.status(500).json({
            error: 'Failed to synchronize user'
        });
    }
};

// GET /api/users/me
// Get the authenticated user's MongoDB profile
const getMe = async (req, res) => {
    try {
        const user = await User.findOne({
            clerkId: req.clerkUserId
        });

        if (!user) {
            return res.status(404).json({
                error: 'User profile not found'
            });
        }

        res.status(200).json({
            user
        });

    } catch (error) {
        console.error('Error retrieving user profile:', error.message);

        res.status(500).json({
            error: 'Failed to retrieve user profile'
        });
    }
};

module.exports = { syncUser, getMe };
