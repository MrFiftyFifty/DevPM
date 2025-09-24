/**
 * @fileoverview Knex database configuration for all environments
 * @description PostgreSQL connection settings with migration and seed paths
 */

import type { Knex } from 'knex';
import { join } from 'path';

const config: { [key: string]: Knex.Config } = {
  development: {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      user: process.env.DB_USER || 'devpm_user',
      password: process.env.DB_PASSWORD || 'devpm_password',
      database: process.env.DB_NAME || 'devpm_dev',
    },
    pool: {
      min: 2,
      max: 10,
    },
    migrations: {
      directory: join(__dirname, 'src', 'migrations'),
      tableName: 'knex_migrations',
      extension: 'ts',
    },
    seeds: {
      directory: join(__dirname, 'src', 'seeds'),
      extension: 'ts',
    },
    debug: process.env.NODE_ENV === 'development',
  },

  test: {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      user: process.env.DB_USER || 'devpm_user',
      password: process.env.DB_PASSWORD || 'devpm_password',
      database: process.env.DB_NAME || 'devpm_test',
    },
    pool: {
      min: 1,
      max: 5,
    },
    migrations: {
      directory: join(__dirname, 'src', 'migrations'),
      tableName: 'knex_migrations',
      extension: 'ts',
    },
    seeds: {
      directory: join(__dirname, 'src', 'seeds'),
      extension: 'ts',
    },
  },

  staging: {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '5432'),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
    },
    pool: {
      min: 5,
      max: 20,
    },
    migrations: {
      directory: join(__dirname, 'dist', 'migrations'),
      tableName: 'knex_migrations',
    },
    seeds: {
      directory: join(__dirname, 'dist', 'seeds'),
    },
  },

  production: {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '5432'),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      ssl: { rejectUnauthorized: false },
    },
    pool: {
      min: 10,
      max: 50,
    },
    migrations: {
      directory: join(__dirname, 'dist', 'migrations'),
      tableName: 'knex_migrations',
    },
    seeds: {
      directory: join(__dirname, 'dist', 'seeds'),
    },
    acquireConnectionTimeout: 60000,
    createTimeoutMillis: 30000,
    destroyTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
    reapIntervalMillis: 1000,
  },
};

export default config;