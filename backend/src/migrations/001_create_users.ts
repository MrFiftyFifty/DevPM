/**
 * @fileoverview Initial users table migration
 * @description Creates users table with all required fields and indexes
 */

import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('users', (table) => {
    // Primary key
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    
    // Core user fields
    table.string('email', 255).notNullable().unique();
    table.string('username', 50).notNullable().unique();
    table.string('first_name', 100).notNullable();
    table.string('last_name', 100).notNullable();
    table.string('password_hash', 255).notNullable();
    
    // User metadata
    table.enum('role', ['admin', 'manager', 'developer', 'viewer']).notNullable().defaultTo('developer');
    table.enum('status', ['active', 'inactive', 'suspended', 'pending']).notNullable().defaultTo('active');
    table.text('avatar').nullable();
    table.text('bio').nullable();
    table.string('timezone', 50).notNullable().defaultTo('UTC');
    table.jsonb('preferences').notNullable().defaultTo('{}');
    
    // Tracking timestamps
    table.timestamp('last_login_at').nullable();
    table.timestamp('email_verified_at').nullable();
    table.timestamps(true, true);
    
    // Indexes for performance
    table.index(['email']);
    table.index(['username']);
    table.index(['role']);
    table.index(['status']);
    table.index(['created_at']);
  });
  
  // Add comments for documentation
  await knex.raw(`
    COMMENT ON TABLE users IS 'System users with authentication and profile information';
    COMMENT ON COLUMN users.id IS 'Primary key UUID';
    COMMENT ON COLUMN users.email IS 'Unique user email address';
    COMMENT ON COLUMN users.username IS 'Unique username for display and mentions';
    COMMENT ON COLUMN users.password_hash IS 'Bcrypt hashed password';
    COMMENT ON COLUMN users.role IS 'User permission level in the system';
    COMMENT ON COLUMN users.preferences IS 'JSON object storing user preferences';
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('users');
}