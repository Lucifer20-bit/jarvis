import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const backendDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const cacheDir = path.join(backendDir, 'cache', 'tts');

export function getFishStatus() {
  return {
    configured: Boolean(process.env.FISH_API_KEY),
    referenceConfigured: Boolean(process.env.FISH_REFERENCE_ID),
    model: process.env.FISH_TTS_MODEL || 's2.1-pro'
  };
}

async function ensureCacheDir() {
  await fs.mkdir(cacheDir, { recursive: true });
}

export function getTtsCacheKey(text, model, referenceId, format) {
  return crypto.createHash('sha256')
    .update(JSON.stringify({ text, model, referenceId, format }))
    .digest('hex');
}

export async function readTtsCache(cacheKey) {
  await ensureCacheDir();
  try {
    return await fs.readFile(path.join(cacheDir, `${cacheKey}.mp3`));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

export async function writeTtsCache(cacheKey, audio) {
  await ensureCacheDir();
  await fs.writeFile(path.join(cacheDir, `${cacheKey}.mp3`), audio);
}

export async function generateFishSpeech({ text, format = 'mp3', timeoutMs = 60000 }) {
  const status = getFishStatus();
  if (!status.configured) {
    const error = new Error('FISH_API_KEY is not configured. Add it to .env and restart the server.');
    error.code = 'FISH_NOT_CONFIGURED';
    throw error;
  }
  if (!status.referenceConfigured) {
    const error = new Error('FISH_REFERENCE_ID is not configured. Select an approved voice in Fish Audio and set its reference ID in .env.');
    error.code = 'FISH_REFERENCE_MISSING';
    throw error;
  }

  const cacheKey = getTtsCacheKey(text, status.model, process.env.FISH_REFERENCE_ID, format);
  const cached = await readTtsCache(cacheKey);
  if (cached) return { audio: cached, format, cached: true };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch('https://api.fish.audio/v1/tts', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.FISH_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        text,
        format,
        mp3_bitrate: 128,
        reference_id: process.env.FISH_REFERENCE_ID,
        model: status.model
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      const detail = await response.text();
      const error = new Error(`Fish Audio returned ${response.status}: ${detail.slice(0, 300)}`);
      error.code = 'FISH_REQUEST_FAILED';
      error.status = response.status;
      try {
        const providerData = JSON.parse(detail);
        error.providerMessage = providerData.message || providerData.error || detail.slice(0, 300);
      } catch {
        error.providerMessage = detail.slice(0, 300);
      }
      throw error;
    }

    const audio = Buffer.from(await response.arrayBuffer());
    if (!audio.length) throw new Error('Fish Audio returned an empty audio response.');
    await writeTtsCache(cacheKey, audio);
    return { audio, format, cached: false };
  } finally {
    clearTimeout(timeout);
  }
}
