PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS used_puzzles (
  fingerprint TEXT PRIMARY KEY,
  puzzle_id TEXT NOT NULL,
  category TEXT NOT NULL,
  prompt TEXT NOT NULL,
  used_on TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_used_puzzles_used_on
ON used_puzzles(used_on);

CREATE TABLE IF NOT EXISTS episodes (
  id TEXT PRIMARY KEY,
  run_date TEXT NOT NULL,
  sequence_no INTEGER NOT NULL,
  puzzle_id TEXT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  scheduled_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'generated',
  youtube_status TEXT NOT NULL DEFAULT 'pending',
  youtube_video_id TEXT,
  facebook_status TEXT NOT NULL DEFAULT 'pending',
  facebook_video_id TEXT,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_episodes_run_date
ON episodes(run_date);

CREATE TABLE IF NOT EXISTS automation_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  episode_id TEXT,
  platform TEXT,
  event_type TEXT NOT NULL,
  message TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);


CREATE TABLE IF NOT EXISTS daily_reservations (
  run_date TEXT NOT NULL,
  sequence_no INTEGER NOT NULL,
  fingerprint TEXT NOT NULL,
  puzzle_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (run_date, sequence_no),
  UNIQUE (run_date, fingerprint)
);


-- v4 Android device pairing and cloud automation controls
CREATE TABLE IF NOT EXISTS device_pairing_codes (
  code_hash TEXT PRIMARY KEY,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_pairing_codes_expiry
ON device_pairing_codes(expires_at);

CREATE TABLE IF NOT EXISTS device_sessions (
  token_hash TEXT PRIMARY KEY,
  device_name TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_device_sessions_expiry
ON device_sessions(expires_at, revoked_at);

CREATE TABLE IF NOT EXISTS control_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  paused INTEGER NOT NULL DEFAULT 0,
  publish_enabled INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO control_settings (id, paused, publish_enabled)
VALUES (1, 0, 0);
