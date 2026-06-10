import express from 'express';
import cors from 'cors';
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { Pool } from 'pg';
import dotenv from 'dotenv';
import { ImageClassifier } from './services/classifier';
import { WsMessage } from './types';

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// 1. Database Connection with Graceful In-Memory Fallback
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgrespassword',
  database: process.env.DB_NAME || 'whiteboard',
};

const pool = new Pool(dbConfig);
let dbConnected = false;

// Check PG connection status on boot
pool.query('SELECT NOW()')
  .then(() => {
    console.log('Successfully connected to PostgreSQL database.');
    dbConnected = true;
  })
  .catch((err) => {
    console.warn('PostgreSQL database connection failed. Falling back to In-Memory storage.');
    console.warn(`Reason: ${err.message}`);
  });

// In-Memory fallback storage
const memoryWhiteboards = new Map<string, { id: string; name: string; canvas_state: any }>();
const memoryChatHistory = new Map<string, Array<{ username: string; message: string; created_at: Date }>>();

// 2. HTTP Routes

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', database: dbConnected ? 'postgres' : 'in-memory' });
});

// Fetch whiteboard details (auto-creates if it doesn't exist to make navigation seamless)
app.get('/api/whiteboards/:id', async (req, res) => {
  const { id } = req.params;
  try {
    if (dbConnected) {
      const result = await pool.query('SELECT * FROM whiteboards WHERE id = $1', [id]);
      if (result.rows.length > 0) {
        return res.json(result.rows[0]);
      }
      
      // Auto-create board
      const name = `Whiteboard #${id.substring(0, 4)}`;
      const insertResult = await pool.query(
        'INSERT INTO whiteboards (id, name, canvas_state) VALUES ($1, $2, $3::jsonb) RETURNING *',
        [id, name, JSON.stringify([])]
      );
      return res.json(insertResult.rows[0]);
    } else {
      if (!memoryWhiteboards.has(id)) {
        memoryWhiteboards.set(id, { id, name: `Whiteboard #${id.substring(0, 4)}`, canvas_state: [] });
      }
      return res.json(memoryWhiteboards.get(id));
    }
  } catch (error: any) {
    console.error('Error in GET /api/whiteboards/:id:', error);
    res.status(500).json({ error: error.message });
  }
});

// Create a new whiteboard session explicitly
app.post('/api/whiteboards', async (req, res) => {
  const { id, name } = req.body;
  try {
    if (dbConnected) {
      const result = await pool.query(
        'INSERT INTO whiteboards (id, name, canvas_state) VALUES ($1, $2, $3::jsonb) ON CONFLICT (id) DO UPDATE SET name = $2 RETURNING *',
        [id, name, JSON.stringify([])]
      );
      res.json(result.rows[0]);
    } else {
      const board = { id, name, canvas_state: [] };
      memoryWhiteboards.set(id, board);
      res.json(board);
    }
  } catch (error: any) {
    console.error('Error in POST /api/whiteboards:', error);
    res.status(500).json({ error: error.message });
  }
});

// Live chat message history retrieve
app.get('/api/whiteboards/:id/chat', async (req, res) => {
  const { id } = req.params;
  try {
    if (dbConnected) {
      const result = await pool.query(
        'SELECT username, message, created_at FROM chat_messages WHERE whiteboard_id = $1 ORDER BY created_at ASC LIMIT 100',
        [id]
      );
      res.json(result.rows);
    } else {
      res.json(memoryChatHistory.get(id) || []);
    }
  } catch (error: any) {
    console.error('Error in GET chat history:', error);
    res.status(500).json({ error: error.message });
  }
});

// Image machine learning mock prediction classifier endpoint
app.post('/api/classify', async (req, res) => {
  const { image } = req.body;
  if (!image) {
    return res.status(400).json({ error: 'Missing base64 image data' });
  }
  try {
    const prediction = await ImageClassifier.classifyImage(image);
    res.json(prediction);
  } catch (error: any) {
    console.error('Error in image classification:', error);
    res.status(500).json({ error: error.message });
  }
});

// Create HTTP server
const server = http.createServer(app);

// 3. WebSocket Real-time Broadcast Synchronization

const wss = new WebSocketServer({ server });

// Map to track connected users in rooms: whiteboardId -> Set of sockets
const rooms = new Map<string, Set<WebSocket & { username?: string }>>();

wss.on('connection', (ws: WebSocket & { username?: string }) => {
  let currentRoomId: string | null = null;

  ws.on('error', (err) => console.error('WebSocket client error:', err));

  ws.on('message', async (data) => {
    try {
      const message: WsMessage = JSON.parse(data.toString());
      const { type, whiteboardId, username, payload } = message;

      ws.username = username;

      switch (type) {
        case 'join':
          currentRoomId = whiteboardId;
          if (!rooms.has(whiteboardId)) {
            rooms.set(whiteboardId, new Set());
          }
          rooms.get(whiteboardId)!.add(ws);

          // Broadcast to other users in the room that a user joined
          broadcastToRoom(whiteboardId, ws, {
            type: 'join',
            whiteboardId,
            username,
            payload: { activeUsers: Array.from(rooms.get(whiteboardId)!).map(s => s.username).filter(Boolean) }
          });
          break;

        case 'draw':
          // Relay drawing path to peers in the same room
          if (currentRoomId) {
            broadcastToRoom(currentRoomId, ws, message);
          }
          break;

        case 'cursor':
          // Relay cursor positions to peers in the same room
          if (currentRoomId) {
            broadcastToRoom(currentRoomId, ws, message);
          }
          break;

        case 'clear':
          // Relay board clearance and clear database state
          if (currentRoomId) {
            broadcastToRoom(currentRoomId, ws, message);
            await saveCanvasState(currentRoomId, []);
          }
          break;

        case 'chat':
          // Save and broadcast live collaboration chat
          if (currentRoomId) {
            const time = new Date();
            if (dbConnected) {
              await pool.query(
                'INSERT INTO chat_messages (whiteboard_id, username, message) VALUES ($1, $2, $3)',
                [currentRoomId, username, payload.message]
              );
            } else {
              if (!memoryChatHistory.has(currentRoomId)) {
                memoryChatHistory.set(currentRoomId, []);
              }
              memoryChatHistory.get(currentRoomId)!.push({
                username,
                message: payload.message,
                created_at: time
              });
            }
            broadcastToRoom(currentRoomId, null, {
              type: 'chat',
              whiteboardId: currentRoomId,
              username,
              payload: { message: payload.message, created_at: time }
            });
          }
          break;

        case 'sync_canvas':
          // Periodic autosave of canvas objects json
          if (currentRoomId) {
            await saveCanvasState(currentRoomId, payload);
          }
          break;
      }
    } catch (e) {
      console.error('Failed to handle WebSocket message:', e);
    }
  });

  ws.on('close', () => {
    if (currentRoomId && rooms.has(currentRoomId)) {
      const room = rooms.get(currentRoomId)!;
      room.delete(ws);
      if (room.size === 0) {
        rooms.delete(currentRoomId);
      } else {
        // Broadcast departure update to remaining peers
        broadcastToRoom(currentRoomId, null, {
          type: 'cursor',
          whiteboardId: currentRoomId,
          username: ws.username || 'Anonymous',
          payload: { action: 'leave' }
        });
      }
    }
  });
});

// Helper: Broadcast payload to all clients in room except the sender
function broadcastToRoom(roomName: string, sender: WebSocket | null, data: any) {
  const clients = rooms.get(roomName);
  if (!clients) return;

  const rawPayload = JSON.stringify(data);
  clients.forEach((client) => {
    if (client !== sender && client.readyState === WebSocket.OPEN) {
      client.send(rawPayload);
    }
  });
}

// Helper: Persist canvas objects state JSON
async function saveCanvasState(whiteboardId: string, canvasState: any) {
  try {
    if (dbConnected) {
      await pool.query(
        'UPDATE whiteboards SET canvas_state = $1::jsonb, updated_at = NOW() WHERE id = $2',
        [JSON.stringify(canvasState), whiteboardId]
      );
    } else {
      const board = memoryWhiteboards.get(whiteboardId);
      if (board) {
        board.canvas_state = canvasState;
      }
    }
  } catch (err) {
    console.error('Autosave failed:', err);
  }
}

// Start HTTP & WebSocket Server
server.listen(port, () => {
  console.log(`Whiteboard Backend Server running on http://localhost:${port}`);
});
