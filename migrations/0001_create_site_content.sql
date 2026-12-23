CREATE TABLE IF NOT EXISTS content (
	id TEXT PRIMARY KEY NOT NULL,
	kind TEXT NOT NULL CHECK (kind IN ('game', 'project', 'note')),
	title TEXT NOT NULL,
	summary TEXT NOT NULL DEFAULT '',
	url TEXT NOT NULL DEFAULT '',
	created_at INTEGER NOT NULL,
	updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS content_updated_at_idx ON content (updated_at DESC);

CREATE TABLE IF NOT EXISTS admin_attempts (
	ip_hash TEXT PRIMARY KEY NOT NULL,
	window_started_at INTEGER NOT NULL,
	attempts INTEGER NOT NULL DEFAULT 0
);
