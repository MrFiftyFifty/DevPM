/**
 * @fileoverview Projects table migration
 * @description Creates projects table with template configuration and team management
 */

import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('projects', (table) => {
    // Primary key
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    
    // Core project fields
    table.string('name', 200).notNullable();
    table.text('description').nullable();
    table.string('key', 10).notNullable().unique();
    
    // Project status and priority
    table.enum('status', ['planning', 'active', 'on-hold', 'completed', 'cancelled'])
         .notNullable().defaultTo('planning');
    table.enum('priority', ['low', 'medium', 'high', 'critical'])
         .notNullable().defaultTo('medium');
    
    // Project timeline
    table.timestamp('start_date').nullable();
    table.timestamp('due_date').nullable();
    
    // Project ownership and configuration
    table.uuid('owner_id').notNullable();
    table.jsonb('template').notNullable().defaultTo('{}');
    table.boolean('is_archived').notNullable().defaultTo(false);
    
    // Standard timestamps
    table.timestamps(true, true);
    
    // Foreign key constraints
    table.foreign('owner_id').references('id').inTable('users').onDelete('CASCADE');
    
    // Indexes for performance
    table.index(['owner_id']);
    table.index(['status']);
    table.index(['priority']);
    table.index(['key']);
    table.index(['is_archived']);
    table.index(['created_at']);
    table.index(['start_date']);
    table.index(['due_date']);
  });
  
  // Add comments
  await knex.raw(`
    COMMENT ON TABLE projects IS 'Project definitions with configuration and metadata';
    COMMENT ON COLUMN projects.key IS 'Unique project identifier (e.g., DEVPM, PROJ1)';
    COMMENT ON COLUMN projects.template IS 'JSON configuration for project workflow and settings';
    COMMENT ON COLUMN projects.owner_id IS 'User who owns and has full control over the project';
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('projects');
}