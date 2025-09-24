-- ClickHouse Schema for DevPM Analytics
-- Purpose: Time-series data, events, and metrics for analytics dashboard

-- Database setup
CREATE DATABASE IF NOT EXISTS devpm_analytics;

-- User events table for behavioral analytics
CREATE TABLE IF NOT EXISTS devpm_analytics.user_events
(
    `timestamp` DateTime64(3),
    `user_id` Nullable(String),
    `session_id` String,
    `event_type` LowCardinality(String),
    `entity_type` Nullable(LowCardinality(String)),
    `entity_id` Nullable(String),
    `properties` String DEFAULT '{}', -- JSON string
    `user_agent` Nullable(String),
    `ip_address` Nullable(String),
    `project_id` Nullable(String)
)
ENGINE = MergeTree()
PARTITION BY toYYYYMM(timestamp)
ORDER BY (event_type, timestamp, user_id)
TTL timestamp + INTERVAL 2 YEAR
SETTINGS index_granularity = 8192;

-- Performance metrics table
CREATE TABLE IF NOT EXISTS devpm_analytics.metrics
(
    `timestamp` DateTime64(3),
    `metric_name` LowCardinality(String),
    `metric_value` Float64,
    `tags` String DEFAULT '{}', -- JSON string for additional dimensions
    `project_id` Nullable(String),
    `user_id` Nullable(String)
)
ENGINE = MergeTree()
PARTITION BY toYYYYMM(timestamp)
ORDER BY (metric_name, timestamp)
TTL timestamp + INTERVAL 1 YEAR
SETTINGS index_granularity = 8192;

-- Task status transitions for workflow analytics
CREATE TABLE IF NOT EXISTS devpm_analytics.task_transitions
(
    `timestamp` DateTime64(3),
    `task_id` String,
    `project_id` String,
    `user_id` String,
    `from_status` LowCardinality(String),
    `to_status` LowCardinality(String),
    `transition_duration` Nullable(UInt32), -- Duration in the previous status (minutes)
    `task_type` LowCardinality(String),
    `task_priority` LowCardinality(String),
    `assignee_id` Nullable(String)
)
ENGINE = MergeTree()
PARTITION BY toYYYYMM(timestamp)
ORDER BY (project_id, timestamp, task_id)
TTL timestamp + INTERVAL 3 YEAR
SETTINGS index_granularity = 8192;

-- Time tracking entries for productivity analytics
CREATE TABLE IF NOT EXISTS devpm_analytics.time_entries
(
    `timestamp` DateTime64(3),
    `entry_id` String,
    `user_id` String,
    `task_id` String,
    `project_id` String,
    `duration` UInt32, -- Duration in minutes
    `start_time` DateTime64(3),
    `end_time` DateTime64(3),
    `task_type` LowCardinality(String),
    `task_status` LowCardinality(String)
)
ENGINE = MergeTree()
PARTITION BY toYYYYMM(timestamp)
ORDER BY (project_id, user_id, timestamp)
TTL timestamp + INTERVAL 5 YEAR
SETTINGS index_granularity = 8192;

-- API performance and error tracking
CREATE TABLE IF NOT EXISTS devpm_analytics.api_logs
(
    `timestamp` DateTime64(3),
    `method` LowCardinality(String),
    `endpoint` String,
    `status_code` UInt16,
    `response_time` UInt32, -- Response time in milliseconds
    `user_id` Nullable(String),
    `ip_address` String,
    `user_agent` Nullable(String),
    `error_message` Nullable(String),
    `request_size` Nullable(UInt32),
    `response_size` Nullable(UInt32)
)
ENGINE = MergeTree()
PARTITION BY toYYYYMM(timestamp)
ORDER BY (endpoint, timestamp)
TTL timestamp + INTERVAL 6 MONTH
SETTINGS index_granularity = 8192;

-- Materialized views for common aggregations
-- Daily active users
CREATE MATERIALIZED VIEW IF NOT EXISTS devpm_analytics.daily_active_users
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(date)
ORDER BY (date, project_id)
AS SELECT
    toDate(timestamp) as date,
    project_id,
    uniqState(user_id) as active_users
FROM devpm_analytics.user_events
WHERE user_id IS NOT NULL
GROUP BY date, project_id;

-- Task completion velocity
CREATE MATERIALIZED VIEW IF NOT EXISTS devpm_analytics.task_velocity
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(date)
ORDER BY (date, project_id, user_id)
AS SELECT
    toDate(timestamp) as date,
    project_id,
    user_id,
    countState() as completed_tasks,
    avgState(transition_duration) as avg_completion_time
FROM devpm_analytics.task_transitions
WHERE to_status = 'done'
GROUP BY date, project_id, user_id;

-- API performance aggregations
CREATE MATERIALIZED VIEW IF NOT EXISTS devpm_analytics.api_performance
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(date)
ORDER BY (date, endpoint)
AS SELECT
    toDate(timestamp) as date,
    endpoint,
    countState() as request_count,
    avgState(response_time) as avg_response_time,
    maxState(response_time) as max_response_time,
    countIfState(status_code >= 400) as error_count
FROM devpm_analytics.api_logs
GROUP BY date, endpoint;

-- Project activity summary
CREATE MATERIALIZED VIEW IF NOT EXISTS devpm_analytics.project_activity
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(date)
ORDER BY (date, project_id)
AS SELECT
    toDate(timestamp) as date,
    project_id,
    countState() as total_events,
    uniqState(user_id) as active_users,
    countIfState(event_type = 'task_create') as tasks_created,
    countIfState(event_type = 'task_complete') as tasks_completed,
    countIfState(event_type = 'comment_create') as comments_added
FROM devpm_analytics.user_events
WHERE project_id IS NOT NULL
GROUP BY date, project_id;

-- Indexes for common query patterns
-- User activity patterns
CREATE INDEX IF NOT EXISTS idx_user_events_user_project 
ON devpm_analytics.user_events (user_id, project_id, timestamp) TYPE minmax GRANULARITY 1;

-- Task performance analysis
CREATE INDEX IF NOT EXISTS idx_task_transitions_assignee 
ON devpm_analytics.task_transitions (assignee_id, timestamp) TYPE minmax GRANULARITY 1;

-- Time tracking analysis
CREATE INDEX IF NOT EXISTS idx_time_entries_duration 
ON devpm_analytics.time_entries (duration) TYPE minmax GRANULARITY 1;

-- Comments for documentation
COMMENT TABLE devpm_analytics.user_events 'User interaction events for behavioral analytics';
COMMENT TABLE devpm_analytics.metrics 'System and business metrics for monitoring';
COMMENT TABLE devpm_analytics.task_transitions 'Task status changes for workflow analytics';
COMMENT TABLE devpm_analytics.time_entries 'Time tracking data for productivity analysis';
COMMENT TABLE devpm_analytics.api_logs 'API performance and error tracking';

COMMENT COLUMN devpm_analytics.user_events.properties 'JSON string with event-specific properties';
COMMENT COLUMN devpm_analytics.metrics.tags 'JSON string with metric dimensions and labels';
COMMENT COLUMN devpm_analytics.task_transitions.transition_duration 'Time spent in previous status (minutes)';
COMMENT COLUMN devpm_analytics.api_logs.response_time 'HTTP response time in milliseconds';