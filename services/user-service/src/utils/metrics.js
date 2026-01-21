/**
 * =============================================================================
 * PROMETHEUS METRICS
 * =============================================================================
 * Custom metrics for service observability
 * =============================================================================
 */

const promClient = require('prom-client');
const config = require('../config');

// Create a Registry
const register = new promClient.Registry();

// Add default metrics (CPU, memory, event loop, etc.)
promClient.collectDefaultMetrics({
  register,
  prefix: `${config.serviceName.replace(/-/g, '_')}_`,
  labels: { service: config.serviceName }
});

// =============================================================================
// CUSTOM METRICS
// =============================================================================

// HTTP Request Duration Histogram
const httpRequestDuration = new promClient.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.001, 0.005, 0.015, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 1, 2, 5]
});
register.registerMetric(httpRequestDuration);

// HTTP Request Counter
const httpRequestsTotal = new promClient.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});
register.registerMetric(httpRequestsTotal);

// Database Query Duration
const dbQueryDuration = new promClient.Histogram({
  name: 'db_query_duration_seconds',
  help: 'Duration of database queries in seconds',
  labelNames: ['operation', 'table'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 2]
});
register.registerMetric(dbQueryDuration);

// RabbitMQ Events Published
const eventsPublished = new promClient.Counter({
  name: 'rabbitmq_events_published_total',
  help: 'Total number of events published to RabbitMQ',
  labelNames: ['event_type']
});
register.registerMetric(eventsPublished);

// Active Database Connections
const dbActiveConnections = new promClient.Gauge({
  name: 'db_active_connections',
  help: 'Number of active database connections'
});
register.registerMetric(dbActiveConnections);

// Cache Hit/Miss Counter
const cacheOperations = new promClient.Counter({
  name: 'cache_operations_total',
  help: 'Total cache operations',
  labelNames: ['operation', 'result']
});
register.registerMetric(cacheOperations);

module.exports = {
  register,
  httpRequestDuration,
  httpRequestsTotal,
  dbQueryDuration,
  eventsPublished,
  dbActiveConnections,
  cacheOperations
};
