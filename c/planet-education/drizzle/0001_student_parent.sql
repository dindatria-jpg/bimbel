CREATE TABLE planet_parent (id TEXT PRIMARY KEY, payload TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE planet_student (id TEXT PRIMARY KEY, parent_id TEXT REFERENCES planet_parent(id), payload TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX planet_student_parent_idx ON planet_student(parent_id);
