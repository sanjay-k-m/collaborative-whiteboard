-- Database schema for Real-Time Collaborative Whiteboard

CREATE TABLE IF NOT EXISTS whiteboards (
    id VARCHAR(100) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    canvas_state JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS chat_messages (
    id SERIAL PRIMARY KEY,
    whiteboard_id VARCHAR(100) REFERENCES whiteboards(id) ON DELETE CASCADE,
    username VARCHAR(100) NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Index for canvas state lookup & chat history query efficiency
CREATE INDEX IF NOT EXISTS idx_whiteboards_id ON whiteboards(id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_whiteboard_id ON chat_messages(whiteboard_id);
