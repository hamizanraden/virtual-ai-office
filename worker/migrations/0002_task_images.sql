CREATE TABLE IF NOT EXISTS task_images (
  task_id TEXT PRIMARY KEY,
  mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
  base64_data TEXT NOT NULL,
  prompt_used TEXT,
  created_at TEXT NOT NULL
);
