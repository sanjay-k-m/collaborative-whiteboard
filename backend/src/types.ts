export interface Whiteboard {
  id: string;
  name: string;
  canvas_state: any;
  created_at: Date;
  updated_at: Date;
}

export interface ChatMessage {
  id?: number;
  whiteboardId: string;
  username: string;
  message: string;
  createdAt?: Date;
}

// WebSocket Event Actions
export type WsActionType =
  | 'join'
  | 'draw'
  | 'cursor'
  | 'clear'
  | 'chat'
  | 'sync_canvas';

export interface WsMessage {
  type: WsActionType;
  whiteboardId: string;
  username: string;
  payload: any;
}
