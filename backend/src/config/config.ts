/**
 * @fileoverview Application configuration management
 * @description Centralized configuration with environment variable validation
 */

import { z } from 'zod';

/**
 * Configuration schema with validation
 */
const configSchema = z.object({
  // Server configuration
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  HOST: z.string().default('localhost'),

  // Database configuration
  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.coerce.number().int().default(5432),
  DB_NAME: z.string().default('devpm_dev'),
  DB_USER: z.string().default('devpm_user'),
  DB_PASSWORD: z.string().default('devpm_password'),
  DB_SSL: z.string().transform(val => val === 'true').default('false'),

  // ClickHouse configuration
  CLICKHOUSE_HOST: z.string().default('localhost'),
  CLICKHOUSE_PORT: z.coerce.number().int().default(8123),
  CLICKHOUSE_DATABASE: z.string().default('devpm_analytics'),
  CLICKHOUSE_USER: z.string().default('default'),
  CLICKHOUSE_PASSWORD: z.string().default(''),

  // Redis configuration
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.coerce.number().int().default(6379),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_DB: z.coerce.number().int().default(0),

  // JWT configuration
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('24h'),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),

  // Email configuration
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_FROM: z.string().email().optional(),

  // Storage configuration
  STORAGE_PROVIDER: z.enum(['local', 's3', 'minio']).default('local'),
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_ACCESS_KEY: z.string().optional(),
  S3_SECRET_KEY: z.string().optional(),
  S3_ENDPOINT: z.string().optional(), // For MinIO

  // Security configuration
  RATE_LIMIT_WINDOW: z.coerce.number().int().default(900000), // 15 minutes
  RATE_LIMIT_MAX: z.coerce.number().int().default(100),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),

  // Logging configuration
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  LOG_PRETTY: z.string().transform(val => val === 'true').default('true'),

  // Feature flags
  ENABLE_SWAGGER: z.string().transform(val => val === 'true').default('true'),
  ENABLE_GRAPHQL: z.string().transform(val => val === 'true').default('true'),
  ENABLE_METRICS: z.string().transform(val => val === 'true').default('true'),
});

/**
 * Parse and validate environment variables
 */
const parseConfig = (): Config => {
  const result = configSchema.safeParse(process.env);
  
  if (!result.success) {
    console.error('❌ Invalid environment configuration:');
    result.error.issues.forEach(issue => {
      console.error(`  • ${issue.path.join('.')}: ${issue.message}`);
    });
    process.exit(1);
  }
  
  return result.data;
};

export type Config = z.infer<typeof configSchema>;

/**
 * Application configuration instance
 */
export const config = parseConfig();

/**
 * Derived configuration values
 */
export const derivedConfig = {
  // Database connection string
  DATABASE_URL: `postgresql://${config.DB_USER}:${config.DB_PASSWORD}@${config.DB_HOST}:${config.DB_PORT}/${config.DB_NAME}${config.DB_SSL ? '?ssl=true' : ''}`,
  
  // ClickHouse connection string
  CLICKHOUSE_URL: `http://${config.CLICKHOUSE_HOST}:${config.CLICKHOUSE_PORT}`,
  
  // Redis connection string
  REDIS_URL: `redis://${config.REDIS_PASSWORD ? `:${config.REDIS_PASSWORD}@` : ''}${config.REDIS_HOST}:${config.REDIS_PORT}/${config.REDIS_DB}`,
  
  // Application metadata
  IS_PRODUCTION: config.NODE_ENV === 'production',
  IS_DEVELOPMENT: config.NODE_ENV === 'development',
  IS_TEST: config.NODE_ENV === 'test',
  
  // CORS origins
  CORS_ORIGINS: config.NODE_ENV === 'production' 
    ? ['https://devpm.example.com', 'https://www.devpm.example.com']
    : ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173'],
};

/**
 * Validates required secrets for production
 */
export const validateProductionSecrets = (): void => {
  if (config.NODE_ENV === 'production') {
    const requiredSecrets = [
      'JWT_SECRET',
      'JWT_REFRESH_SECRET',
      'DB_PASSWORD',
    ];
    
    const missingSecrets = requiredSecrets.filter(secret => {
      const value = process.env[secret];
      return !value || value.length < 8;
    });
    
    if (missingSecrets.length > 0) {
      console.error('❌ Missing required production secrets:', missingSecrets.join(', '));
      process.exit(1);
    }
  }
};

/**
 * Configuration summary for debugging
 */
export const getConfigSummary = (): Record<string, unknown> => {
  return {
    environment: config.NODE_ENV,
    server: `${config.HOST}:${config.PORT}`,
    database: `${config.DB_HOST}:${config.DB_PORT}/${config.DB_NAME}`,
    clickhouse: `${config.CLICKHOUSE_HOST}:${config.CLICKHOUSE_PORT}/${config.CLICKHOUSE_DATABASE}`,
    redis: `${config.REDIS_HOST}:${config.REDIS_PORT}/${config.REDIS_DB}`,
    features: {
      swagger: config.ENABLE_SWAGGER,
      graphql: config.ENABLE_GRAPHQL,
      metrics: config.ENABLE_METRICS,
    },
  };
};