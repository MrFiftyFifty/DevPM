/**
 * @fileoverview Tasks table migration
 * @description Creates comprehensive task management system with dependencies and workflow
 */

import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('tasks', (table) => {
    // Primary key
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    
    // Core task fields
    table.string('title', 500).notNullable();
    table.text('description').nullable();
    
    // Project and hierarchy relationships
    table.uuid('project_id').notNullable();
    table.uuid('parent_task_id').nullable();
    
    // Task assignment
    table.uuid('assignee_id').nullable();
    table.uuid('reporter_id').notNullable();
    
    // Task classification
    table.enum('status', ['backlog', 'todo', 'in-progress', 'review', 'done', 'cancelled'])
         .notNullable().defaultTo('backlog');
    table.enum('priority', ['lowest', 'low', 'medium', 'high', 'highest'])
         .notNullable().defaultTo('medium');
    table.enum('type', ['story', 'bug', 'task', 'epic', 'subtask'])
         .notNullable().defaultTo('task');
    
    // Task metadata
    table.jsonb('labels').notNullable().defaultTo('[]');
    table.integer('estimation').nullable();
    table.integer('time_spent').notNullable().defaultTo(0);
    table.timestamp('due_date').nullable();
    table.integer('board_position').notNullable().defaultTo(0);
    
    // Task dependencies and custom fields
    table.jsonb('dependencies').notNullable().defaultTo('[]');
    table.jsonb('custom_fields').notNullable().defaultTo('{}');
    
    // Standard timestamps
    table.timestamps(true, true);
    
    // Foreign key constraints
    table.foreign('project_id').references('id').inTable('projects').onDelete('CASCADE');
    table.foreign('parent_task_id').references('id').inTable('tasks').onDelete('CASCADE');
    table.foreign('assignee_id').references('id').inTable('users').onDelete('SET NULL');
    table.foreign('reporter_id').references('id').inTable('users').onDelete('CASCADE');
    
    // Indexes for performance optimization
    table.index(['project_id']);
    table.index(['assignee_id']);
    table.index(['reporter_id']);
    table.index(['parent_task_id']);
    table.index(['status']);
    table.index(['priority']);
    table.index(['type']);
    table.index(['due_date']);
    table.index(['created_at']);
    table.index(['board_position']);
    
    // Composite indexes for common queries
    table.index(['project_id', 'status']);
    table.index(['project_id', 'assignee_id']);
    table.index(['assignee_id', 'status']);
  });
  
  // Add comments for documentation
  await knex.raw(`
    COMMENT ON TABLE tasks IS 'Task management with hierarchy, dependencies, and workflow states';
    COMMENT ON COLUMN tasks.parent_task_id IS 'Parent task ID for subtask relationships';
    COMMENT ON COLUMN tasks.board_position IS 'Position in kanban board for drag-and-drop ordering';
    COMMENT ON COLUMN tasks.dependencies IS 'Array of task IDs that must be completed before this task';
    COMMENT ON COLUMN tasks.labels IS 'Array of string labels for categorization';
    COMMENT ON COLUMN tasks.custom_fields IS 'JSON object for project-specific custom fields';
    COMMENT ON COLUMN tasks.time_spent IS 'Time spent in minutes';
    COMMENT ON COLUMN tasks.estimation IS 'Estimated effort in story points or hours';
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('tasks');
}