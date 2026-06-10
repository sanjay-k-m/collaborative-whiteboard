import { WebSocketServer, WebSocket } from 'ws';
import { WsMessage } from '../types';
import { isDbConnected, pool, memoryChatHistory, saveCanvasState } from '../config/db';

const rooms = new Map<string, Set<WebSocket & { username?: string }>>();

export function setupWebSocket(server: any): void {
  const wss = new WebSocketServer({ server });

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

            broadcastToRoom(whiteboardId, null, {
              type: 'join',
              whiteboardId,
              username,
              payload: { activeUsers: Array.from(rooms.get(whiteboardId)!).map(s => s.username).filter(Boolean) }
            });
            break;

          case 'draw':
            if (currentRoomId) {
              broadcastToRoom(currentRoomId, ws, message);
            }
            break;

          case 'cursor':
            if (currentRoomId) {
              broadcastToRoom(currentRoomId, ws, message);
            }
            break;

          case 'clear':
            if (currentRoomId) {
              broadcastToRoom(currentRoomId, ws, message);
              await saveCanvasState(currentRoomId, []);
            }
            break;

          case 'chat':
            if (currentRoomId) {
              const time = new Date();
              if (isDbConnected()) {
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
          broadcastToRoom(currentRoomId, null, {
            type: 'cursor',
            whiteboardId: currentRoomId,
            username: ws.username || 'Anonymous',
            payload: { action: 'leave' }
          });
          broadcastToRoom(currentRoomId, null, {
            type: 'join',
            whiteboardId: currentRoomId,
            username: ws.username || 'Anonymous',
            payload: { activeUsers: Array.from(room).map(s => s.username).filter(Boolean) }
          });
        }
      }
    });
  });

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
}
