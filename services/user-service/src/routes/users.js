/**
 * =============================================================================
 * USER ROUTES
 * =============================================================================
 * RESTful API endpoints for user management
 * =============================================================================
 */

const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { query } = require('../database/postgres');
const { publishEvent } = require('../events/rabbitmq');
const cache = require('../cache/redis');
const logger = require('../utils/logger');

const router = express.Router();

// Validation error handler
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

// =============================================================================
// GET /users - List all users
// =============================================================================
router.get('/users', async (req, res, next) => {
  try {
    // Try cache first
    const cacheKey = 'users:all';
    const cached = await cache.get(cacheKey);
    
    if (cached) {
      return res.json({ data: cached, source: 'cache' });
    }
    
    // Query database
    const result = await query(
      'SELECT id, name, email, created_at, updated_at FROM users ORDER BY created_at DESC',
      [],
      'users'
    );
    
    // Cache for 60 seconds
    await cache.set(cacheKey, result.rows, 60);
    
    res.json({ data: result.rows, source: 'database' });
  } catch (error) {
    next(error);
  }
});

// =============================================================================
// GET /users/:id - Get user by ID
// =============================================================================
router.get('/users/:id',
  param('id').isInt({ min: 1 }).withMessage('ID must be a positive integer'),
  validate,
  async (req, res, next) => {
    try {
      const { id } = req.params;
      
      // Try cache first
      const cacheKey = `users:${id}`;
      const cached = await cache.get(cacheKey);
      
      if (cached) {
        return res.json({ data: cached, source: 'cache' });
      }
      
      // Query database
      const result = await query(
        'SELECT id, name, email, created_at, updated_at FROM users WHERE id = $1',
        [id],
        'users'
      );
      
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }
      
      // Cache for 5 minutes
      await cache.set(cacheKey, result.rows[0], 300);
      
      res.json({ data: result.rows[0], source: 'database' });
    } catch (error) {
      next(error);
    }
  }
);

// =============================================================================
// POST /users - Create a new user
// =============================================================================
router.post('/users',
  body('name').trim().isLength({ min: 2, max: 255 }).withMessage('Name must be 2-255 characters'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  validate,
  async (req, res, next) => {
    try {
      const { name, email } = req.body;
      
      // Insert user
      const result = await query(
        'INSERT INTO users (name, email) VALUES ($1, $2) RETURNING id, name, email, created_at, updated_at',
        [name, email],
        'users'
      );
      
      const user = result.rows[0];
      
      // Invalidate cache
      await cache.del('users:all');
      
      // Publish event
      await publishEvent('user.created', {
        userId: user.id,
        name: user.name,
        email: user.email
      });
      
      logger.info('User created', { userId: user.id, email: user.email });
      
      res.status(201).json({ data: user });
    } catch (error) {
      if (error.code === '23505') { // Unique violation
        return res.status(409).json({ error: 'Email already exists' });
      }
      next(error);
    }
  }
);

// =============================================================================
// PUT /users/:id - Update a user
// =============================================================================
router.put('/users/:id',
  param('id').isInt({ min: 1 }).withMessage('ID must be a positive integer'),
  body('name').optional().trim().isLength({ min: 2, max: 255 }),
  body('email').optional().isEmail().normalizeEmail(),
  validate,
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const { name, email } = req.body;
      
      // Build dynamic update query
      const updates = [];
      const values = [];
      let paramIndex = 1;
      
      if (name) {
        updates.push(`name = $${paramIndex++}`);
        values.push(name);
      }
      if (email) {
        updates.push(`email = $${paramIndex++}`);
        values.push(email);
      }
      
      if (updates.length === 0) {
        return res.status(400).json({ error: 'No fields to update' });
      }
      
      updates.push(`updated_at = CURRENT_TIMESTAMP`);
      values.push(id);
      
      const result = await query(
        `UPDATE users SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING id, name, email, created_at, updated_at`,
        values,
        'users'
      );
      
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }
      
      const user = result.rows[0];
      
      // Invalidate cache
      await cache.del(`users:${id}`);
      await cache.del('users:all');
      
      // Publish event
      await publishEvent('user.updated', {
        userId: user.id,
        name: user.name,
        email: user.email
      });
      
      logger.info('User updated', { userId: user.id });
      
      res.json({ data: user });
    } catch (error) {
      if (error.code === '23505') {
        return res.status(409).json({ error: 'Email already exists' });
      }
      next(error);
    }
  }
);

// =============================================================================
// DELETE /users/:id - Delete a user
// =============================================================================
router.delete('/users/:id',
  param('id').isInt({ min: 1 }).withMessage('ID must be a positive integer'),
  validate,
  async (req, res, next) => {
    try {
      const { id } = req.params;
      
      const result = await query(
        'DELETE FROM users WHERE id = $1 RETURNING id, email',
        [id],
        'users'
      );
      
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }
      
      // Invalidate cache
      await cache.del(`users:${id}`);
      await cache.del('users:all');
      
      // Publish event
      await publishEvent('user.deleted', {
        userId: result.rows[0].id,
        email: result.rows[0].email
      });
      
      logger.info('User deleted', { userId: id });
      
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;
