/**
 * =============================================================================
 * EVENT HANDLERS
 * =============================================================================
 * Process different event types and send notifications
 * =============================================================================
 */

const logger = require('../utils/logger');
const metrics = require('../utils/metrics');
const cache = require('../cache/redis');

/**
 * Main notification processor - routes events to appropriate handlers
 */
async function processNotification(eventType, event) {
  const handlers = {
    'user.created': handleUserCreated,
    'user.updated': handleUserUpdated,
    'user.deleted': handleUserDeleted,
    'order.created': handleOrderCreated,
    'order.status_changed': handleOrderStatusChanged,
    'order.cancelled': handleOrderCancelled
  };
  
  const handler = handlers[eventType];
  
  if (handler) {
    await handler(event);
  } else {
    logger.warn('No handler for event type', { eventType });
  }
  
  // Store in notification history
  await storeNotificationHistory(eventType, event);
}

/**
 * Handle user.created events
 */
async function handleUserCreated(event) {
  const { data } = event;
  
  logger.info('Processing user.created notification', {
    userId: data.userId,
    email: data.email
  });
  
  // Simulate sending welcome email
  await sendEmail({
    to: data.email,
    subject: 'Welcome to Our Platform!',
    template: 'welcome',
    data: { name: data.name }
  });
  
  metrics.notificationsSent.inc({ type: 'welcome', channel: 'email' });
}

/**
 * Handle user.updated events
 */
async function handleUserUpdated(event) {
  const { data } = event;
  
  logger.info('Processing user.updated notification', {
    userId: data.userId
  });
  
  // Could send profile update confirmation
  metrics.notificationsSent.inc({ type: 'profile_update', channel: 'email' });
}

/**
 * Handle user.deleted events
 */
async function handleUserDeleted(event) {
  const { data } = event;
  
  logger.info('Processing user.deleted notification', {
    userId: data.userId
  });
  
  // Send account deletion confirmation
  await sendEmail({
    to: data.email,
    subject: 'Account Deleted',
    template: 'account_deleted',
    data: {}
  });
  
  metrics.notificationsSent.inc({ type: 'account_deleted', channel: 'email' });
}

/**
 * Handle order.created events
 */
async function handleOrderCreated(event) {
  const { data } = event;
  
  logger.info('Processing order.created notification', {
    orderId: data.orderId,
    userId: data.userId,
    total: data.total
  });
  
  // Send order confirmation
  await sendEmail({
    to: `user-${data.userId}@example.com`, // In real app, lookup user email
    subject: `Order Confirmation #${data.orderId}`,
    template: 'order_confirmation',
    data: {
      orderId: data.orderId,
      items: data.items,
      total: data.total
    }
  });
  
  // Also send SMS for high-value orders
  if (data.total > 100) {
    await sendSMS({
      to: '+1234567890', // In real app, lookup user phone
      message: `Your order #${data.orderId} for $${data.total} has been confirmed!`
    });
    metrics.notificationsSent.inc({ type: 'order_confirmation', channel: 'sms' });
  }
  
  metrics.notificationsSent.inc({ type: 'order_confirmation', channel: 'email' });
}

/**
 * Handle order.status_changed events
 */
async function handleOrderStatusChanged(event) {
  const { data } = event;
  
  logger.info('Processing order.status_changed notification', {
    orderId: data.orderId,
    newStatus: data.newStatus
  });
  
  const statusMessages = {
    confirmed: 'Your order has been confirmed and is being prepared.',
    processing: 'Your order is being processed.',
    shipped: 'Your order has been shipped! Track your delivery.',
    delivered: 'Your order has been delivered. Enjoy!'
  };
  
  const message = statusMessages[data.newStatus];
  
  if (message) {
    await sendEmail({
      to: `user-${data.userId}@example.com`,
      subject: `Order #${data.orderId} Status Update`,
      template: 'order_status',
      data: { orderId: data.orderId, status: data.newStatus, message }
    });
    
    metrics.notificationsSent.inc({ type: 'order_status', channel: 'email' });
  }
}

/**
 * Handle order.cancelled events
 */
async function handleOrderCancelled(event) {
  const { data } = event;
  
  logger.info('Processing order.cancelled notification', {
    orderId: data.orderId
  });
  
  await sendEmail({
    to: `user-${data.userId}@example.com`,
    subject: `Order #${data.orderId} Cancelled`,
    template: 'order_cancelled',
    data: { orderId: data.orderId }
  });
  
  metrics.notificationsSent.inc({ type: 'order_cancelled', channel: 'email' });
}

// =============================================================================
// NOTIFICATION SENDERS (Simulated)
// =============================================================================

/**
 * Simulate sending an email
 */
async function sendEmail({ to, subject, template, data }) {
  // In production, integrate with SendGrid, SES, etc.
  logger.info('📧 Email sent (simulated)', {
    to,
    subject,
    template,
    data
  });
  
  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 100));
  
  return { success: true, messageId: `email-${Date.now()}` };
}

/**
 * Simulate sending an SMS
 */
async function sendSMS({ to, message }) {
  // In production, integrate with Twilio, etc.
  logger.info('📱 SMS sent (simulated)', {
    to,
    message: message.substring(0, 50) + '...'
  });
  
  await new Promise(resolve => setTimeout(resolve, 50));
  
  return { success: true, messageId: `sms-${Date.now()}` };
}

/**
 * Store notification in history (Redis)
 */
async function storeNotificationHistory(eventType, event) {
  try {
    let history = await cache.get('notifications:history') || [];
    
    history.unshift({
      id: event.id,
      type: eventType,
      timestamp: event.timestamp,
      source: event.source,
      data: event.data
    });
    
    // Keep only last 100 notifications
    history = history.slice(0, 100);
    
    await cache.set('notifications:history', history, 86400); // 24 hours TTL
  } catch (error) {
    logger.error('Failed to store notification history', { error: error.message });
  }
}

module.exports = {
  processNotification
};
