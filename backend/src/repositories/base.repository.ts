/**
 * @fileoverview Abstract base repository implementing common CRUD patterns
 * @description Generic repository with pagination, filtering, and transaction support
 */

import type { DatabaseConnection } from '@/config/database';
import { db } from '@/config/database';
import { logger } from '@/utils/logger';
import type { Pagination } from '@/models/schemas';
import { omit, pick, isEmpty } from 'lodash';

/**
 * Base filter interface for repository queries
 */
export interface BaseFilter {
  id?: string;
  ids?: string[];
  createdAt?: {
    gte?: Date;
    lte?: Date;
  };
  updatedAt?: {
    gte?: Date;
    lte?: Date;
  };
  [key: string]: unknown;
}

/**
 * Repository query options
 */
export interface QueryOptions {
  transaction?: DatabaseConnection;
  include?: string[];
  exclude?: string[];
  orderBy?: string;
  orderDirection?: 'ASC' | 'DESC';
}

/**
 * Paginated result interface
 */
export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

/**
 * Abstract base repository class
 */
export abstract class BaseRepository<T extends Record<string, unknown>, TCreate, TUpdate> {
  protected db: DatabaseConnection;
  protected tableName: string;
  protected primaryKey: string = 'id';
  protected timestamps: boolean = true;
  protected softDeletes: boolean = false;

  constructor(tableName: string, options?: {
    primaryKey?: string;
    timestamps?: boolean;
    softDeletes?: boolean;
  }) {
    this.db = db;
    this.tableName = tableName;
    this.primaryKey = options?.primaryKey ?? 'id';
    this.timestamps = options?.timestamps ?? true;
    this.softDeletes = options?.softDeletes ?? false;
  }

  /**
   * Find all records with optional filtering and pagination
   */
  public async findAll(
    filter: BaseFilter = {},
    pagination?: Pagination,
    options: QueryOptions = {}
  ): Promise<PaginatedResult<T>> {
    const database = options.transaction || this.db;
    
    try {
      const whereClause = this.buildWhereClause(filter);
      const orderClause = this.buildOrderClause(options);
      const selectColumns = this.buildSelectClause(options);
      
      const baseQuery = `
        SELECT ${selectColumns}
        FROM ${this.tableName}
        ${whereClause}
        ${orderClause}
      `;

      if (pagination) {
        const offset = (pagination.page - 1) * pagination.limit;
        
        // Get total count
        const countQuery = `
          SELECT COUNT(*) as total
          FROM ${this.tableName}
          ${whereClause}
        `;
        const countResult = await database.one(countQuery, this.getFilterParams(filter));
        const total = parseInt(countResult.total);
        
        // Get paginated data
        const dataQuery = `${baseQuery} LIMIT $${this.getFilterParams(filter).length + 1} OFFSET $${this.getFilterParams(filter).length + 2}`;
        const data = await database.any(dataQuery, [
          ...this.getFilterParams(filter),
          pagination.limit,
          offset,
        ]);
        
        return {
          data,
          total,
          page: pagination.page,
          limit: pagination.limit,
          totalPages: Math.ceil(total / pagination.limit),
          hasNextPage: offset + pagination.limit < total,
          hasPreviousPage: pagination.page > 1,
        };
      } else {
        const data = await database.any(baseQuery, this.getFilterParams(filter));
        return {
          data,
          total: data.length,
          page: 1,
          limit: data.length,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        };
      }
    } catch (error) {
      logger.error(`Error finding records in ${this.tableName}:`, error);
      throw error;
    }
  }

  /**
   * Find a single record by ID
   */
  public async findById(id: string, options: QueryOptions = {}): Promise<T | null> {
    const database = options.transaction || this.db;
    const selectColumns = this.buildSelectClause(options);
    
    try {
      const query = `
        SELECT ${selectColumns}
        FROM ${this.tableName}
        WHERE ${this.primaryKey} = $1
        ${this.softDeletes ? 'AND deleted_at IS NULL' : ''}
      `;
      
      return await database.oneOrNone(query, [id]);
    } catch (error) {
      logger.error(`Error finding record by ID in ${this.tableName}:`, error);
      throw error;
    }
  }

  /**
   * Find a single record by filter
   */
  public async findOne(filter: BaseFilter, options: QueryOptions = {}): Promise<T | null> {
    const database = options.transaction || this.db;
    const whereClause = this.buildWhereClause(filter);
    const selectColumns = this.buildSelectClause(options);
    
    try {
      const query = `
        SELECT ${selectColumns}
        FROM ${this.tableName}
        ${whereClause}
        LIMIT 1
      `;
      
      return await database.oneOrNone(query, this.getFilterParams(filter));
    } catch (error) {
      logger.error(`Error finding one record in ${this.tableName}:`, error);
      throw error;
    }
  }

  /**
   * Create a new record
   */
  public async create(data: TCreate, options: QueryOptions = {}): Promise<T> {
    const database = options.transaction || this.db;
    
    try {
      const createData = this.prepareCreateData(data);
      const columns = Object.keys(createData);
      const values = Object.values(createData);
      const placeholders = values.map((_, index) => `$${index + 1}`).join(', ');
      
      const query = `
        INSERT INTO ${this.tableName} (${columns.join(', ')})
        VALUES (${placeholders})
        RETURNING *
      `;
      
      const result = await database.one(query, values);
      logger.debug(`Created record in ${this.tableName}:`, { id: result[this.primaryKey] });
      
      return result;
    } catch (error) {
      logger.error(`Error creating record in ${this.tableName}:`, error);
      throw error;
    }
  }

  /**
   * Update a record by ID
   */
  public async updateById(id: string, data: TUpdate, options: QueryOptions = {}): Promise<T | null> {
    const database = options.transaction || this.db;
    
    try {
      const updateData = this.prepareUpdateData(data);
      
      if (isEmpty(updateData)) {
        return await this.findById(id, options);
      }
      
      const columns = Object.keys(updateData);
      const values = Object.values(updateData);
      const setClause = columns.map((col, index) => `${col} = $${index + 2}`).join(', ');
      
      const query = `
        UPDATE ${this.tableName}
        SET ${setClause}
        WHERE ${this.primaryKey} = $1
        ${this.softDeletes ? 'AND deleted_at IS NULL' : ''}
        RETURNING *
      `;
      
      const result = await database.oneOrNone(query, [id, ...values]);
      if (result) {
        logger.debug(`Updated record in ${this.tableName}:`, { id });
      }
      
      return result;
    } catch (error) {
      logger.error(`Error updating record in ${this.tableName}:`, error);
      throw error;
    }
  }

  /**
   * Delete a record by ID (soft delete if enabled)
   */
  public async deleteById(id: string, options: QueryOptions = {}): Promise<boolean> {
    const database = options.transaction || this.db;
    
    try {
      let query: string;
      let params: unknown[];
      
      if (this.softDeletes) {
        query = `
          UPDATE ${this.tableName}
          SET deleted_at = NOW()
          WHERE ${this.primaryKey} = $1 AND deleted_at IS NULL
        `;
        params = [id];
      } else {
        query = `
          DELETE FROM ${this.tableName}
          WHERE ${this.primaryKey} = $1
        `;
        params = [id];
      }
      
      const result = await database.result(query, params);
      const deleted = result.rowCount > 0;
      
      if (deleted) {
        logger.debug(`Deleted record in ${this.tableName}:`, { id });
      }
      
      return deleted;
    } catch (error) {
      logger.error(`Error deleting record in ${this.tableName}:`, error);
      throw error;
    }
  }

  /**
   * Check if a record exists by ID
   */
  public async existsById(id: string, options: QueryOptions = {}): Promise<boolean> {
    const database = options.transaction || this.db;
    
    try {
      const query = `
        SELECT 1
        FROM ${this.tableName}
        WHERE ${this.primaryKey} = $1
        ${this.softDeletes ? 'AND deleted_at IS NULL' : ''}
        LIMIT 1
      `;
      
      const result = await database.oneOrNone(query, [id]);
      return result !== null;
    } catch (error) {
      logger.error(`Error checking existence in ${this.tableName}:`, error);
      throw error;
    }
  }

  /**
   * Get count of records matching filter
   */
  public async count(filter: BaseFilter = {}, options: QueryOptions = {}): Promise<number> {
    const database = options.transaction || this.db;
    const whereClause = this.buildWhereClause(filter);
    
    try {
      const query = `
        SELECT COUNT(*) as total
        FROM ${this.tableName}
        ${whereClause}
      `;
      
      const result = await database.one(query, this.getFilterParams(filter));
      return parseInt(result.total);
    } catch (error) {
      logger.error(`Error counting records in ${this.tableName}:`, error);
      throw error;
    }
  }

  /**
   * Build WHERE clause from filter object
   */
  protected buildWhereClause(filter: BaseFilter): string {
    const conditions: string[] = [];
    let paramIndex = 1;
    
    if (this.softDeletes) {
      conditions.push('deleted_at IS NULL');
    }
    
    Object.keys(filter).forEach((key) => {
      const value = filter[key];
      
      if (value === undefined || value === null) {
        return;
      }
      
      if (key === 'id' && typeof value === 'string') {
        conditions.push(`${this.primaryKey} = $${paramIndex++}`);
      } else if (key === 'ids' && Array.isArray(value)) {
        const placeholders = value.map(() => `$${paramIndex++}`).join(', ');
        conditions.push(`${this.primaryKey} IN (${placeholders})`);
      } else if (key === 'createdAt' && typeof value === 'object' && value !== null) {
        const dateFilter = value as { gte?: Date; lte?: Date };
        if (dateFilter.gte) {
          conditions.push(`created_at >= $${paramIndex++}`);
        }
        if (dateFilter.lte) {
          conditions.push(`created_at <= $${paramIndex++}`);
        }
      } else if (key === 'updatedAt' && typeof value === 'object' && value !== null) {
        const dateFilter = value as { gte?: Date; lte?: Date };
        if (dateFilter.gte) {
          conditions.push(`updated_at >= $${paramIndex++}`);
        }
        if (dateFilter.lte) {
          conditions.push(`updated_at <= $${paramIndex++}`);
        }
      } else if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        conditions.push(`${key} = $${paramIndex++}`);
      }
    });
    
    return conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  }

  /**
   * Get filter parameters array
   */
  protected getFilterParams(filter: BaseFilter): unknown[] {
    const params: unknown[] = [];
    
    Object.keys(filter).forEach((key) => {
      const value = filter[key];
      
      if (value === undefined || value === null) {
        return;
      }
      
      if (key === 'id' && typeof value === 'string') {
        params.push(value);
      } else if (key === 'ids' && Array.isArray(value)) {
        params.push(...value);
      } else if (key === 'createdAt' && typeof value === 'object' && value !== null) {
        const dateFilter = value as { gte?: Date; lte?: Date };
        if (dateFilter.gte) params.push(dateFilter.gte);
        if (dateFilter.lte) params.push(dateFilter.lte);
      } else if (key === 'updatedAt' && typeof value === 'object' && value !== null) {
        const dateFilter = value as { gte?: Date; lte?: Date };
        if (dateFilter.gte) params.push(dateFilter.gte);
        if (dateFilter.lte) params.push(dateFilter.lte);
      } else if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        params.push(value);
      }
    });
    
    return params;
  }

  /**
   * Build SELECT clause with column inclusion/exclusion
   */
  protected buildSelectClause(options: QueryOptions): string {
    if (options.include && options.include.length > 0) {
      return options.include.join(', ');
    }
    
    if (options.exclude && options.exclude.length > 0) {
      return `* EXCEPT (${options.exclude.join(', ')})`;
    }
    
    return '*';
  }

  /**
   * Build ORDER BY clause
   */
  protected buildOrderClause(options: QueryOptions): string {
    const orderBy = options.orderBy || (this.timestamps ? 'created_at' : this.primaryKey);
    const direction = options.orderDirection || 'DESC';
    
    return `ORDER BY ${orderBy} ${direction}`;
  }

  /**
   * Prepare data for creation (add timestamps, etc.)
   */
  protected prepareCreateData(data: TCreate): Record<string, unknown> {
    const createData = { ...data as Record<string, unknown> };
    
    if (this.timestamps) {
      createData.created_at = new Date();
      createData.updated_at = new Date();
    }
    
    return createData;
  }

  /**
   * Prepare data for updates (add updated timestamp, remove readonly fields)
   */
  protected prepareUpdateData(data: TUpdate): Record<string, unknown> {
    const updateData = { ...data as Record<string, unknown> };
    
    // Remove readonly fields
    const readonlyFields = [this.primaryKey, 'created_at'];
    readonlyFields.forEach(field => {
      delete updateData[field];
    });
    
    if (this.timestamps) {
      updateData.updated_at = new Date();
    }
    
    // Remove undefined values
    Object.keys(updateData).forEach(key => {
      if (updateData[key] === undefined) {
        delete updateData[key];
      }
    });
    
    return updateData;
  }
}