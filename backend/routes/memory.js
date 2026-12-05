import { Router } from 'express';
import { getOrCreateUser } from '../database/db.js';
import { addMemory, deleteMemory, listMemories } from '../services/memory.js';

const router = Router();

router.get('/', (req, res) => {
  const user = getOrCreateUser(req.sessionID);
  res.json({ memories: listMemories(user.id) });
});

router.post('/', (req, res) => {
  if (req.body?.deleteId !== undefined) {
    const memoryId = Number(req.body.deleteId);
    if (!Number.isInteger(memoryId) || memoryId < 1) return res.status(400).json({ error: 'Invalid memory ID' });
    const user = getOrCreateUser(req.sessionID);
    const result = deleteMemory(user.id, memoryId);
    if (result.changes === 0) return res.status(404).json({ error: 'Memory not found' });
    return res.status(204).send();
  }
  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
  const category = typeof req.body?.category === 'string' ? req.body.category.trim().slice(0, 40) : 'preference';
  if (!content) return res.status(400).json({ error: 'content is required' });
  if (content.length > 1000) return res.status(400).json({ error: 'content must be 1000 characters or fewer' });

  const user = getOrCreateUser(req.sessionID);
  const memory = addMemory({ userId: user.id, category, content });
  res.status(201).json({
    memory: {
      id: memory.id,
      category: memory.category,
      content: memory.content,
      created_at: memory.created_at,
      updated_at: memory.updated_at
    }
  });
});

router.delete('/:id', (req, res) => {
  const memoryId = Number(req.params.id);
  if (!Number.isInteger(memoryId) || memoryId < 1) {
    return res.status(400).json({ error: 'Invalid memory ID' });
  }
  const user = getOrCreateUser(req.sessionID);
  const result = deleteMemory(user.id, memoryId);
  if (result.changes === 0) return res.status(404).json({ error: 'Memory not found' });
  res.status(204).send();
});

export default router;
