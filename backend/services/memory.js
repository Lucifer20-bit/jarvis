import { db } from '../database/db.js';

export function listMemories(userId, limit = 50) {
  return db.prepare(`
    SELECT id, category, content, created_at, updated_at
    FROM memories
    WHERE user_id = ?
    ORDER BY updated_at DESC
    LIMIT ?
  `).all(userId, limit);
}

export function addMemory({ userId, conversationId = null, category = 'preference', content }) {
  db.prepare(`
    INSERT INTO memories (user_id, conversation_id, category, content)
    VALUES (?, ?, ?, ?)
  `).run(userId, conversationId, category, content);
  return db.prepare('SELECT * FROM memories WHERE id = last_insert_rowid()').get();
}

export function deleteMemory(userId, memoryId) {
  return db.prepare('DELETE FROM memories WHERE id = ? AND user_id = ?')
    .run(memoryId, userId);
}

export function getRelevantMemories(userId, limit = 8) {
  return db.prepare(`
    SELECT content
    FROM memories
    WHERE user_id = ?
    ORDER BY updated_at DESC
    LIMIT ?
  `).all(userId, limit);
}
