const mongoose = require('mongoose'); // docs: https://mongoosejs.com/docs/

// Connect to MongoDB using the connection string from .env
const connectDB = async () => {
    if (!process.env.MONGODB_URI) {
        throw new Error('MONGODB_URI is not set. Please add it to your .env file.');
    }

    await mongoose.connect(process.env.MONGODB_URI);

    console.log('Connected to Skimline database!');
    console.log('Database:', mongoose.connection.name);
    console.log('Host:', mongoose.connection.host);
};

module.exports = connectDB;
