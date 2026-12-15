CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,password TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('student','teacher')),prefs TEXT NOT NULL DEFAULT '{}');
--> statement-breakpoint
CREATE TABLE sessions(token TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id),expires INTEGER);
--> statement-breakpoint
CREATE TABLE classes(id TEXT PRIMARY KEY,owner TEXT REFERENCES users(id),title TEXT,subject TEXT,code TEXT UNIQUE);
--> statement-breakpoint
CREATE TABLE enrollments(class_id TEXT REFERENCES classes(id),student TEXT REFERENCES users(id),PRIMARY KEY(class_id,student));
--> statement-breakpoint
CREATE TABLE lessons(id TEXT PRIMARY KEY,class_id TEXT REFERENCES classes(id),title TEXT,description TEXT,content TEXT,status TEXT CHECK(status IN ('planned','live','ended')),question TEXT,answer TEXT);
--> statement-breakpoint
CREATE TABLE materials(id TEXT PRIMARY KEY,class_id TEXT REFERENCES classes(id),lesson_id TEXT REFERENCES lessons(id),title TEXT,content TEXT,authorized INTEGER);
--> statement-breakpoint
CREATE TABLE help(id TEXT PRIMARY KEY,lesson_id TEXT REFERENCES lessons(id),student TEXT REFERENCES users(id),body TEXT,status TEXT,response TEXT,created TEXT);
--> statement-breakpoint
CREATE TABLE submissions(id TEXT PRIMARY KEY,lesson_id TEXT REFERENCES lessons(id),student TEXT REFERENCES users(id),answer TEXT,state TEXT,created TEXT,UNIQUE(lesson_id,student));
--> statement-breakpoint
CREATE TABLE events(id TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id),kind TEXT,created TEXT);
--> statement-breakpoint
CREATE TABLE creation_requests(request_id TEXT,owner TEXT REFERENCES users(id),class_id TEXT REFERENCES classes(id),PRIMARY KEY(request_id,owner));
--> statement-breakpoint
CREATE TABLE documents(id TEXT PRIMARY KEY,class_id TEXT REFERENCES classes(id),lesson_id TEXT REFERENCES lessons(id),title TEXT,filename TEXT,bytes INTEGER,content TEXT,created TEXT);
--> statement-breakpoint
CREATE TABLE study_profiles(user_id TEXT PRIMARY KEY REFERENCES users(id),school_year TEXT,subject TEXT,age INTEGER,stage TEXT);
--> statement-breakpoint
CREATE TABLE personal_materials(id TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id),title TEXT,content TEXT,created TEXT);
--> statement-breakpoint
CREATE TABLE live_context(id TEXT PRIMARY KEY,lesson_id TEXT REFERENCES lessons(id),content TEXT,created TEXT);
--> statement-breakpoint
CREATE TABLE personal_documents(id TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id),title TEXT,filename TEXT,bytes INTEGER,content TEXT,created TEXT);
--> statement-breakpoint
CREATE TABLE ai_usage(user_id TEXT NOT NULL REFERENCES users(id),day TEXT NOT NULL,count INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(user_id,day));
--> statement-breakpoint
CREATE TRIGGER classes_limit BEFORE INSERT ON classes WHEN (SELECT count(*) FROM classes WHERE owner=NEW.owner)>=3 BEGIN SELECT RAISE(ABORT,'class_limit'); END;
