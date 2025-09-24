/**
 * @fileoverview Zod schemas for all database entities with type inference
 * @description Comprehensive schema definitions following PostgreSQL design patterns
 */

import { z } from 'zod';

// =============================================================================
// Base Schemas
// =============================================================================

/**
 * Common timestamp fields for all entities
 */
export const TimestampSchema = z.object({
  createdAt: z.date().default(() => new Date()),
  updatedAt: z.date().default(() => new Date()),
});

/**
 * UUID field validation
 */
export const UuidSchema = z.string().uuid();

/**
 * Pagination parameters schema
 */
export const PaginationSchema = z.object({
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

// =============================================================================
// User Management Schemas
// =============================================================================

/**
 * User role enumeration
 */
export const UserRoleSchema = z.enum(['admin', 'manager', 'developer', 'viewer']);

/**
 * User status enumeration
 */
export const UserStatusSchema = z.enum(['active', 'inactive', 'suspended', 'pending']);

/**
 * Complete user schema with all fields
 */
export const UserSchema = z.object({
  id: UuidSchema,
  email: z.string().email().max(255),
  username: z.string().min(3).max(50).regex(/^[a-zA-Z0-9_-]+$/),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  passwordHash: z.string(),
  role: UserRoleSchema.default('developer'),
  status: UserStatusSchema.default('active'),
  avatar: z.string().url().nullable().optional(),
  bio: z.string().max(500).nullable().optional(),
  timezone: z.string().default('UTC'),
  preferences: z.record(z.any()).default({}),
  lastLoginAt: z.date().nullable().optional(),
  emailVerifiedAt: z.date().nullable().optional(),
  ...TimestampSchema.shape,
});

/**
 * User creation input schema
 */
export const CreateUserSchema = UserSchema.pick({
  email: true,
  username: true,
  firstName: true,
  lastName: true,
  role: true,
  bio: true,
  timezone: true,
}).extend({
  password: z.string().min(8).max(128)
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 
           'Password must contain uppercase, lowercase, number, and special character'),
});

/**
 * User update input schema
 */
export const UpdateUserSchema = CreateUserSchema.partial().omit({ password: true });

/**
 * User authentication schemas
 */
export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const PasswordResetSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(8).max(128),
});

// =============================================================================
// Project Management Schemas
// =============================================================================

/**
 * Project status enumeration
 */
export const ProjectStatusSchema = z.enum(['planning', 'active', 'on-hold', 'completed', 'cancelled']);

/**
 * Project priority enumeration
 */
export const ProjectPrioritySchema = z.enum(['low', 'medium', 'high', 'critical']);

/**
 * Project template configuration schema
 */
export const ProjectTemplateSchema = z.object({
  defaultColumns: z.array(z.string()).default(['backlog', 'in-progress', 'review', 'done']),
  defaultLabels: z.array(z.object({
    name: z.string(),
    color: z.string().regex(/^#[0-9A-F]{6}$/i),
  })).default([]),
  workflowRules: z.record(z.array(z.string())).default({}),
  estimationUnit: z.enum(['hours', 'points', 'days']).default('points'),
});

/**
 * Complete project schema
 */
export const ProjectSchema = z.object({
  id: UuidSchema,
  name: z.string().min(1).max(200),
  description: z.string().max(2000).nullable().optional(),
  key: z.string().min(2).max(10).regex(/^[A-Z][A-Z0-9]*$/),
  status: ProjectStatusSchema.default('planning'),
  priority: ProjectPrioritySchema.default('medium'),
  startDate: z.date().nullable().optional(),
  dueDate: z.date().nullable().optional(),
  ownerId: UuidSchema,
  template: ProjectTemplateSchema.default({}),
  isArchived: z.boolean().default(false),
  ...TimestampSchema.shape,
});

/**
 * Project creation schema
 */
export const CreateProjectSchema = ProjectSchema.pick({
  name: true,
  description: true,
  key: true,
  status: true,
  priority: true,
  startDate: true,
  dueDate: true,
  template: true,
});

/**
 * Project team member schema
 */
export const ProjectMemberSchema = z.object({
  id: UuidSchema,
  projectId: UuidSchema,
  userId: UuidSchema,
  role: z.enum(['owner', 'admin', 'member', 'viewer']).default('member'),
  joinedAt: z.date().default(() => new Date()),
  ...TimestampSchema.shape,
});

// =============================================================================
// Task Management Schemas
// =============================================================================

/**
 * Task status enumeration
 */
export const TaskStatusSchema = z.enum(['backlog', 'todo', 'in-progress', 'review', 'done', 'cancelled']);

/**
 * Task priority enumeration  
 */
export const TaskPrioritySchema = z.enum(['lowest', 'low', 'medium', 'high', 'highest']);

/**
 * Task type enumeration
 */
export const TaskTypeSchema = z.enum(['story', 'bug', 'task', 'epic', 'subtask']);

/**
 * Complete task schema
 */
export const TaskSchema = z.object({
  id: UuidSchema,
  title: z.string().min(1).max(500),
  description: z.string().max(10000).nullable().optional(),
  projectId: UuidSchema,
  parentTaskId: UuidSchema.nullable().optional(),
  assigneeId: UuidSchema.nullable().optional(),
  reporterId: UuidSchema,
  status: TaskStatusSchema.default('backlog'),
  priority: TaskPrioritySchema.default('medium'),
  type: TaskTypeSchema.default('task'),
  labels: z.array(z.string()).default([]),
  estimation: z.number().min(0).nullable().optional(),
  timeSpent: z.number().min(0).default(0),
  dueDate: z.date().nullable().optional(),
  boardPosition: z.number().default(0),
  dependencies: z.array(UuidSchema).default([]),
  customFields: z.record(z.any()).default({}),
  ...TimestampSchema.shape,
});

/**
 * Task creation schema
 */
export const CreateTaskSchema = TaskSchema.pick({
  title: true,
  description: true,
  projectId: true,
  parentTaskId: true,
  assigneeId: true,
  priority: true,
  type: true,
  labels: true,
  estimation: true,
  dueDate: true,
  dependencies: true,
  customFields: true,
});

/**
 * Task update schema
 */
export const UpdateTaskSchema = CreateTaskSchema.partial().extend({
  status: TaskStatusSchema.optional(),
  boardPosition: z.number().optional(),
  timeSpent: z.number().min(0).optional(),
});

// =============================================================================
// Comment and Activity Schemas
// =============================================================================

/**
 * Comment schema for tasks and projects
 */
export const CommentSchema = z.object({
  id: UuidSchema,
  content: z.string().min(1).max(5000),
  authorId: UuidSchema,
  taskId: UuidSchema.nullable().optional(),
  projectId: UuidSchema.nullable().optional(),
  parentCommentId: UuidSchema.nullable().optional(),
  isEdited: z.boolean().default(false),
  editedAt: z.date().nullable().optional(),
  ...TimestampSchema.shape,
});

/**
 * Activity log schema for audit trail
 */
export const ActivitySchema = z.object({
  id: UuidSchema,
  entityType: z.enum(['user', 'project', 'task', 'comment']),
  entityId: UuidSchema,
  actionType: z.enum(['create', 'update', 'delete', 'assign', 'comment', 'status_change']),
  actorId: UuidSchema,
  changes: z.record(z.object({
    from: z.any().nullable(),
    to: z.any().nullable(),
  })).default({}),
  metadata: z.record(z.any()).default({}),
  ...TimestampSchema.shape,
});

// =============================================================================
// Time Tracking Schemas
// =============================================================================

/**
 * Time entry schema for time tracking
 */
export const TimeEntrySchema = z.object({
  id: UuidSchema,
  userId: UuidSchema,
  taskId: UuidSchema,
  description: z.string().max(1000).nullable().optional(),
  startTime: z.date(),
  endTime: z.date().nullable().optional(),
  duration: z.number().min(0).nullable().optional(),
  isActive: z.boolean().default(false),
  ...TimestampSchema.shape,
});

// =============================================================================
// File Attachment Schemas
// =============================================================================

/**
 * File attachment schema
 */
export const AttachmentSchema = z.object({
  id: UuidSchema,
  filename: z.string().min(1).max(255),
  originalName: z.string().min(1).max(255),
  mimeType: z.string().max(100),
  size: z.number().min(0),
  url: z.string().url(),
  uploaderId: UuidSchema,
  taskId: UuidSchema.nullable().optional(),
  projectId: UuidSchema.nullable().optional(),
  commentId: UuidSchema.nullable().optional(),
  ...TimestampSchema.shape,
});

// =============================================================================
// ClickHouse Analytics Schemas
// =============================================================================

/**
 * User event schema for ClickHouse analytics
 */
export const UserEventSchema = z.object({
  timestamp: z.date(),
  userId: UuidSchema.nullable(),
  sessionId: z.string(),
  eventType: z.string(),
  entityType: z.string().nullable(),
  entityId: UuidSchema.nullable(),
  properties: z.record(z.any()).default({}),
  userAgent: z.string().nullable(),
  ipAddress: z.string().nullable(),
  projectId: UuidSchema.nullable(),
});

/**
 * Performance metrics schema for monitoring
 */
export const MetricsSchema = z.object({
  timestamp: z.date(),
  metricName: z.string(),
  metricValue: z.number(),
  tags: z.record(z.string()).default({}),
  projectId: UuidSchema.nullable(),
  userId: UuidSchema.nullable(),
});

// =============================================================================
// Type Exports
// =============================================================================

// Infer TypeScript types from Zod schemas
export type User = z.infer<typeof UserSchema>;
export type CreateUser = z.infer<typeof CreateUserSchema>;
export type UpdateUser = z.infer<typeof UpdateUserSchema>;
export type Login = z.infer<typeof LoginSchema>;
export type PasswordReset = z.infer<typeof PasswordResetSchema>;

export type Project = z.infer<typeof ProjectSchema>;
export type CreateProject = z.infer<typeof CreateProjectSchema>;
export type ProjectMember = z.infer<typeof ProjectMemberSchema>;
export type ProjectTemplate = z.infer<typeof ProjectTemplateSchema>;

export type Task = z.infer<typeof TaskSchema>;
export type CreateTask = z.infer<typeof CreateTaskSchema>;
export type UpdateTask = z.infer<typeof UpdateTaskSchema>;

export type Comment = z.infer<typeof CommentSchema>;
export type Activity = z.infer<typeof ActivitySchema>;
export type TimeEntry = z.infer<typeof TimeEntrySchema>;
export type Attachment = z.infer<typeof AttachmentSchema>;

export type UserEvent = z.infer<typeof UserEventSchema>;
export type Metrics = z.infer<typeof MetricsSchema>;
export type Pagination = z.infer<typeof PaginationSchema>;

// Enum type exports
export type UserRole = z.infer<typeof UserRoleSchema>;
export type UserStatus = z.infer<typeof UserStatusSchema>;
export type ProjectStatus = z.infer<typeof ProjectStatusSchema>;
export type ProjectPriority = z.infer<typeof ProjectPrioritySchema>;
export type TaskStatus = z.infer<typeof TaskStatusSchema>;
export type TaskPriority = z.infer<typeof TaskPrioritySchema>;
export type TaskType = z.infer<typeof TaskTypeSchema>;