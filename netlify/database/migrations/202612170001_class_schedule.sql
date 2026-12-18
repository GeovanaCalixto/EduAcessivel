CREATE TABLE class_schedule (
 id TEXT PRIMARY KEY,
 class_id TEXT NOT NULL REFERENCES classes(id),
 lesson_id TEXT REFERENCES lessons(id),
 title TEXT NOT NULL,
 starts_at TEXT NOT NULL,
 ends_at TEXT NOT NULL,
 created TEXT NOT NULL
);
CREATE INDEX class_schedule_start ON class_schedule(starts_at);
