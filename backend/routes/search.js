import { Router } from 'express';
import { webSearch } from '../services/webSearch.js';

const router = Router();

router.get('/', async (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const requestedLimit = Number(req.query.limit || 5);
  const limit = Number.isInteger(requestedLimit) ? Math.min(10, Math.max(1, requestedLimit)) : 5;
  if (!query) return res.status(400).json({ error: 'q is required' });

  try {
    const search = await webSearch(query, limit);
    res.json(search);
  } catch (error) {
    res.status(502).json({
      error: 'Internet search failed.',
      code: 'WEB_SEARCH_FAILED',
      details: error.message
    });
  }
});

router.post('/', async (req, res) => {
  const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
  const requestedLimit = Number(req.body?.limit || 5);
  const limit = Number.isInteger(requestedLimit) ? Math.min(10, Math.max(1, requestedLimit)) : 5;
  if (!query) return res.status(400).json({ error: 'query is required' });

  try {
    const search = await webSearch(query, limit);
    res.json(search);
  } catch (error) {
    res.status(502).json({
      error: 'Internet search failed.',
      code: 'WEB_SEARCH_FAILED',
      details: error.message
    });
  }
});

export default router;
