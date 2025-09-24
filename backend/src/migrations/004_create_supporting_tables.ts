/**
 * @fileoverview Supporting tables migration
 * @description Creates comments, activities, time entries, attachments, and project members tables
 */

import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Project members table for team management
  await knex.schema.createTable('project_members', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('project_id').notNullable();
    table.uuid('user_id').notNullable();
    table.enum('role', ['owner', 'admin', 'member', 'viewer']).notNullable().defaultTo('member');
    table.timestamp('joined_at').notNullable().defaultTo(knex.fn.now());
    table.timestamps(true, true);
    
    // Constraints and indexes
    table.foreign('project_id').references('id').inTable('projects').onDelete('CASCADE');
    table.foreign('user_id').references('id').inTable('users').onDelete('CASCADE');
    table.unique(['project_id', 'user_id']);
    table.index(['project_id']);
    table.index(['user_id']);
    table.index(['role']);
  });

  // Comments table for tasks and projects
  await knex.schema.createTable('comments', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.text('content').notNullable();
    table.uuid('author_id').notNullable();
    table.uuid('task_id').nullable();
    table.uuid('project_id').nullable();
    table.uuid('parent_comment_id').nullable();
    table.boolean('is_edited').notNullable().defaultTo(false);
    table.timestamp('edited_at').nullable();
    table.timestamps(true, true);
    
    // Constraints and indexes
    table.foreign('author_id').references('id').inTable('users').onDelete('CASCADE');
    table.foreign('task_id').references('id').inTable('tasks').onDelete('CASCADE');
    table.foreign('project_id').references('id').inTable('projects').onDelete('CASCADE');
    table.foreign('parent_comment_id').references('id').inTable('comments').onDelete('CASCADE');
    table.index(['task_id']);
    table.index(['project_id']);
    table.index(['author_id']);
    table.index(['parent_comment_id']);
    table.index(['created_at']);
    
    // Ensure comment belongs to either task or project
    table.check('(task_id IS NOT NULL) OR (project_id IS NOT NULL)', [], 'comments_entity_check');
  });

  // Activity log for audit trail
  await knex.schema.createTable('activities', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.enum('entity_type', ['user', 'project', 'task', 'comment']).notNullable();
    table.uuid('entity_id').notNullable();
    table.enum('action_type', ['create', 'update', 'delete', 'assign', 'comment', 'status_change']).notNullable();
    table.uuid('actor_id').notNullable();
    table.jsonb('changes').notNullable().defaultTo('{}');
    table.jsonb('metadata').notNullable().defaultTo('{}');
    table.timestamps(true, true);
    
    // Constraints and indexes
    table.foreign('actor_id').references('id').inTable('users').onDelete('CASCADE');
    table.index(['entity_type', 'entity_id']);
    table.index(['actor_id']);
    table.index(['action_type']);
    table.index(['created_at']);
    table.index(['entity_type', 'created_at']);
  });

  // Time entries for time tracking
  await knex.schema.createTable('time_entries', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('user_id').notNullable();
    table.uuid('task_id').notNullable();
    table.string('description', 1000).nullable();
    table.timestamp('start_time').notNullable();
    table.timestamp('end_time').nullable();
    table.integer('duration').nullable(); // Duration in minutes
    table.boolean('is_active').notNullable().defaultTo(false);
    table.timestamps(true, true);
    
    // Constraints and indexes
    table.foreign('user_id').references('id').inTable('users').onDelete('CASCADE');
    table.foreign('task_id').references('id').inTable('tasks').onDelete('CASCADE');
    table.index(['user_id']);
    table.index(['task_id']);
    table.index(['start_time']);
    table.index(['is_active']);
    table.index(['user_id', 'task_id']);
  });

  // Attachments for file management
  await knex.schema.createTable('attachments', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('filename', 255).notNullable();
    table.string('original_name', 255).notNullable();
    table.string('mime_type', 100).notNullable();
    table.bigInteger('size').notNullable();
    table.text('url').notNullable();
    table.uuid('uploader_id').notNullable();
    table.uuid('task_id').nullable();
    table.uuid('project_id').nullable();
    table.uuid('comment_id').nullable();
    table.timestamps(true, true);
    
    // Constraints and indexes
    table.foreign('uploader_id').references('id').inTable('users').onDelete('CASCADE');
    table.foreign('task_id').references('id').inTable('tasks').onDelete('CASCADE');
    table.foreign('project_id').references('id').inTable('projects').onDelete('CASCADE');
    table.foreign('comment_id').references('id').inTable('comments').onDelete('CASCADE');
    table.index(['uploader_id']);
    table.index(['task_id']);
    table.index(['project_id']);
    table.index(['comment_id']);
    table.index(['created_at']);
    
    // Ensure attachment belongs to at least one entity
    table.check('(task_id IS NOT NULL) OR (project_id IS NOT NULL) OR (comment_id IS NOT NULL)', [], 'attachments_entity_check');
  });

  // Add table comments
  await knex.raw(`
    COMMENT ON TABLE project_members IS 'Project team membership with role-based permissions';
    COMMENT ON TABLE comments IS 'Comments and discussions on tasks and projects';
    COMMENT ON TABLE activities IS 'Audit log of all system activities and changes';
    COMMENT ON TABLE time_entries IS 'Time tracking entries for tasks';
    COMMENT ON TABLE attachments IS 'File attachments linked to various entities';
    
    COMMENT ON COLUMN activities.changes IS 'JSON object showing field changes with from/to values';
    COMMENT ON COLUMN activities.metadata IS 'Additional context about the activity';
    COMMENT ON COLUMN time_entries.duration IS 'Duration in minutes, calculated from start/end times';
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('attachments');
  await knex.schema.dropTableIfExists('time_entries');
  await knex.schema.dropTableIfExists('activities');
  await knex.schema.dropTableIfExists('comments');
  await knex.schema.dropTableIfExists('project_members');
}