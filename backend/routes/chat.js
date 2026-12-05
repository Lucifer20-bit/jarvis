import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { db, getOrCreateUser, touchConversation } from '../database/db.js';
import { generateResponse, getOpenAIStatus } from '../services/openai.js';
import { getRelevantMemories } from '../services/memory.js';

const router = Router();

router.post('/', async (req, res) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  const requestedConversationId = typeof req.body?.conversationId === 'string'
    ? req.body.conversationId.trim()
    : '';

  if (!message) return res.status(400).json({ error: 'message is required' });
  if (message.length > 4000) return res.status(400).json({ error: 'message must be 4000 characters or fewer' });

  const openai = getOpenAIStatus();
  if (!openai.configured) {
    return res.status(503).json({
      error: 'OpenAI is not configured.',
      code: 'OPENAI_NOT_CONFIGURED',
      setup: 'Set OPENAI_API_KEY and OPENAI_MODEL in the root .env file, then restart U.L.T.R.O.N.'
    });
  }

  const startedAt = Date.now();
  const user = getOrCreateUser(req.sessionID);
  req.session.userId = user.id;

  let conversation;
  if (requestedConversationId) {
    conversation = db.prepare(`
      SELECT c.* FROM conversations c
      JOIN users u ON u.id = c.user_id
      WHERE c.conversation_uuid = ? AND u.session_id = ?
    `).get(requestedConversationId, req.sessionID);
  }

  if (!conversation) {
    const conversationUuid = randomUUID();
    db.prepare(`
      INSERT INTO conversations (conversation_uuid, user_id, title)
      VALUES (?, ?, ?)
    `).run(conversationUuid, user.id, message.slice(0, 80));
    conversation = db.prepare('SELECT * FROM conversations WHERE conversation_uuid = ?').get(conversationUuid);
  }

  db.prepare('INSERT INTO messages (conversation_id, role, content) VALUES (?, ?, ?)')
    .run(conversation.id, 'user', message);
  touchConversation(conversation.id);

  try {
    const history = db.prepare(`
      SELECT role, content FROM messages
      WHERE conversation_id = ?
      ORDER BY created_at ASC, id ASC
      LIMIT 40
    `).all(conversation.id);

    const settings = db.prepare('SELECT memory_enabled FROM user_settings WHERE user_id = ?').get(user.id);
    const memoryEnabled = settings ? Boolean(settings.memory_enabled) : true;
    const context = memoryEnabled
      ? getRelevantMemories(user.id).map((memory) => ({ role: 'system', content: `Remembered user context: ${memory.content}` }))
      : [];

    const result = await generateResponse({ messages: [...context, ...history] });
    db.prepare('INSERT INTO messages (conversation_id, role, content) VALUES (?, ?, ?)')
      .run(conversation.id, 'assistant', result.text);
    touchConversation(conversation.id);

    const latency = Date.now() - startedAt;
    db.prepare(`INSERT INTO api_usage_records
      (user_id, provider, endpoint, status_code, latency_ms)
      VALUES (?, 'openai', 'responses.create', 200, ?)`).run(user.id, latency);
    db.prepare(`INSERT INTO activity_logs (user_id, operation, status, details)
      VALUES (?, 'chat', 'success', ?)`).run(user.id, `Conversation ${conversation.conversation_uuid}`);

    return res.json({
      conversationId: conversation.conversation_uuid,
      message: result.text,
      model: openai.model,
      responseId: result.responseId
    });
  } catch (error) {
    const latency = Date.now() - startedAt;
    db.prepare(`INSERT INTO api_usage_records
      (user_id, provider, endpoint, status_code, latency_ms)
      VALUES (?, 'openai', 'responses.create', 502, ?)`).run(user.id, latency);
    db.prepare(`INSERT INTO activity_logs (user_id, operation, status, details)
      VALUES (?, 'chat', 'error', ?)`).run(user.id, error.message.slice(0, 500));

    const status = error.code === 'OPENAI_NOT_CONFIGURED' ? 503 : 502;
    return res.status(status).json({
      error: status === 503
        ? 'OpenAI is not configured.'
        : (error.code === 'credit_balance_exhausted'
          ? 'U.L.T.R.O.N. typed chat is unavailable because the OpenAI account has exhausted its credit balance.'
          : 'U.L.T.R.O.N. could not obtain a response from OpenAI.'),
      code: error.code || 'OPENAI_REQUEST_FAILED',
      conversationId: conversation.conversation_uuid
    });
  }
});

export default router;
