CREATE TABLE IF NOT EXISTS note_images (
	id TEXT PRIMARY KEY NOT NULL,
	note_id TEXT NOT NULL REFERENCES content(id) ON DELETE CASCADE,
	filename TEXT NOT NULL,
	media_type TEXT NOT NULL,
	data_base64 TEXT NOT NULL,
	created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS note_images_note_idx ON note_images (note_id, created_at);

CREATE TABLE IF NOT EXISTS note_comments (
	id TEXT PRIMARY KEY NOT NULL,
	note_id TEXT NOT NULL REFERENCES content(id) ON DELETE CASCADE,
	name TEXT NOT NULL,
	body TEXT NOT NULL,
	created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS note_comments_note_idx ON note_comments (note_id, created_at DESC);
