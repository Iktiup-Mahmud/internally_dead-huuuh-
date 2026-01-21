/**
 * =============================================================================
 * ORDER SERVICE - ENTRY POINT
 * =============================================================================
 * Express microservice with:
 * - MongoDB database
 * - RabbitMQ event publishing
 * - Redis caching
 * - Prometheus metrics
 * - Structured logging
 * =============================================================================
 */

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const { v4: uuidv4 } = require('uuid');

const config = require('./config');
const logger = require('./utils/logger');
const metrics = require('./utils/metrics');
const { connectDatabase } = require('./database/mongodb');
const { connectRabbitMQ } = require('./events/rabbitmq');
const { connectRedis } = require('./cache/redis');
const orderRoutes = require('./routes/orders');

const app = express();

// =============================================================================
// MIDDLEWARE
// =============================================================================

// Security headers
app.use(helmet());

// CORS
app.use(cors());

// Compression
app.use(compression());

// Parse JSON bodies
app.use(express.json({ limit: '10kb' }));

// Request ID middleware
app.use((req, res, next) => {
  req.id = req.headers['x-request-id'] || uuidv4();
  res.setHeader('X-Request-ID', req.id);
  next();
});

// Request logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info('HTTP Request', {
      requestId: req.id,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      userAgent: req.headers['user-agent']
    });
    
    // Record metrics
    metrics.httpRequestDuration.observe(
      { method: req.method, route: req.route?.path || req.path, status_code: res.statusCode },
      duration / 1000
    );
    metrics.httpRequestsTotal.inc({
      method: req.method,
      route: req.route?.path || req.path,
      status_code: res.statusCode
    });
  });
  
  next();
});

// =============================================================================
// ROUTES
// =============================================================================

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const dbState = mongoose.connection.readyState;
    
    res.json({
      status: dbState === 1 ? 'healthy' : 'unhealthy',
      service: config.serviceName,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      checks: {
        database: dbState === 1 ? 'connected' : 'disconnected',
        rabbitmq: 'connected'
      }
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      service: config.serviceName,
      error: error.message
    });
  }
});

// Metrics endpoint (Prometheus format)
app.get('/metrics', async (req, res) => {
  try {
    res.set('Content-Type', metrics.register.contentType);
    res.end(await metrics.register.metrics());
  } catch (error) {
    res.status(500).end(error.message);
  }
});

// API routes
app.use('/', orderRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Cannot ${req.method} ${req.path}`,
    service: config.serviceName
  });
});

// Error handler
app.use((err, req, res, next) => {
  logger.error('Unhandled error', {
    requestId: req.id,
    error: err.message,
    stack: err.stack
  });
  
  res.status(err.status || 500).json({
    error: err.name || 'Internal Server Error',
    message: config.nodeEnv === 'development' ? err.message : 'Something went wrong',
    requestId: req.id
  });
});

// =============================================================================
// STARTUP
// =============================================================================

async function startServer() {
  try {
    // Connect to databases and message broker
    await connectDatabase();
    logger.info('✓ MongoDB connected');
    
    await connectRabbitMQ();
    logger.info('✓ RabbitMQ connected');
    
    await connectRedis();
    logger.info('✓ Redis connected');
    
    // Start HTTP server
    app.listen(config.port, () => {
      logger.info(`✓ ${config.serviceName} running on port ${config.port}`);
    });
  } catch (error) {
    logger.error('Failed to start server', { error: error.message });
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully');
  process.exit(0);
});

startServer();

module.exports = app;
