import { Router } from 'express';
import { db, getOrCreateUser } from '../database/db.js';

const router = Router();

router.get('/', (req, res) => {
  const user = getOrCreateUser(req.sessionID);
  const settings = db.prepare('SELECT * FROM user_settings WHERE user_id = ?').get(user.id);
  res.json({
    settings: {
      aiModel: settings?.ai_model || process.env.OPENAI_MODEL || 'gpt-4.1-mini',
      theme: settings?.theme || 'blue',
      reduceMotion: Boolean(settings?.reduce_motion),
      wakeWord: Boolean(settings?.wake_word),
      memoryEnabled: settings?.memory_enabled !== undefined ? Boolean(settings.memory_enabled) : true,
      speechSpeed: settings?.speech_speed || 1,
      voiceVolume: settings?.voice_volume || 1
    },
    secretsConfigured: false
  });
});

router.put('/', (req, res) => {
  const user = getOrCreateUser(req.sessionID);
  const body = req.body || {};
  const allowedThemes = new Set(['blue', 'dim']);
  const theme = allowedThemes.has(body.theme) ? body.theme : 'blue';
  const reduceMotion = body.reduceMotion === true ? 1 : 0;
  const wakeWord = body.wakeWord === true ? 1 : 0;
  const memoryEnabled = body.memoryEnabled === false ? 0 : 1;
  const speechSpeed = typeof body.speechSpeed === 'number'
    ? Math.min(2, Math.max(0.5, body.speechSpeed))
    : 1;
  const voiceVolume = typeof body.voiceVolume === 'number'
    ? Math.min(1, Math.max(0, body.voiceVolume))
    : 1;

  db.prepare(`
    INSERT INTO user_settings
      (user_id, theme, reduce_motion, wake_word, memory_enabled, speech_speed, voice_volume)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      theme = excluded.theme,
      reduce_motion = excluded.reduce_motion,
      wake_word = excluded.wake_word,
      memory_enabled = excluded.memory_enabled,
      speech_speed = excluded.speech_speed,
      voice_volume = excluded.voice_volume,
      updated_at = datetime('now')
  `).run(user.id, theme, reduceMotion, wakeWord, memoryEnabled, speechSpeed, voiceVolume);

  res.json({
    settings: { theme, reduceMotion: Boolean(reduceMotion), wakeWord: Boolean(wakeWord), memoryEnabled: Boolean(memoryEnabled), speechSpeed, voiceVolume }
  });
});

export default router;
