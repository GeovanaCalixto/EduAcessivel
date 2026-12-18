CREATE TABLE document_texts (
 document_id TEXT PRIMARY KEY,
 extracted_text TEXT NOT NULL DEFAULT '',
 supplement TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL,
 pages INTEGER NOT NULL DEFAULT 0,
 updated TEXT NOT NULL
);
