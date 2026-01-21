/**
 * =============================================================================
 * WINSTON LOGGER
 * =============================================================================
 * Structured JSON logging for ELK stack integration
 * =============================================================================
 */

const winston = require('winston');
const config = require('../config');

const logger = winston.createLogger({
  level: config.logLevel,
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: {
    service: config.serviceName,
    environment: config.nodeEnv
  },
  transports: [
    new winston.transports.Console({
      format: config.nodeEnv === 'development'
        ? winston.format.combine(
            winston.format.colorize(),
            winston.format.printf(({ level, message, timestamp, ...meta }) => {
              const metaStr = Object.keys(meta).length > 2 
                ? `\n${JSON.stringify(meta, null, 2)}` 
                : '';
              return `${timestamp} [${level}] ${message}${metaStr}`;
            })
          )
        : winston.format.json()
    })
  ]
});

// Stream for Morgan (HTTP logging)
logger.stream = {
  write: (message) => {
    logger.info(message.trim());
  }
};

module.exports = logger;
