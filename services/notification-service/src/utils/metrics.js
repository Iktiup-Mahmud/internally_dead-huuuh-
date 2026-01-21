/**
 * =============================================================================
 * PROMETHEUS METRICS
 * =============================================================================
 */

const promClient = require('prom-client');
const config = require('../config');

const register = new promClient.Registry();

promClient.collectDefaultMetrics({
  register,
  prefix: `${config.serviceName.replace(/-/g, '_')}_`,
  labels: { service: config.serviceName }
});

const httpRequestDuration = new promClient.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.001, 0.005, 0.015, 0.05, 0.1, 0.2, 0.5, 1, 2, 5]
});
register.registerMetric(httpRequestDuration);

const httpRequestsTotal = new promClient.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});
register.registerMetric(httpRequestsTotal);

// Event consumption metrics
const eventsConsumed = new promClient.Counter({
  name: 'rabbitmq_events_consumed_total',
  help: 'Total events consumed from RabbitMQ',
  labelNames: ['event_type', 'status']
});
register.registerMetric(eventsConsumed);

const eventProcessingDuration = new promClient.Histogram({
  name: 'event_processing_duration_seconds',
  help: 'Duration of event processing',
  labelNames: ['event_type'],
  buckets: [0.001, 0.01, 0.05, 0.1, 0.5, 1, 2, 5]
});
register.registerMetric(eventProcessingDuration);

const notificationsSent = new promClient.Counter({
  name: 'notifications_sent_total',
  help: 'Total notifications sent',
  labelNames: ['type', 'channel']
});
register.registerMetric(notificationsSent);

module.exports = {
  register,
  httpRequestDuration,
  httpRequestsTotal,
  eventsConsumed,
  eventProcessingDuration,
  notificationsSent
};
