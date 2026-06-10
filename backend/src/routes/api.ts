import { Router } from 'express';
import nodemailer from 'nodemailer';
import { isDbConnected, pool, memoryWhiteboards, memoryChatHistory } from '../config/db';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || '',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
  },
});

const router = Router();

router.get('/health', (req, res) => {
  res.json({ status: 'ok', database: isDbConnected() ? 'postgres' : 'in-memory' });
});

router.get('/whiteboards/:id', async (req, res) => {
  const { id } = req.params;
  try {
    if (isDbConnected()) {
      const result = await pool.query('SELECT * FROM whiteboards WHERE id = $1', [id]);
      if (result.rows.length > 0) {
        return res.json(result.rows[0]);
      }
      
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

router.post('/whiteboards', async (req, res) => {
  const { id, name } = req.body;
  try {
    if (isDbConnected()) {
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

router.get('/whiteboards/:id/chat', async (req, res) => {
  const { id } = req.params;
  try {
    if (isDbConnected()) {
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

router.post('/invite', async (req, res) => {
  const { email, roomId } = req.body;
  if (!email || !roomId) {
    return res.status(400).json({ error: 'Missing email or roomId' });
  }

  const joinLink = `http://localhost:5173/?session=${roomId}`;
  const smtpConfigured = process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS;

  if (smtpConfigured) {
    try {
      await transporter.sendMail({
        from: `"Collaborative Whiteboard" <${process.env.SMTP_USER}>`,
        to: email,
        subject: 'Join Collaborative Whiteboard Room',
        text: `You have been invited to collaborate on a whiteboard! Join the session here: ${joinLink}`,
        html: `<p>You have been invited to collaborate on a whiteboard!</p><p><a href="${joinLink}">Click here to join the session</a></p><p>Room ID: <strong>${roomId}</strong></p>`
      });
      console.log(`[SMTP] Real invitation email sent successfully to: ${email}`);
      return res.json({ status: 'success', sent: 'real' });
    } catch (err: any) {
      console.warn(`[SMTP] Real email transmission failed: ${err.message}. Falling back to console logging.`);
    }
  }

  console.log('============================================================');
  console.log('✉️  [MAIL INVITATION SERVICE - SIMULATOR]');
  console.log(`To:      ${email}`);
  console.log('Subject: Join Collaborative Whiteboard Room');
  console.log('Body:    You have been invited to collaborate! Join session here:');
  console.log(`         ${joinLink}`);
  console.log('------------------------------------------------------------');
  console.log('💡 Note: Configure SMTP_HOST, SMTP_USER, SMTP_PASS in .env to send real emails.');
  console.log('============================================================');

  res.json({ status: 'success', sent: 'mock' });
});

export default router;
