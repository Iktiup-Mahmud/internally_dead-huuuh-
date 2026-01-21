/**
 * =============================================================================
 * RABBITMQ EVENT CONSUMER
 * =============================================================================
 * Subscribes to events and processes notifications
 * =============================================================================
 */

const amqp = require('amqplib');
const config = require('../config');
const logger = require('../utils/logger');
const metrics = require('../utils/metrics');
const { processNotification } = require('./handlers');

let connection;
let channel;

/**
 * Connect to RabbitMQ
 */
async function connectRabbitMQ(retries = 5, delay = 5000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      connection = await amqp.connect(config.rabbitmq.url);
      channel = await connection.createChannel();
      
      // Set prefetch to process one message at a time
      await channel.prefetch(1);
      
      // Declare exchange
      await channel.assertExchange(
        config.rabbitmq.exchange,
        config.rabbitmq.exchangeType,
        { durable: true }
      );
      
      // Declare queue
      await channel.assertQueue(config.rabbitmq.queues.notifications, {
        durable: true,
        deadLetterExchange: 'dead-letters'
      });
      
      // Bind queue to routing keys
      const routingKeys = ['user.*', 'order.*', 'notification.*'];
      for (const key of routingKeys) {
        await channel.bindQueue(
          config.rabbitmq.queues.notifications,
          config.rabbitmq.exchange,
          key
        );
      }
      
      connection.on('close', () => {
        logger.warn('RabbitMQ connection closed');
      });
      
      connection.on('error', (err) => {
        logger.error('RabbitMQ error', { error: err.message });
      });
      
      return channel;
    } catch (error) {
      logger.warn(`RabbitMQ connection attempt ${attempt}/${retries} failed`, {
        error: error.message
      });
      
      if (attempt === retries) {
        throw new Error(`Failed to connect to RabbitMQ after ${retries} attempts`);
      }
      
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}

/**
 * Start consuming messages
 */
async function startConsuming() {
  if (!channel) {
    throw new Error('RabbitMQ channel not initialized');
  }
  
  logger.info(`Listening for events on queue: ${config.rabbitmq.queues.notifications}`);
  
  await channel.consume(
    config.rabbitmq.queues.notifications,
    async (msg) => {
      if (!msg) return;
      
      const startTime = Date.now();
      let eventType = 'unknown';
      
      try {
        const content = JSON.parse(msg.content.toString());
        eventType = content.type || msg.fields.routingKey;
        
        logger.info('Event received', {
          messageId: content.id,
          type: eventType,
          source: content.source
        });
        
        // Process the notification
        await processNotification(eventType, content);
        
        // Acknowledge the message
        channel.ack(msg);
        
        // Record metrics
        const duration = (Date.now() - startTime) / 1000;
        metrics.eventsConsumed.inc({ event_type: eventType, status: 'success' });
        metrics.eventProcessingDuration.observe({ event_type: eventType }, duration);
        
        logger.info('Event processed successfully', {
          messageId: content.id,
          type: eventType,
          duration: `${duration}s`
        });
        
      } catch (error) {
        logger.error('Failed to process event', {
          error: error.message,
          eventType
        });
        
        metrics.eventsConsumed.inc({ event_type: eventType, status: 'error' });
        
        // Reject and don't requeue (send to dead letter queue if configured)
        channel.nack(msg, false, false);
      }
    },
    { noAck: false }
  );
}

/**
 * Get channel
 */
function getChannel() {
  return channel;
}

module.exports = {
  connectRabbitMQ,
  startConsuming,
  getChannel
};
