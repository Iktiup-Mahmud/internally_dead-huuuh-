/**
 * =============================================================================
 * CONFIGURATION
 * =============================================================================
 */

require('dotenv').config();

module.exports = {
  serviceName: process.env.SERVICE_NAME || 'notification-service',
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 3003,
  
  rabbitmq: {
    url: process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672',
    exchange: 'events',
    exchangeType: 'topic',
    queues: {
      notifications: 'notification-events'
    }
  },
  
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT, 10) || 6379,
    password: process.env.REDIS_PASSWORD || undefined
  },
  
  logLevel: process.env.LOG_LEVEL || 'info'
};
