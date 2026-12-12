// Load variables from .env first, so everything below can use them
require('dotenv').config();

// Dependencies
const express = require('express'); // docs: https://expressjs.com/
const path = require('path'); // docs: https://nodejs.org/api/path.html
const { clerkMiddleware } = require('@clerk/express');

const connectDB = require('./config/db');
const { initSocket } = require('./config/socket');

// Routers
const weatherRoutes = require('./routes/weatherRoutes');
const tideRoutes = require('./routes/tideRoutes');
const beachRoutes = require('./routes/beachRoutes');
const userRoutes = require('./routes/userRoutes');
const reportRoutes = require('./routes/reportRoutes');

// Create an express application
const app = express();

// Hosting platforms (Render, Railway, etc.) choose the port and pass it in PORT
const port = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(clerkMiddleware());

// Serve static files from public folder
app.use(express.static(path.join(__dirname, 'public')));

// Routes
app.use('/api/weather', weatherRoutes);
app.use('/api/tides', tideRoutes);
app.use('/api/beaches', beachRoutes);
app.use('/api/users', userRoutes);
app.use('/api/reports', reportRoutes);

// Connect to MongoDB, then start the server
connectDB()
    .then(() => {
        const server = app.listen(port, () => {
            console.log(`Server is running at http://localhost:${port}  :p`);
        });

        // Real-time updates run on the same server and port as the API
        initSocket(server);
    })
    .catch((error) => {
        console.error('MongoDB connection error:', error.message);
        process.exit(1);
    });
