/**
 * =============================================================================
 * NOTIFICATION SERVICE - EVENT CONSUMER
 * =============================================================================
 * Consumes events from RabbitMQ and processes notifications
 * - Listens for user.* and order.* events
 * - Sends email/SMS notifications (simulated)
 * - Exposes health and metrics endpoints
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
const { connectRabbitMQ, startConsuming } = require('./events/consumer');
const { connectRedis } = require('./cache/redis');

const app = express();

// =============================================================================
// MIDDLEWARE
// =============================================================================
app.use(helmet());
app.use(cors());
app.use(compression());
app.use(express.json());

app.use((req, res, next) => {
  req.id = req.headers['x-request-id'] || uuidv4();
  res.setHeader('X-Request-ID', req.id);
  next();
});

// =============================================================================
// ROUTES
// =============================================================================

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: config.serviceName,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    checks: {
      rabbitmq: 'connected'
    }
  });
});

// Metrics endpoint
app.get('/metrics', async (req, res) => {
  try {
    res.set('Content-Type', metrics.register.contentType);
    res.end(await metrics.register.metrics());
  } catch (error) {
    res.status(500).end(error.message);
  }
});

// Get notification history (from Redis)
app.get('/notifications', async (req, res) => {
  try {
    const redis = require('./cache/redis');
    const history = await redis.get('notifications:history') || [];
    res.json({ data: history });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Cannot ${req.method} ${req.path}`
  });
});

// Error handler
app.use((err, req, res, next) => {
  logger.error('Unhandled error', { error: err.message });
  res.status(500).json({ error: 'Internal Server Error' });
});

// =============================================================================
// STARTUP
// =============================================================================

async function startServer() {
  try {
    await connectRedis();
    logger.info('✓ Redis connected');
    
    await connectRabbitMQ();
    logger.info('✓ RabbitMQ connected');
    
    // Start consuming events
    await startConsuming();
    logger.info('✓ Event consumers started');
    
    app.listen(config.port, () => {
      logger.info(`✓ ${config.serviceName} running on port ${config.port}`);
    });
  } catch (error) {
    logger.error('Failed to start server', { error: error.message });
    process.exit(1);
  }
}

process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down');
  process.exit(0);
});

startServer();

module.exports = app;
