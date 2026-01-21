/**
 * =============================================================================
 * CONFIGURATION
 * =============================================================================
 */

require('dotenv').config();

const config = {
  // Service
  serviceName: process.env.SERVICE_NAME || 'order-service',
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 3002,
  
  // MongoDB
  mongodb: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/orders'
  },
  
  // RabbitMQ
  rabbitmq: {
    url: process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672',
    exchange: 'events',
    exchangeType: 'topic'
  },
  
  // Redis
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT, 10) || 6379,
    password: process.env.REDIS_PASSWORD || undefined
  },
  
  // Logging
  logLevel: process.env.LOG_LEVEL || 'info'
};

module.exports = config;
