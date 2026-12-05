import { Router } from 'express';
import os from 'node:os';
import { getOpenAIStatus } from '../services/openai.js';

const router = Router();

router.get('/', (req, res) => {
  const openai = getOpenAIStatus();
  res.json({
    backend: 'online',
    timestamp: new Date().toISOString(),
    openai: openai.configured ? 'configured' : 'not-configured',
    aiModel: openai.model,
    voice: process.env.FISH_API_KEY ? 'configured' : 'not-configured',
    voiceModel: process.env.FISH_TTS_MODEL || 's2.1-pro',
    fishAgent: process.env.FISH_AGENT_ID ? 'published-live' : 'not-published',
    searchProvider: process.env.BRAVE_SEARCH_API_KEY ? 'Brave Search' : 'DuckDuckGo',
    searchConfigured: true,
    realtime: 'local-session-only',
    host: {
      platform: os.platform(),
      release: os.release(),
      uptimeSeconds: Math.round(os.uptime()),
      freeMemoryBytes: os.freemem(),
      totalMemoryBytes: os.totalmem()
    }
  });
});

export default router;
