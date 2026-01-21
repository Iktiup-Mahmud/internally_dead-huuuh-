/**
 * =============================================================================
 * RABBITMQ EVENT PUBLISHER
 * =============================================================================
 * Publish events to RabbitMQ with retry logic
 * =============================================================================
 */

const amqp = require('amqplib');
const config = require('../config');
const logger = require('../utils/logger');
const metrics = require('../utils/metrics');

let connection;
let channel;

/**
 * Connect to RabbitMQ with retry logic
 */
async function connectRabbitMQ(retries = 5, delay = 5000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      connection = await amqp.connect(config.rabbitmq.url);
      channel = await connection.createChannel();
      
      // Declare the events exchange
      await channel.assertExchange(
        config.rabbitmq.exchange,
        config.rabbitmq.exchangeType,
        { durable: true }
      );
      
      // Handle connection close
      connection.on('close', () => {
        logger.warn('RabbitMQ connection closed');
      });
      
      connection.on('error', (err) => {
        logger.error('RabbitMQ connection error', { error: err.message });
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
 * Publish an event to RabbitMQ
 */
async function publishEvent(routingKey, data) {
  if (!channel) {
    throw new Error('RabbitMQ channel not initialized');
  }
  
  const message = {
    id: require('uuid').v4(),
    type: routingKey,
    timestamp: new Date().toISOString(),
    source: config.serviceName,
    data
  };
  
  try {
    const success = channel.publish(
      config.rabbitmq.exchange,
      routingKey,
      Buffer.from(JSON.stringify(message)),
      {
        persistent: true,
        contentType: 'application/json'
      }
    );
    
    if (success) {
      metrics.eventsPublished.inc({ event_type: routingKey });
      logger.info('Event published', { routingKey, messageId: message.id });
    }
    
    return success;
  } catch (error) {
    logger.error('Failed to publish event', {
      routingKey,
      error: error.message
    });
    throw error;
  }
}

/**
 * Get the channel
 */
function getChannel() {
  return channel;
}

/**
 * Close connection gracefully
 */
async function closeConnection() {
  if (channel) await channel.close();
  if (connection) await connection.close();
}

module.exports = {
  connectRabbitMQ,
  publishEvent,
  getChannel,
  closeConnection
};
