/**
 * =============================================================================
 * MONGODB DATABASE CONNECTION
 * =============================================================================
 */

const mongoose = require('mongoose');
const config = require('../config');
const logger = require('../utils/logger');

async function connectDatabase(retries = 5, delay = 5000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await mongoose.connect(config.mongodb.uri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000
      });
      
      mongoose.connection.on('error', (err) => {
        logger.error('MongoDB connection error', { error: err.message });
      });
      
      mongoose.connection.on('disconnected', () => {
        logger.warn('MongoDB disconnected');
      });
      
      return mongoose.connection;
    } catch (error) {
      logger.warn(`MongoDB connection attempt ${attempt}/${retries} failed`, {
        error: error.message
      });
      
      if (attempt === retries) {
        throw new Error(`Failed to connect to MongoDB after ${retries} attempts`);
      }
      
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}

module.exports = { connectDatabase };
