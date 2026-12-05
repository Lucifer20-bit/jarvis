import { Router } from 'express';
import { generateFishSpeech, getFishStatus } from '../services/fishAudio.js';

const router = Router();

router.get('/config', (req, res) => {
  const status = getFishStatus();
  res.json({
    provider: 'Fish Audio',
    model: status.model,
    referenceConfigured: status.referenceConfigured,
    configured: status.configured && status.referenceConfigured
  });
});

router.post('/tts', async (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text) return res.status(400).json({ error: 'text is required' });
  if (text.length > 5000) return res.status(400).json({ error: 'text must be 5000 characters or fewer' });

  try {
    const result = await generateFishSpeech({ text });
    res.set({
      'Content-Type': `audio/${result.format}`,
      'Cache-Control': 'private, max-age=3600',
      'X-TTS-Cached': result.cached ? 'true' : 'false'
    });
    res.send(result.audio);
  } catch (error) {
    if (error.code === 'FISH_REFERENCE_MISSING') {
      return res.status(503).json({
        error: 'A Fish Audio voice reference is not configured.',
        code: error.code,
        setup: 'Choose an approved, original male British-English voice in Fish Audio and set FISH_REFERENCE_ID in .env.'
      });
    }
    if (error.code === 'FISH_NOT_CONFIGURED') {
      return res.status(503).json({ error: error.message, code: error.code });
    }
    const referenceMissing = error.providerMessage && /reference not found/i.test(error.providerMessage);
    res.status(referenceMissing ? 503 : 502).json({
      error: referenceMissing
        ? 'The configured Fish Audio voice reference was not found.'
        : 'Fish Audio could not generate speech.',
      code: referenceMissing ? 'FISH_REFERENCE_NOT_FOUND' : (error.code || 'FISH_REQUEST_FAILED'),
      setup: referenceMissing
        ? 'Set FISH_REFERENCE_ID to a reference ID owned by or shared with this Fish Audio account, then restart U.L.T.R.O.N.'
        : undefined
    });
  }
});

export default router;
