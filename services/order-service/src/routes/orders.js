/**
 * =============================================================================
 * ORDER ROUTES
 * =============================================================================
 */

const express = require('express');
const { body, param, validationResult } = require('express-validator');
const Order = require('../models/Order');
const { publishEvent } = require('../events/rabbitmq');
const cache = require('../cache/redis');
const logger = require('../utils/logger');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

// =============================================================================
// GET /orders - List all orders
// =============================================================================
router.get('/orders', async (req, res, next) => {
  try {
    const { userId, status, page = 1, limit = 20 } = req.query;
    
    // Build query
    const query = {};
    if (userId) query.userId = userId;
    if (status) query.status = status;
    
    // Execute with pagination
    const orders = await Order.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));
    
    const total = await Order.countDocuments(query);
    
    res.json({
      data: orders,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    next(error);
  }
});

// =============================================================================
// GET /orders/:id - Get order by ID
// =============================================================================
router.get('/orders/:id',
  param('id').isMongoId().withMessage('Invalid order ID'),
  validate,
  async (req, res, next) => {
    try {
      const { id } = req.params;
      
      // Try cache first
      const cacheKey = `orders:${id}`;
      const cached = await cache.get(cacheKey);
      
      if (cached) {
        return res.json({ data: cached, source: 'cache' });
      }
      
      const order = await Order.findById(id);
      
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      
      await cache.set(cacheKey, order, 300);
      
      res.json({ data: order, source: 'database' });
    } catch (error) {
      next(error);
    }
  }
);

// =============================================================================
// POST /orders - Create a new order
// =============================================================================
router.post('/orders',
  body('userId').notEmpty().withMessage('User ID is required'),
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.product').notEmpty().withMessage('Product name is required'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  validate,
  async (req, res, next) => {
    try {
      const { userId, items, shippingAddress, notes } = req.body;
      
      // Create order
      const order = new Order({
        userId,
        items: items.map(item => ({
          product: item.product,
          quantity: item.quantity,
          price: item.price || Math.floor(Math.random() * 100) + 10 // Demo: random price
        })),
        shippingAddress,
        notes
      });
      
      await order.save();
      
      // Publish event - this will trigger notification service
      await publishEvent('order.created', {
        orderId: order.id,
        userId: order.userId,
        items: order.items,
        total: order.total,
        status: order.status
      });
      
      logger.info('Order created', { orderId: order.id, userId });
      
      res.status(201).json({ data: order });
    } catch (error) {
      next(error);
    }
  }
);

// =============================================================================
// PUT /orders/:id - Update order
// =============================================================================
router.put('/orders/:id',
  param('id').isMongoId().withMessage('Invalid order ID'),
  body('status').optional().isIn(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled']),
  validate,
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      
      const order = await Order.findByIdAndUpdate(
        id,
        { $set: updates },
        { new: true, runValidators: true }
      );
      
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      
      // Invalidate cache
      await cache.del(`orders:${id}`);
      
      // Publish status change event
      if (updates.status) {
        await publishEvent('order.status_changed', {
          orderId: order.id,
          userId: order.userId,
          previousStatus: order.status,
          newStatus: updates.status
        });
      }
      
      logger.info('Order updated', { orderId: order.id });
      
      res.json({ data: order });
    } catch (error) {
      next(error);
    }
  }
);

// =============================================================================
// DELETE /orders/:id - Cancel order
// =============================================================================
router.delete('/orders/:id',
  param('id').isMongoId().withMessage('Invalid order ID'),
  validate,
  async (req, res, next) => {
    try {
      const { id } = req.params;
      
      const order = await Order.findByIdAndUpdate(
        id,
        { status: 'cancelled' },
        { new: true }
      );
      
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      
      // Invalidate cache
      await cache.del(`orders:${id}`);
      
      // Publish cancellation event
      await publishEvent('order.cancelled', {
        orderId: order.id,
        userId: order.userId
      });
      
      logger.info('Order cancelled', { orderId: order.id });
      
      res.json({ data: order, message: 'Order cancelled' });
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;
