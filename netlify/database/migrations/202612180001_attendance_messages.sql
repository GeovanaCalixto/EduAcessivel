CREATE TABLE attendance (
 event_id TEXT NOT NULL REFERENCES class_schedule(id),
 student TEXT NOT NULL REFERENCES users(id),
 status TEXT NOT NULL CHECK(status IN ('present','absent')),
 marked_by TEXT NOT NULL REFERENCES users(id),
 updated TEXT NOT NULL,
 PRIMARY KEY(event_id,student)
);
CREATE TABLE messages (
 id TEXT PRIMARY KEY,
 class_id TEXT NOT NULL REFERENCES classes(id),
 event_id TEXT REFERENCES class_schedule(id) ON DELETE SET NULL,
 sender TEXT NOT NULL REFERENCES users(id),
 recipient TEXT NOT NULL REFERENCES users(id),
 body TEXT NOT NULL,
 created TEXT NOT NULL,
 read_at TEXT
);
CREATE INDEX messages_recipient ON messages(recipient,created);
