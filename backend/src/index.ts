import express from 'express';
import cors from 'cors';
import http from 'http';
import dotenv from 'dotenv';
import apiRouter from './routes/api';
import { setupWebSocket } from './socket/ws';

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.use('/api', apiRouter);

const server = http.createServer(app);

setupWebSocket(server);

server.listen(port, () => {
  console.log(`Whiteboard Backend Server running on http://localhost:${port}`);
});
