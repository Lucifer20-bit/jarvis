import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { db, getOrCreateUser } from '../database/db.js';

const router = Router();

router.get('/', (req, res) => {
  const user = getOrCreateUser(req.sessionID);
  const conversations = db.prepare(`
    SELECT conversation_uuid, title, memory_enabled, created_at, updated_at
    FROM conversations
    WHERE user_id = ?
    ORDER BY updated_at DESC
    LIMIT 100
  `).all(user.id);
  res.json({ conversations });
});

router.post('/', (req, res) => {
  const user = getOrCreateUser(req.sessionID);
  const conversationUuid = randomUUID();
  db.prepare(`
    INSERT INTO conversations (conversation_uuid, user_id, title)
    VALUES (?, ?, ?)
  `).run(conversationUuid, user.id, typeof req.body?.title === 'string' ? req.body.title.slice(0, 120) : 'New conversation');
  res.status(201).json({ conversationId: conversationUuid });
});

router.get('/:conversationId', (req, res) => {
  const user = getOrCreateUser(req.sessionID);
  const conversation = db.prepare(`
    SELECT c.id, c.conversation_uuid, c.title, c.memory_enabled, c.created_at, c.updated_at
    FROM conversations c
    WHERE c.conversation_uuid = ? AND c.user_id = ?
  `).get(req.params.conversationId, user.id);

  if (!conversation) return res.status(404).json({ error: 'Conversation not found' });
  const messages = db.prepare(`
    SELECT role, content, created_at
    FROM messages
    WHERE conversation_id = ?
    ORDER BY created_at ASC, id ASC
  `).all(conversation.id);
  res.json({ conversation: { ...conversation, id: undefined, messages } });
});

export default router;
