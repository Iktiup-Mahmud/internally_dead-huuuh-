/**
 * =============================================================================
 * POSTGRESQL DATABASE CONNECTION
 * =============================================================================
 * Connection pool with retry logic and health checking
 * =============================================================================
 */

const { Pool } = require('pg');
const config = require('../config');
const logger = require('../utils/logger');
const metrics = require('../utils/metrics');

let pool;

/**
 * Connect to PostgreSQL with retry logic
 */
async function connectDatabase(retries = 5, delay = 5000) {
  pool = new Pool({
    host: config.postgres.host,
    port: config.postgres.port,
    user: config.postgres.user,
    password: config.postgres.password,
    database: config.postgres.database,
    max: config.postgres.max,
    idleTimeoutMillis: config.postgres.idleTimeoutMillis,
    connectionTimeoutMillis: config.postgres.connectionTimeoutMillis
  });

  // Pool event handlers
  pool.on('connect', () => {
    metrics.dbActiveConnections.inc();
  });

  pool.on('remove', () => {
    metrics.dbActiveConnections.dec();
  });

  pool.on('error', (err) => {
    logger.error('PostgreSQL pool error', { error: err.message });
  });

  // Attempt connection with retries
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const client = await pool.connect();
      
      // Initialize schema
      await client.query(`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          email VARCHAR(255) UNIQUE NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        )
      `);
      
      client.release();
      return pool;
    } catch (error) {
      logger.warn(`PostgreSQL connection attempt ${attempt}/${retries} failed`, {
        error: error.message
      });
      
      if (attempt === retries) {
        throw new Error(`Failed to connect to PostgreSQL after ${retries} attempts`);
      }
      
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}

/**
 * Get the database pool
 */
function getPool() {
  if (!pool) {
    throw new Error('Database not initialized. Call connectDatabase() first.');
  }
  return pool;
}

/**
 * Execute a query with metrics
 */
async function query(text, params, table = 'unknown') {
  const start = Date.now();
  const operation = text.trim().split(' ')[0].toUpperCase();
  
  try {
    const result = await pool.query(text, params);
    const duration = (Date.now() - start) / 1000;
    
    metrics.dbQueryDuration.observe({ operation, table }, duration);
    
    return result;
  } catch (error) {
    logger.error('Database query error', {
      operation,
      table,
      error: error.message
    });
    throw error;
  }
}

module.exports = {
  connectDatabase,
  getPool,
  query
};
