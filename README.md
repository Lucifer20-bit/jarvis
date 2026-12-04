# J.A.R.V.I.S. — Phase 1 HUD

Phase 1 delivers the responsive holographic dashboard and its local interface interactions. This is intentionally a frontend-only phase: the AI, backend, Fish Audio, microphone, search, and persistent memory integrations are not connected yet. The interface labels these dependencies honestly rather than simulating successful service calls.

## Run the Phase 1 interface

Open `frontend/index.html` in a modern browser, or use a static-file server such as the VS Code Live Server extension and open the `frontend` folder. No package installation or API credentials are required for this phase. Google Fonts are loaded from Google Fonts when network access is available; local system font fallbacks are included.

## Available in this phase

- Responsive J.A.R.V.I.S. HUD with animated reactor, live local clock/date, service-readiness indicators, telemetry visualization, activity log, quick commands, and conversation terminal.
- Local time/date and interface status quick commands work in-browser. Internet search clearly reports that it is not connected.
- Conversation input is displayed locally only and is never sent to a service.
- Settings dialog supports local theme, motion, and wake-word preference toggles. These preferences are stored in browser local storage; the wake-word preference does not activate listening.
- CPU, memory, and network graphics are illustrative interface metrics, not real operating-system readings.

## Next phases

1. Implement the Node.js/Express backend, secure environment configuration, SQLite schema, and OpenAI Responses API integration.
2. Add Fish Audio TTS configuration and service diagnostics.
3. Add transcription and controlled voice conversation.
4. Add opt-in persistent memory and user controls.
5. Add a server-side web-search provider.
6. Add a separately trusted local automation agent with explicit allowlists and approval gates.
7. Test security, responsiveness, and performance.

Do not put API keys in the frontend. Backend secrets and provider configuration will be added only when their respective integration phases begin.
