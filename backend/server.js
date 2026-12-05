import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import session from 'express-session';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import './database/db.js';
import chatRouter from './routes/chat.js';
import conversationsRouter from './routes/conversations.js';
import settingsRouter from './routes/settings.js';
import statusRouter from './routes/status.js';
import voiceRouter from './routes/voice.js';
import searchRouter from './routes/search.js';
import voiceAgentRouter from './routes/voiceAgent.js';
import memoryRouter from './routes/memory.js';
import { getOrCreateUser } from './database/db.js';
import { deleteMemory } from './services/memory.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(rootDir, '.env') });

const app = express();
const port = Number(process.env.PORT || 3000);

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET === 'CHANGE_ME_TO_A_LONG_RANDOM_VALUE') {
  console.warn('SESSION_SECRET is not configured securely. Set a long random value in .env before deployment.');
}

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false
}));

const configuredOrigin = process.env.FRONTEND_ORIGIN;
app.use(cors(configuredOrigin ? {
  origin: configuredOrigin,
  credentials: true
} : { origin: false, credentials: true }));

app.use(express.json({ limit: '64kb' }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'development-session-secret-change-before-deployment',
  resave: false,
  saveUninitialized: true,
  name: 'ultron.sid',
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 1000 * 60 * 60 * 24 * 30
  }
}));

app.use('/api', rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait before trying again.' }
}));

app.use('/api/chat', chatRouter);
app.use('/api/conversations', conversationsRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/system/status', statusRouter);
app.use('/api/voice', voiceRouter);
app.use('/api/search', searchRouter);
app.use('/api/voice-agent', voiceAgentRouter);
app.use((req, res, next) => {
  const deleteMatch = /^\/api\/memories\/(\d+)(?:\/delete)?$/.exec(req.path);
  if (!['DELETE', 'POST'].includes(req.method) || !deleteMatch) return next();
  const memoryId = Number(deleteMatch[1]);
  if (!Number.isInteger(memoryId) || memoryId < 1) {
    return res.status(400).json({ error: 'Invalid memory ID' });
  }
  const user = getOrCreateUser(req.sessionID);
  const result = deleteMemory(user.id, memoryId);
  if (result.changes === 0) return res.status(404).json({ error: 'Memory not found' });
  res.status(204).send();
});
app.post('/api/memories/:id/delete', (req, res) => {
  const memoryId = Number(req.params.id);
  if (!Number.isInteger(memoryId) || memoryId < 1) {
    return res.status(400).json({ error: 'Invalid memory ID' });
  }
  const user = getOrCreateUser(req.sessionID);
  const result = deleteMemory(user.id, memoryId);
  if (result.changes === 0) return res.status(404).json({ error: 'Memory not found' });
  res.status(204).send();
});
app.use('/api/memories', memoryRouter);

app.use(express.static(path.join(rootDir, 'frontend'), {
  extensions: ['html'],
  maxAge: '1h'
}));

app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API route not found' });
  }
  next();
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body contains invalid JSON.' });
  }
  console.error('Unhandled API error:', error.message);
  res.status(500).json({ error: 'An unexpected server error occurred.' });
});

app.listen(port, '0.0.0.0', () => {
  console.log(`U.L.T.R.O.N. backend listening on http://localhost:${port}`);
  console.log(`OpenAI: ${process.env.OPENAI_API_KEY ? 'configured' : 'not configured'}`);
});
