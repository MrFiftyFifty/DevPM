/**
 * @fileoverview Database connection management
 * @description PostgreSQL connection setup with pg-promise and connection pooling
 */

import pgPromise from 'pg-promise';
import type { IDatabase, IMain } from 'pg-promise';
import { Service } from 'typedi';

import { config } from './config';
import { logger } from '@/utils/logger';

/**
 * Database interface type
 */
export type DatabaseConnection = IDatabase<Record<string, never>>;

/**
 * Database service for managing PostgreSQL connections
 */
@Service()
export class DatabaseService {
  private static instance: DatabaseService;
  private pgp: IMain;
  private db: DatabaseConnection;

  constructor() {
    this.initializeDatabase();
  }

  /**
   * Initialize pg-promise with configuration
   */
  private initializeDatabase(): void {
    // Configure pg-promise initialization options
    const initOptions: pgPromise.IInitOptions = {
      // Query event handler for logging
      query: (e) => {
        if (config.NODE_ENV === 'development') {
          logger.debug('Executing query:', {
            query: e.query,
            params: e.params,
            duration: e.duration,
          });
        }
      },

      // Error event handler
      error: (error, e) => {
        logger.error('Database query error:', {
          error: error.message,
          query: e.query,
          params: e.params,
        });
      },

      // Connection event handlers
      connect: (client) => {
        logger.debug('Connected to database:', {
          host: client.host,
          port: client.port,
          database: client.database,
        });
      },

      disconnect: (client) => {
        logger.debug('Disconnected from database:', {
          host: client.host,
          port: client.port,
        });
      },

      // Transaction mode
      promiseLib: Promise,
    };

    // Initialize pg-promise
    this.pgp = pgPromise(initOptions);

    // Database connection configuration
    const connectionConfig = {
      host: config.DB_HOST,
      port: config.DB_PORT,
      database: config.DB_NAME,
      user: config.DB_USER,
      password: config.DB_PASSWORD,
      ssl: config.DB_SSL ? { rejectUnauthorized: false } : false,
      
      // Connection pool configuration
      poolSize: config.NODE_ENV === 'production' ? 20 : 10,
      poolIdleTimeout: 30000,
      poolLog: config.NODE_ENV === 'development',
      
      // Query timeout
      query_timeout: 30000,
      
      // Connection timeout
      connectionTimeoutMillis: 10000,
      
      // Keep alive
      keepAlive: true,
      keepAliveInitialDelayMillis: 0,
    };

    // Create database instance
    this.db = this.pgp(connectionConfig);
    
    // Add custom query methods
    this.addCustomMethods();
  }

  /**
   * Add custom query methods to the database instance
   */
  private addCustomMethods(): void {
    // Add pagination helper
    this.db.query.paginate = async function<T>(
      query: string,
      params: unknown[],
      page: number = 1,
      limit: number = 20
    ): Promise<{ data: T[]; total: number; page: number; limit: number }> {
      const offset = (page - 1) * limit;
      
      // Get total count
      const countQuery = `SELECT COUNT(*) as total FROM (${query}) as count_query`;
      const countResult = await this.one(countQuery, params);
      const total = parseInt(countResult.total);
      
      // Get paginated data
      const dataQuery = `${query} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
      const data = await this.any(dataQuery, [...params, limit, offset]);
      
      return {
        data,
        total,
        page,
        limit,
      };
    }.bind(this.db);
  }

  /**
   * Get the database instance
   */
  public getDatabase(): DatabaseConnection {
    return this.db;
  }

  /**
   * Test database connection
   */
  public async testConnection(): Promise<boolean> {
    try {
      await this.db.one('SELECT NOW() as timestamp, version() as version');
      logger.info('✅ Database connection successful');
      return true;
    } catch (error) {
      logger.error('❌ Database connection failed:', error);
      return false;
    }
  }

  /**
   * Get connection pool status
   */
  public getPoolStatus(): Record<string, unknown> {
    return {
      totalConnections: this.db.$pool.totalCount,
      idleConnections: this.db.$pool.idleCount,
      waitingClients: this.db.$pool.waitingCount,
    };
  }

  /**
   * Execute a transaction
   */
  public async transaction<T>(
    callback: (tx: DatabaseConnection) => Promise<T>
  ): Promise<T> {
    return this.db.tx(async (tx) => {
      logger.debug('Starting database transaction');
      try {
        const result = await callback(tx);
        logger.debug('Transaction completed successfully');
        return result;
      } catch (error) {
        logger.error('Transaction failed, rolling back:', error);
        throw error;
      }
    });
  }

  /**
   * Close database connection
   */
  public async closeConnection(): Promise<void> {
    if (this.db && this.db.$pool) {
      await this.db.$pool.end();
      logger.info('Database connection pool closed');
    }
  }

  /**
   * Get singleton instance
   */
  public static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }
}

/**
 * Database instance for injection
 */
export const databaseService = DatabaseService.getInstance();
export const db = databaseService.getDatabase();