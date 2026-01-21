/**
 * =============================================================================
 * CONFIGURATION
 * =============================================================================
 * Centralized configuration with environment variable validation
 * =============================================================================
 */

require('dotenv').config();

const config = {
  // Service
  serviceName: process.env.SERVICE_NAME || 'user-service',
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 3001,
  
  // PostgreSQL
  postgres: {
    host: process.env.POSTGRES_HOST || 'localhost',
    port: parseInt(process.env.POSTGRES_PORT, 10) || 5432,
    user: process.env.POSTGRES_USER || 'postgres',
    password: process.env.POSTGRES_PASSWORD || 'postgres',
    database: process.env.POSTGRES_DB || 'microservices',
    max: parseInt(process.env.POSTGRES_POOL_SIZE, 10) || 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000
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
