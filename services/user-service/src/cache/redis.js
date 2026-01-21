/**
 * =============================================================================
 * REDIS CACHE
 * =============================================================================
 * Caching layer with Redis
 * =============================================================================
 */

const Redis = require('ioredis');
const config = require('../config');
const logger = require('../utils/logger');
const metrics = require('../utils/metrics');

let redis;

/**
 * Connect to Redis
 */
async function connectRedis() {
  redis = new Redis({
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password,
    retryDelayOnFailover: 100,
    maxRetriesPerRequest: 3
  });
  
  redis.on('connect', () => {
    logger.info('Redis connected');
  });
  
  redis.on('error', (err) => {
    logger.error('Redis error', { error: err.message });
  });
  
  // Test connection
  await redis.ping();
  
  return redis;
}

/**
 * Get a value from cache
 */
async function get(key) {
  try {
    const value = await redis.get(key);
    
    if (value) {
      metrics.cacheOperations.inc({ operation: 'get', result: 'hit' });
      return JSON.parse(value);
    }
    
    metrics.cacheOperations.inc({ operation: 'get', result: 'miss' });
    return null;
  } catch (error) {
    logger.error('Cache get error', { key, error: error.message });
    return null;
  }
}

/**
 * Set a value in cache
 */
async function set(key, value, ttlSeconds = 300) {
  try {
    await redis.setex(key, ttlSeconds, JSON.stringify(value));
    metrics.cacheOperations.inc({ operation: 'set', result: 'success' });
    return true;
  } catch (error) {
    logger.error('Cache set error', { key, error: error.message });
    return false;
  }
}

/**
 * Delete a value from cache
 */
async function del(key) {
  try {
    await redis.del(key);
    return true;
  } catch (error) {
    logger.error('Cache delete error', { key, error: error.message });
    return false;
  }
}

/**
 * Get Redis client
 */
function getClient() {
  return redis;
}

module.exports = {
  connectRedis,
  get,
  set,
  del,
  getClient
};
