// Dependencies
const express = require('express'); //    docs: https://expressjs.com/
const mongoose = require('mongoose'); // docs: https://mongoosejs.com/docs/
const path = require('path'); // docs: https://nodejs.org/api/path.html
const axios = require('axios'); // For API requests     docs: https://axios.rest/pages/getting-started/first-steps
const { clerkMiddleware, requireAuth, getAuth, clerkClient } = require('@clerk/express');

// Database Models
const Beach = require('./models/Beach');
const User = require('./models/User');

require('dotenv').config(); // Load variables from .env.

// Create an express application
const app = express();
const port = 3000;

// Middleware
app.use(express.json());
app.use(clerkMiddleware());

// Serve static files from public folder
app.use(express.static(path.join(__dirname, 'public')));

// Routes

// Example request from the weatherAPI documentation
// JSON: http://api.weatherapi.com/v1/current.json?key=<YOUR_API_KEY>&q=London

// -------------------- //
// WEATHER API ROUTES //
// ------------------ //

// Route the get the current weather of a city you query
app.get('/api/weather', async (req, res) => {
    const city = req.query.city;

    if (!city) {
        return res.status(400).json({error: "City is required"});
    };

    if (!process.env.WEATHER_API_KEY) {
        return res.status(500).json({
            error: ' WEATHER_API key is not set. Please create a .env file and set the WEATHER_API_KEY variable.'
        });
    }

    try {

        
        const response = await axios.get("http://api.weatherapi.com/v1/current.json",{
            params: 
            {
                key : process.env.WEATHER_API_KEY,
                q : city
            }
        });

        res.json(response.data);

    } catch (error) {
         console.error(`Error fetching weather from ${city}:`, error.message);
        res.status(500).json({ error: `Failed to fetch weather from ${city}` });
    };

});

// Retrieve all beaches from MongoDB
app.get('/api/beaches', async (req, res) => {
    try {
        const beaches = await Beach.find();

        res.json(beaches);

    } catch (error) {
        console.error('Error retrieving beaches:', error.message);

        res.status(500).json({
            error: 'Failed to retrieve beaches'
        });
    }
});


// Create a new beach in MongoDB
//protect with admin authentication later.
app.post('/api/beaches', async (req, res) => {
    try {
        const {
            name,
            city,
            state,
            noaaStation,
            slope,
            description
        } = req.body;

        const newBeach = new Beach({
            name,
            city,
            state,
            noaaStation,
            slope,
            description
        });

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
});


// UPDATE a beach using its MongoDB ID
// Will add Clerk authentication and admin authorization
app.put('/api/beaches/:id', async (req, res) => {
    try {
        const { id } = req.params;

        // Check if the MongoDB ID is valid
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                error: 'Invalid beach ID'
            });
        }

        // Define fields that can be updated
        const allowedFields = [
            'name',
            'city',
            'state',
            'noaaStation',
            'slope',
            'description'
        ];

        const updates = {};

        for (const field of allowedFields) {
            if (Object.hasOwn(req.body, field)) {
                updates[field] = req.body[field];
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                error: 'No valid fields provided for update'
            });
        }

        // Update the beach document in MongoDB
        const updatedBeach = await Beach.findByIdAndUpdate(
            id,
            { $set: updates },
            {
                new: true,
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
});


 // DELETE a beach from MongoDB using its ID
// add clerk and admin stuff later
app.delete('/api/beaches/:id', async (req, res) => {
    try {
        const { id } = req.params;

        // Check if the MongoDB ID is valid
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                error: 'Invalid beach ID'
            });
        }

        // Find and delete the beach
        const deletedBeach = await Beach.findByIdAndDelete(id);

        // Check if the beach exists
        if (!deletedBeach) {
            return res.status(404).json({
                error: 'Beach not found'
            });
        }

        // Return success response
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
});


// --------------------------- //
// NOAA Tides and Currents API //
// --------------------------  //

 // Retrieves high and low tide predictions for a NOAA station.
app.get('/api/tides', async (req, res) => {
    const station = req.query.station;

    const interval = req.query.interval || 'hilo';

    if (!['hilo', 'h'].includes(interval)) {
        return res.status(400).json({
            error: 'Invalid interval. Use hilo or h.'
        });
    }

    // Make sure a station ID was provided
    if (!station) {
        return res.status(400).json({
            error: 'Station ID is required'
        });
    }

    try {
        const response = await axios.get(
            'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter',
            {
                params: {
                    date: 'today',
                    station: station,
                    product: 'predictions',
                    datum: 'MLLW',
                    time_zone: 'gmt',
                    units: 'metric',
                    interval: req.query.interval || 'hilo', // hilo: Returns only high and low tide predictions. h: Returns hourly tide predictions.
                    format: 'json',
                    application: 'Skimline'
                },
                timeout: 10000
            }
        );

        // NOAA can also return an error inside a JSON response
        if (response.data.error) {
            return res.status(400).json({
                error: response.data.error.message
            });
        }

        res.json({
            station: station,
            predictions: response.data.predictions
        });

    } catch (error) {
        console.error('NOAA API error:', error.message);

        res.status(502).json({
            error: 'Failed to retrieve tide predictions'
        });
    }
});

// ROUTES FOR USERS

// Retrieve or create the authenticated user's MongoDB profile
app.post('/api/users/sync', async (req, res) => {
    try {
        const { userId } = getAuth(req);

        // Only authenticated Clerk users can synchronize profiles
        if (!userId) {
            return res.status(401).json({
                error: 'Authentication required'
            });
        }

        // Retrieve the verified user's information from Clerk
        const clerkUser = await clerkClient.users.getUser(userId);

        const primaryEmail = clerkUser.emailAddresses.find(
            email => email.id === clerkUser.primaryEmailAddressId
        );

        if (!primaryEmail) {
            return res.status(400).json({
                error: 'No primary email address found'
            });
        }

        // Create or retrieve the user's MongoDB document
        const user = await User.findOneAndUpdate(
            { clerkId: userId },
            {
                $set: {
                    email: primaryEmail.emailAddress
                },
                $setOnInsert: {
                    clerkId: userId,
                    role: 'user'
                }
            },
            {
                upsert: true,
                new: true,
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
});



// connecting to mongoose
mongoose.connect(process.env.MONGODB_URI)
    .then(async () => {
        console.log('Connected to Skimline database!');

        console.log('Database:', mongoose.connection.name);
        console.log('Host:', mongoose.connection.host);
        console.log('Collection:', Beach.collection.name);

         const count = await Beach.countDocuments();
        console.log('Number of beaches:', count);
    })
    .catch((error) => {
        console.error('MongoDB connection error:', error);
    });

app.listen(port, ()=>{
    console.log(`Server is running at http://localhost:${port}  :p`);
});
