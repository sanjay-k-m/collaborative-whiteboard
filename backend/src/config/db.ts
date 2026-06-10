import { Pool } from 'pg';

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgrespassword',
  database: process.env.DB_NAME || 'whiteboard',
};

export const pool = new Pool(dbConfig);

let dbConnected = false;

pool.query('SELECT NOW()')
  .then(() => {
    console.log('Successfully connected to PostgreSQL database.');
    dbConnected = true;
  })
  .catch((err) => {
    console.warn('PostgreSQL database connection failed. Falling back to In-Memory storage.');
    console.warn(`Reason: ${err.message}`);
  });

export function isDbConnected(): boolean {
  return dbConnected;
}

export const memoryWhiteboards = new Map<string, { id: string; name: string; canvas_state: any }>();
export const memoryChatHistory = new Map<string, Array<{ username: string; message: string; created_at: Date }>>();

export async function saveCanvasState(whiteboardId: string, canvasState: any): Promise<void> {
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
