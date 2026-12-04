CREATE TABLE planet_state (id INTEGER PRIMARY KEY CHECK (id = 1), revision INTEGER NOT NULL, payload TEXT NOT NULL);
--> statement-breakpoint
INSERT INTO planet_state VALUES (1, 0, '');
--> statement-breakpoint
CREATE TABLE planet_proof (id TEXT PRIMARY KEY, payload TEXT NOT NULL);
