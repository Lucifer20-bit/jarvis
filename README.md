# U.L.T.R.O.N. — Personal Intelligence System

## Phase 1 and 2 status

Phase 1 provides the responsive U.L.T.R.O.N. holographic interface. Phase 2 adds the Node.js/Express backend, secure configuration, SQLite persistence, conversation APIs, settings APIs, real OpenAI Responses API integration, and frontend chat/status wiring.

Fish Audio, speech recognition, wake-word listening, internet search, memory controls, and computer automation remain later phases.

## Run locally

1. Install dependencies:

   ```bash
   npm install
   ```

2. Configure the project:

   - Copy `.env.example` to `.env`.
   - Set `OPENAI_API_KEY` to a valid OpenAI API key.
   - Set `OPENAI_MODEL` to a supported Responses API model.
   - Replace `SESSION_SECRET` with a long, unique random value.

3. Start the server:

   ```bash
   npm start
   ```

4. Open `http://localhost:3000`.

The server serves both the frontend and API. No API credentials are sent to or stored in the browser.

## Phase 2 capabilities

- Express REST API with Helmet, CORS, rate limiting, secure HTTP-only sessions, validation, and request error handling.
- SQLite database in `backend/ultron.db` with users, conversations, messages, memories, settings, voice settings, activity logs, and API usage records.
- OpenAI Responses API integration through `backend/services/openai.js`.
- Conversational context retained in SQLite and limited to relevant recent messages.
- Browser status panel reporting backend, AI, voice, and host readiness.
- Database-backed settings and browser preference fallback.
- Clear 503 setup guidance when OpenAI is not configured.

## API routes

- `POST /api/chat`
- `GET /api/conversations`
- `POST /api/conversations`
- `GET /api/conversations/:conversationId`
- `GET /api/settings`
- `PUT /api/settings`
- `GET /api/system/status`

## Phase 6 setup

Internet search uses server-side provider credentials only:

- Set `BRAVE_SEARCH_API_KEY` for Brave Search; otherwise J.A.R.V.I.S. uses DuckDuckGo HTML search.
- `GET /api/search?q=...&limit=5` and `POST /api/search` return titles, snippets, and source URLs.
- Search responses are clearly labeled as retrieved information in the communication terminal.
- Provider credentials and API keys never appear in frontend JavaScript or API responses.

## Phase 5 setup

Persistent memory is opt-in and session-owned:

- `GET /api/memories` lists saved records for the current browser session.
- `POST /api/memories` stores an authorized preference or project detail.
- `DELETE /api/memories/:id` removes one record.
- Conversation memory can be disabled in System Settings.
- Saved memories are retrieved only for chat context and are never exposed through public secrets or frontend API configuration.

Start fresh by creating a new conversation from the backend; existing memory remains under the user's session until explicitly deleted or memory is disabled.

## Phase 4 setup

Browser voice conversations are enabled through the Web Speech API:

- Press the microphone button to request browser speech recognition.
- Interim and final transcripts appear in the communication input.
- The final transcript follows the same validated chat API as typed messages.
- Stop and mute controls interrupt or silence Fish Audio playback.
- Wake-word preference accepts `Hey U.L.T.R.O.N.` phrasing when enabled, but this is not continuous background listening.

Microphone permission must be granted in the browser, and secure-context restrictions normally require `localhost` or HTTPS. Speech-recognition provider availability varies by browser, with Chrome/Edge typically providing the best support. When Fish TTS fails, U.L.T.R.O.N. uses the browser speech-synthesis fallback only for audible fallback and labels it as fallback output. It is not the configured Fish voice. Browser speech recognition may send audio to the browser vendor; it is separate from Fish Audio output. No OpenAI or Fish key is exposed by the frontend.

## Phase 3 setup

Fish Audio text-to-speech is integrated through `POST /api/voice/tts` and `GET /api/voice/config`.

1. Set `FISH_API_KEY` in `.env`.
2. Choose an approved original voice owned by or shared with this Fish Audio account and set `FISH_REFERENCE_ID` to its reference ID.
3. The configured reference must be accepted by Fish; `Reference not found` means the ID is wrong, belongs to another account, or is no longer available.
3. Restart the server.
4. Open the U.L.T.R.O.N. interface and submit a chat or use the stop/mute controls.

Audio is cached locally under `backend/cache/tts/`, and the directory is ignored by Git. A missing reference ID deliberately blocks synthesis rather than using a random voice. Browser speech recognition and wake-word listening remain separate later-phase work.

## Security

- Keep `.env` out of Git; it is ignored by `.gitignore`.
- Never put provider keys in frontend JavaScript or HTML.
- Replace the sample session secret before deployment.
- Use HTTPS and secure deployment cookies in production.
- Fish Audio and transcription credentials will remain server-only in later phases.

## Validation

Run:

```bash
npm run check
```

The server can then be tested at `http://localhost:3000/api/system/status`.
