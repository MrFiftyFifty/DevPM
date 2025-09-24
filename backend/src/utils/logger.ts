/**
 * @fileoverview Centralized logging configuration with Pino
 * @description High-performance JSON logger with development formatting
 */

import pino from 'pino';
import { config } from '@/config/config';

/**
 * Create logger configuration based on environment
 */
const createLoggerConfig = (): pino.LoggerOptions => {
  const baseConfig: pino.LoggerOptions = {
    level: config.LOG_LEVEL,
    
    // Add request ID and timestamp to all logs
    base: {
      pid: process.pid,
      hostname: process.env.HOSTNAME || 'unknown',
    },
    
    // Custom serializers for common objects
    serializers: {
      req: pino.stdSerializers.req,
      res: pino.stdSerializers.res,
      err: pino.stdSerializers.err,
    },
    
    // Development vs production configuration
    ...(config.NODE_ENV === 'development' && config.LOG_PRETTY
      ? {
          transport: {
            target: 'pino-pretty',
            options: {
              colorize: true,
              translateTime: 'yyyy-mm-dd HH:MM:ss.l',
              ignore: 'pid,hostname',
              messageFormat: '{levelName} - {msg}',
              errorLikeObjectKeys: ['err', 'error'],
            },
          },
        }
      : {}),
  };

  return baseConfig;
};

/**
 * Main application logger
 */
export const logger = pino(createLoggerConfig());

/**
 * Create child logger with additional context
 */
export const createChildLogger = (context: Record<string, unknown>): pino.Logger => {
  return logger.child(context);
};

/**
 * HTTP request logger middleware compatible logger
 */
export const httpLogger = logger.child({ component: 'http' });

/**
 * Database operation logger
 */
export const dbLogger = logger.child({ component: 'database' });

/**
 * Authentication logger
 */
export const authLogger = logger.child({ component: 'auth' });

/**
 * WebSocket logger
 */
export const wsLogger = logger.child({ component: 'websocket' });

/**
 * Background job logger
 */
export const jobLogger = logger.child({ component: 'jobs' });

/**
 * Analytics logger
 */
export const analyticsLogger = logger.child({ component: 'analytics' });

/**
 * Performance timing utility
 */
export class PerformanceTimer {
  private startTime: [number, number];
  private logger: pino.Logger;
  private operation: string;

  constructor(logger: pino.Logger, operation: string) {
    this.logger = logger;
    this.operation = operation;
    this.startTime = process.hrtime();
    this.logger.debug(`Starting operation: ${operation}`);
  }

  /**
   * End timing and log duration
   */
  public end(additionalInfo?: Record<string, unknown>): void {
    const diff = process.hrtime(this.startTime);
    const duration = diff[0] * 1000 + diff[1] * 1e-6; // Convert to milliseconds
    
    this.logger.info(`Operation completed: ${this.operation}`, {
      duration: `${duration.toFixed(2)}ms`,
      ...additionalInfo,
    });
  }

  /**
   * End with error
   */
  public endWithError(error: Error, additionalInfo?: Record<string, unknown>): void {
    const diff = process.hrtime(this.startTime);
    const duration = diff[0] * 1000 + diff[1] * 1e-6;
    
    this.logger.error(`Operation failed: ${this.operation}`, {
      duration: `${duration.toFixed(2)}ms`,
      error: error.message,
      stack: error.stack,
      ...additionalInfo,
    });
  }
}

/**
 * Request context logger for Express middleware
 */
export interface RequestContext {
  requestId: string;
  method: string;
  url: string;
  userAgent?: string;
  ip?: string;
  userId?: string;
}

export const createRequestLogger = (context: RequestContext): pino.Logger => {
  return logger.child({
    component: 'request',
    requestId: context.requestId,
    method: context.method,
    url: context.url,
    userAgent: context.userAgent,
    ip: context.ip,
    userId: context.userId,
  });
};

/**
 * Log startup information
 */
export const logStartup = (config: Record<string, unknown>): void => {
  logger.info('🚀 DevPM Backend starting up...');
  logger.info('Configuration summary:', config);
  logger.info('Logger initialized with level:', { level: logger.level });
};

/**
 * Log shutdown information
 */
export const logShutdown = (signal: string): void => {
  logger.info('🛑 DevPM Backend shutting down...', { signal });
};

/**
 * Log uncaught exceptions and unhandled rejections
 */
process.on('uncaughtException', (error) => {
  logger.fatal('Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.fatal('Unhandled Rejection:', {
    reason,
    promise: promise.toString(),
  });
  process.exit(1);
});

// Log process warnings
process.on('warning', (warning) => {
  logger.warn('Process Warning:', {
    name: warning.name,
    message: warning.message,
    stack: warning.stack,
  });
});