const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const clockOptions = { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false };
const dateOptions = { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' };
let toastTimer;
let ultronAudio = null;
let voiceMuted = false;
let browserFallbackUtterance = null;
let speechRecognition = null;
let isListening = false;
let wakeWordAwaitingCommand = false;

function updateClock() {
  const now = new Date();
  $('#header-time').textContent = new Intl.DateTimeFormat(undefined, clockOptions).format(now);
  $('#rail-time').textContent = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', hour12: false }).format(now);
  $('#rail-date').textContent = new Intl.DateTimeFormat(undefined, dateOptions).format(now);
}

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('show'), 3000);
}

function recordActivity(message, status = '✓') {
  const item = document.createElement('div');
  item.className = 'activity-item';
  const line = document.createElement('span');
  line.className = 'activity-line';
  const content = document.createElement('div');
  const time = document.createElement('time');
  time.textContent = 'NOW';
  const text = document.createElement('p');
  text.textContent = message;
  content.append(time, text);
  const mark = document.createElement('span');
  mark.className = 'activity-ok';
  mark.textContent = status;
  item.append(line, content, mark);
  $('#activity-list').prepend(item);
  while ($('#activity-list').children.length > 5) $('#activity-list').lastElementChild.remove();
  const count = $('#activity-list').children.length;
  $('.log-count').textContent = String(count).padStart(2, '0');
}

function openSettings() {
  const dialog = $('#settings-dialog');
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else showToast('Settings dialog is not supported by this browser.');
}

function appendMessage(text, kind = 'assistant-message') {
  const message = document.createElement('article');
  message.className = `message ${kind}`;
  const avatar = document.createElement('div');
  avatar.className = 'message-avatar';
  avatar.textContent = kind === 'user-message' ? 'S' : 'U';
  const body = document.createElement('div');
  body.className = 'message-body';
  const meta = document.createElement('div');
  meta.className = 'message-meta';
  const author = document.createElement('b');
  author.textContent = kind === 'user-message' ? 'YOU' : 'U.L.T.R.O.N.';
  const tag = document.createElement('span');
  tag.textContent = kind === 'user-message' ? 'LOCAL' : 'SYSTEM';
  meta.append(author, tag);
  const paragraph = document.createElement('p');
  paragraph.textContent = text;
  const timestamp = document.createElement('time');
  timestamp.textContent = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(new Date());
  body.append(meta, paragraph, timestamp);
  message.append(avatar, body);
  $('#chat-feed').append(message);
  $('#chat-feed').scrollTop = $('#chat-feed').scrollHeight;
}

function systemNotice(message) {
  const notice = document.createElement('div');
  notice.className = 'system-message';
  notice.textContent = message;
  $('#chat-feed').append(notice);
  $('#chat-feed').scrollTop = $('#chat-feed').scrollHeight;
}

async function runInternetSearch(query) {
  appendMessage(`Search request: ${query}`, 'user-message');
  $('#reactor-stage').dataset.state = 'processing';
  $('#reactor-state').textContent = 'SEARCHING';
  try {
    const response = await fetch('/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, limit: 5 })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Search failed');

    if (!data.results.length) {
      systemNotice(`No indexed web results were returned for “${query}”.`);
      recordActivity('Web search returned no results', '—');
    } else {
      const lines = data.results.map((result, index) =>
        `${index + 1}. ${result.title}\n${result.snippet || 'No snippet provided.'}\n${result.url}`
      );
      appendMessage(`Retrieved by ${data.provider}:\n\n${lines.join('\n\n')}`, 'assistant-message');
      recordActivity(`Web search completed · ${data.provider}`);
    }
  } catch (error) {
    systemNotice(error.message || 'Internet search failed.');
    recordActivity('Web search failed', '—');
  } finally {
    $('#reactor-stage').dataset.state = 'standby';
    $('#reactor-state').textContent = 'STANDBY';
  }
}

function runQuickCommand(command) {
  if (command === 'time') {
    const value = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date());
    appendMessage(`The current local time is ${value}.`);
    recordActivity('Local time requested');
    return;
  }
  if (command === 'date') {
    const value = new Intl.DateTimeFormat(undefined, dateOptions).format(new Date());
    appendMessage(`Today is ${value}.`);
    recordActivity('Local date requested');
    return;
  }
  if (command === 'status') {
    appendMessage('The HUD is running in local preview mode. Backend, AI, and voice services are not connected yet. Telemetry graphics are illustrative, not operating-system measurements.');
    recordActivity('Read local interface status');
    return;
  }
  if (command === 'search') {
    const query = window.prompt('What would you like to search for?');
    if (!query || !query.trim()) return;
    runInternetSearch(query.trim());
  }
}

function loadPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem('ultron-ui-preferences') || '{}');
    $('#theme-setting').value = saved.theme === 'dim' ? 'dim' : 'blue';
    $('#motion-setting').checked = saved.reduceMotion !== true;
    $('#wake-setting').checked = saved.wakeWord === true;
    $('#memory-setting').checked = saved.memoryEnabled !== false;
    applyPreferences();
  } catch {
    localStorage.removeItem('ultron-ui-preferences');
  }
}

function applyPreferences() {
  const theme = $('#theme-setting').value;
  const reduceMotion = !$('#motion-setting').checked;
  document.body.classList.toggle('theme-dim', theme === 'dim');
  document.body.classList.toggle('reduce-motion', reduceMotion);
  try {
    localStorage.setItem('ultron-ui-preferences', JSON.stringify({
      theme,
      reduceMotion,
      wakeWord: $('#wake-setting').checked,
      memoryEnabled: $('#memory-setting').checked
    }));
    $('#settings-saved').textContent = 'Changes saved in this browser';
    void saveBackendSettings();
  } catch {
    $('#settings-saved').textContent = 'Browser storage unavailable';
  }
}

async function syncBackendStatus() {
  try {
    const response = await fetch('/api/system/status');
    if (!response.ok) throw new Error('Status unavailable');
    const status = await response.json();
    const pills = $$('.connection-row .state-pill');
    if (pills[0]) { pills[0].textContent = 'ONLINE'; pills[0].className = 'state-pill state-ready'; }
    if (pills[1]) { pills[1].textContent = status.openai === 'configured' ? 'CONFIGURED' : 'NOT CONFIGURED'; pills[1].className = `state-pill ${status.openai === 'configured' ? 'state-ready' : 'state-pending'}`; }
    if (pills[2]) { pills[2].textContent = status.voice === 'configured' ? 'CONFIGURED' : 'NOT CONFIGURED'; pills[2].className = `state-pill ${status.voice === 'configured' ? 'state-ready' : 'state-pending'}`; }
    $('.terminal-foot span:last-child').textContent = status.openai === 'configured' ? 'AI ONLINE' : 'AI NOT CONFIGURED';
    $('.connections-panel').dataset.searchProvider = status.searchProvider || 'DuckDuckGo';
    $('#search-command-status').textContent = `${status.searchProvider || 'DuckDuckGo'} live`;

    const voiceResponse = await fetch('/api/voice/config');
    if (voiceResponse.ok) {
      const voice = await voiceResponse.json();
      if (!voice.configured) {
        $('.voice-copy small').textContent = 'Fish Audio voice reference not configured.';
      } else {
        $('.voice-copy small').textContent = voice.agentConfigured
        ? 'Published U.L.T.R.O.N. voice agent · Browser call ready'
        : 'Fish Agent configuration required';
      }
    }
  } catch {
    showToast('Backend is not reachable. The interface remains in local preview mode.');
  }
}

function stopSpeaking() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  browserFallbackUtterance = null;
  if (ultronAudio) {
    ultronAudio.pause();
    ultronAudio.currentTime = 0;
    if (ultronAudio.src) URL.revokeObjectURL(ultronAudio.src);
    ultronAudio = null;
  }
  $('#reactor-stage').dataset.state = 'standby';
  $('#reactor-state').textContent = 'STANDBY';
}

function speakWithBrowserFallback(text) {
  if (!('speechSynthesis' in window)) {
    systemNotice('Fish Audio failed and this browser does not provide speech synthesis fallback.');
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-GB';
  utterance.rate = 0.96;
  utterance.pitch = 0.82;
  const voices = window.speechSynthesis.getVoices();
  utterance.voice = voices.find((voice) => voice.lang?.startsWith('en-GB'))
    || voices.find((voice) => voice.lang?.startsWith('en'))
    || null;
  browserFallbackUtterance = utterance;
  utterance.onstart = () => {
    $('#reactor-stage').dataset.state = 'speaking';
    $('#reactor-state').textContent = 'FALLBACK SPEAKING';
  };
  utterance.onend = () => {
    browserFallbackUtterance = null;
    $('#reactor-stage').dataset.state = 'standby';
    $('#reactor-state').textContent = 'STANDBY';
  };
  window.speechSynthesis.speak(utterance);
  systemNotice('Fish Audio unavailable; speaking with the browser voice fallback. It is not the configured Fish voice.');
}

async function speakResponse(text) {
  if (voiceMuted) return;
  try {
    const response = await fetch('/api/voice/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    if (!response.ok) {
      const data = await response.json();
      speakWithBrowserFallback(text);
      return;
    }

    stopSpeaking();
    const blob = await response.blob();
    ultronAudio = new Audio(URL.createObjectURL(blob));
    ultronAudio.onended = () => {
      URL.revokeObjectURL(ultronAudio.src);
      ultronAudio = null;
      $('#reactor-stage').dataset.state = 'standby';
      $('#reactor-state').textContent = 'STANDBY';
    };
    $('#reactor-stage').dataset.state = 'speaking';
    $('#reactor-state').textContent = 'SPEAKING';
    await ultronAudio.play();
  } catch {
    systemNotice('Speech playback failed or the browser blocked audio.');
  }
}

function createSpeechRecognition() {
  const SpeechRecognitionApi = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognitionApi) return null;

  const recognition = new SpeechRecognitionApi();
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.lang = 'en-GB';

  recognition.onstart = () => {
    isListening = true;
    $('#reactor-stage').dataset.state = 'listening';
    $('#reactor-state').textContent = 'LISTENING';
    $('#voice-status').textContent = 'Listening…';
    $('.voice-copy small').textContent = 'Speak naturally. Release will send your command.';
    $('#voice-button').classList.add('is-listening');
  };

  recognition.onresult = (event) => {
    let interim = '';
    let finalText = '';
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const transcript = event.results[index][0].transcript.trim();
      if (event.results[index].isFinal) finalText += `${transcript} `;
      else interim += transcript;
    }

    const liveText = (finalText || interim).trim();
    if (liveText) {
      $('#chat-input').value = liveText;
      $('#chat-input').style.height = 'auto';
      $('#chat-input').style.height = `${Math.min($('#chat-input').scrollHeight, 100)}px`;
      $('#voice-status').textContent = liveText;
    }

    if (finalText.trim()) {
      const normalized = finalText.trim();
      if (wakeWordAwaitingCommand) {
        wakeWordAwaitingCommand = false;
        startVoiceTurn(normalized);
      } else {
        const containsWakeWord = /^hey\s+ultron\b/i.test(normalized);
        if ($('#wake-setting').checked && !containsWakeWord) {
          $('#voice-status').textContent = 'Say Hey U.L.T.R.O.N. first';
          return;
        }
        startVoiceTurn(normalized.replace(/^hey\s+(?:u\.?l?\.?t?\.?r?\.?o?\.?n?\.?|ultron)[,\s]?/i, '').trim());
      }
    }
  };

  recognition.onend = () => {
    isListening = false;
    $('#voice-button').classList.remove('is-listening');
    if ($('#reactor-stage').dataset.state === 'listening') {
      $('#reactor-stage').dataset.state = 'standby';
      $('#reactor-state').textContent = 'STANDBY';
      $('#voice-status').textContent = 'Microphone ready';
      $('.voice-copy small').textContent = 'Press the microphone to speak.';
    }
  };

  recognition.onerror = (event) => {
    const messages = {
      'not-allowed': 'Microphone permission was denied. Allow microphone access in browser settings.',
      'service-not-allowed': 'Browser speech recognition is blocked by this browser or device policy.',
      'no-speech': 'No speech was detected. Press the microphone to try again.',
      'audio-capture': 'No microphone was found or it could not be accessed.',
      'network': 'Browser speech recognition requires network access and may use the browser provider.'
    };
    const message = messages[event.error] || `Speech recognition stopped: ${event.error}.`;
    systemNotice(message);
    recordActivity('Speech recognition error', '—');
  };

  return recognition;
}

function startListening({ wakeCommand = false } = {}) {
  stopSpeaking();
  wakeWordAwaitingCommand = wakeCommand;
  if (!speechRecognition) {
    systemNotice('Speech recognition is not supported in this browser. Use Chrome or Edge for microphone transcription.');
    return;
  }
  if (isListening) {
    speechRecognition.stop();
    return;
  }

  try {
    speechRecognition.start();
  } catch {
    systemNotice('Microphone recognition could not start. Check browser microphone permissions.');
  }
}

function startVoiceTurn(transcript) {
  if (!transcript) {
    systemNotice('No command was transcribed. Please try again.');
    return;
  }
  $('#chat-input').value = transcript;
  $('#chat-form').requestSubmit();
}

async function refreshMemories() {
  const list = $('#memory-list');
  list.textContent = 'Loading memories…';
  try {
    const response = await fetch('/api/memories');
    if (!response.ok) throw new Error('Memory list unavailable');
    const data = await response.json();
    list.replaceChildren();
    if (!data.memories.length) {
      const empty = document.createElement('p');
      empty.textContent = 'No stored memories.';
      list.append(empty);
      return;
    }
    data.memories.forEach((memory) => {
      const item = document.createElement('div');
      item.className = 'memory-item';
      const copy = document.createElement('span');
      const title = document.createElement('b');
      title.textContent = memory.category;
      const content = document.createElement('small');
      content.textContent = memory.content;
      copy.append(title, content);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'DELETE';
      remove.addEventListener('click', async () => {
        const deleted = await fetch('/api/memories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deleteId: memory.id })
        });
        if (deleted.ok) {
          item.remove();
          showToast('Memory deleted.');
        } else {
          showToast('Memory could not be deleted.');
        }
      });
      item.append(copy, remove);
      list.append(item);
    });
  } catch {
    list.textContent = 'Memory service unavailable.';
  }
}

async function saveBackendSettings() {
  const payload = {
    theme: $('#theme-setting').value,
    reduceMotion: $('#motion-setting').checked === false,
    wakeWord: $('#wake-setting').checked,
    memoryEnabled: $('#memory-setting').checked,
    speechSpeed: 1,
    voiceVolume: 1
  };
  try {
    await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch {
    // Browser preferences remain usable even if the backend is offline.
  }
}

function initialize() {
  updateClock();
  window.setInterval(updateClock, 1000);
  $('#cpu-value').textContent = 'HOST DATA';
  $('#memory-value').textContent = 'HOST DATA';
  $('#network-value').textContent = 'NOT EXPOSED';
  loadPreferences();
  syncBackendStatus();

  $('#open-settings').addEventListener('click', () => { openSettings(); void refreshMemories(); });
  $('#open-settings-secondary').addEventListener('click', () => { openSettings(); void refreshMemories(); });
  $('#done-settings').addEventListener('click', () => $('#settings-dialog').close());
  $('#create-ultron-agent').addEventListener('click', async () => {
    $('#create-ultron-agent').disabled = true;
    try {
      const response = await fetch('/api/voice-agent/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstMessage: 'Good evening, Sir. U.L.T.R.O.N. is online. How may I assist?' })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.setup || data.error || data.details || 'Agent creation failed');
      showToast(`U.L.T.R.O.N. published. Set FISH_AGENT_ID=${data.agentId} in .env and restart.`);
      $('#create-ultron-agent').textContent = 'AGENT CREATED';
    } catch (error) {
      showToast(error.message);
    } finally {
      $('#create-ultron-agent').disabled = false;
    }
  });
  $('#refresh-memories').addEventListener('click', refreshMemories);
  ['#theme-setting', '#motion-setting', '#wake-setting', '#memory-setting'].forEach((selector) => {
    $(selector).addEventListener('change', applyPreferences);
  });

  speechRecognition = createSpeechRecognition();
  if (!speechRecognition) {
    $('#voice-status').textContent = 'Speech recognition unavailable';
    $('.voice-copy small').textContent = 'Use Chrome or Edge for browser microphone transcription.';
  }
  if (speechRecognition) {
    $('#voice-status').textContent = 'Microphone ready';
  }
  $('#voice-button').addEventListener('click', () => startListening({ wakeCommand: $('#wake-setting').checked }));
  $('#mic-status').addEventListener('click', () => startListening({ wakeCommand: $('#wake-setting').checked }));
  $('#voice-info').addEventListener('click', () => showToast('Set FISH_REFERENCE_ID in .env to enable the configured U.L.T.R.O.N. voice.'));
  $('#stop-speaking').addEventListener('click', () => {
    stopSpeaking();
    showToast('Speech playback stopped.');
  });
  $('#mute-speaking').addEventListener('click', () => {
    voiceMuted = !voiceMuted;
    $('#mute-speaking').textContent = voiceMuted ? 'UNMUTE' : 'MUTE';
    if (voiceMuted) stopSpeaking();
    showToast(voiceMuted ? 'U.L.T.R.O.N. speech muted.' : 'U.L.T.R.O.N. speech unmuted.');
  });

  $$('.quick-card').forEach((button) => {
    button.addEventListener('click', () => runQuickCommand(button.dataset.command));
  });

  $('#chat-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = $('#chat-input');
    const text = input.value.trim();
    if (!text) return;
    appendMessage(text, 'user-message');
    input.value = '';
    input.style.height = '';

    const submitButton = $('#chat-form button[type="submit"]');
    submitButton.disabled = true;
    $('#reactor-stage').dataset.state = 'processing';
    $('#reactor-state').textContent = 'PROCESSING';
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text })
      });
      const data = await response.json();
      if (!response.ok) {
        const detail = data.setup || data.error || 'The request failed.';
        systemNotice(detail);
        recordActivity('Chat request failed', '—');
        $('#reactor-stage').dataset.state = 'error';
        $('#reactor-state').textContent = 'ERROR';
        return;
      }
      appendMessage(data.message, 'assistant-message');
      recordActivity(`Response received · ${data.model}`);
      void speakResponse(data.message);
    } catch {
      systemNotice('The backend is unreachable. The message was not sent to OpenAI.');
      recordActivity('Backend unreachable', '—');
      $('#reactor-stage').dataset.state = 'error';
      $('#reactor-state').textContent = 'ERROR';
    } finally {
      submitButton.disabled = false;
    }
  });

  $('#chat-input').addEventListener('input', (event) => {
    const input = event.currentTarget;
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, 100)}px`;
  });
  $('#chat-input').addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      $('#chat-form').requestSubmit();
    }
  });

  $('#clear-chat').addEventListener('click', () => {
    $('#chat-feed').replaceChildren();
    appendMessage('Conversation cleared. The AI backend is not connected, so no remote conversation history exists.', 'assistant-message');
    recordActivity('Local conversation cleared');
  });

  $('#wake-setting').addEventListener('change', () => {
    if ($('#wake-setting').checked) {
      showToast('Wake-word preference saved. Press the microphone and say Hey U.L.T.R.O.N. to activate a turn.');
    }
  });
}

initialize();
