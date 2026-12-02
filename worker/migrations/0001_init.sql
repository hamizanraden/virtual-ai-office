CREATE TABLE IF NOT EXISTS employees (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  department TEXT NOT NULL,
  home_room_id TEXT NOT NULL,
  current_status TEXT NOT NULL DEFAULT 'idle',
  current_task_id TEXT,
  current_task_title TEXT,
  current_location TEXT NOT NULL,
  supervisor_id TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  instruction TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  assignee_id TEXT NOT NULL,
  room_id TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'Sedang',
  delegated_by TEXT NOT NULL DEFAULT 'alex',
  result_text TEXT,
  execution_mode TEXT NOT NULL DEFAULT 'worker-local',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id TEXT PRIMARY KEY,
  time TEXT NOT NULL,
  employee_id TEXT,
  room_id TEXT,
  message TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'worker-local',
  created_at TEXT NOT NULL
);

INSERT OR IGNORE INTO employees (
  id, name, role, department, home_room_id, current_status,
  current_task_id, current_task_title, current_location, supervisor_id, updated_at
) VALUES
  ('alex', 'Alex', 'CEO / Manager', 'Management', 'ceo_office', 'idle', NULL, NULL, 'ceo_office', NULL, datetime('now')),
  ('brian', 'Brian', 'Researcher', 'Research', 'research_room', 'idle', NULL, NULL, 'research_room', 'alex', datetime('now')),
  ('clara', 'Clara', 'Researcher', 'Research', 'research_room', 'idle', NULL, NULL, 'research_room', 'alex', datetime('now')),
  ('david', 'David', 'Programmer', 'Development', 'dev_room', 'idle', NULL, NULL, 'dev_room', 'alex', datetime('now')),
  ('ethan', 'Ethan', 'Programmer', 'Development', 'dev_room', 'idle', NULL, NULL, 'dev_room', 'alex', datetime('now')),
  ('fiona', 'Fiona', 'Writer', 'Creative', 'creative_room', 'idle', NULL, NULL, 'creative_room', 'alex', datetime('now')),
  ('grace', 'Grace', 'Designer', 'Creative', 'creative_room', 'idle', NULL, NULL, 'creative_room', 'alex', datetime('now'));
