const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const clockOptions = { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false };
const dateOptions = { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' };
let toastTimer;
let jarvisAudio = null;
let voiceMuted = false;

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
  avatar.textContent = kind === 'user-message' ? 'S' : 'J';
  const body = document.createElement('div');
  body.className = 'message-body';
  const meta = document.createElement('div');
  meta.className = 'message-meta';
  const author = document.createElement('b');
  author.textContent = kind === 'user-message' ? 'YOU' : 'J.A.R.V.I.S.';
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
    systemNotice('Internet search is not available yet. The search service will be connected in a later phase; no results have been retrieved.');
    recordActivity('Search requested · unavailable', '—');
  }
}

function loadPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem('jarvis-ui-preferences') || '{}');
    $('#theme-setting').value = saved.theme === 'dim' ? 'dim' : 'blue';
    $('#motion-setting').checked = saved.reduceMotion !== true;
    $('#wake-setting').checked = saved.wakeWord === true;
    applyPreferences();
  } catch {
    localStorage.removeItem('jarvis-ui-preferences');
  }
}

function applyPreferences() {
  const theme = $('#theme-setting').value;
  const reduceMotion = !$('#motion-setting').checked;
  document.body.classList.toggle('theme-dim', theme === 'dim');
  document.body.classList.toggle('reduce-motion', reduceMotion);
  try {
    localStorage.setItem('jarvis-ui-preferences', JSON.stringify({
      theme,
      reduceMotion,
      wakeWord: $('#wake-setting').checked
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

    const voiceResponse = await fetch('/api/voice/config');
    if (voiceResponse.ok) {
      const voice = await voiceResponse.json();
      $('#voice-status').textContent = voice.configured ? 'Fish Audio ready' : 'Voice reference not configured';
      $('.voice-copy small').textContent = voice.referenceConfigured
        ? `${voice.model} voice service ready`
        : 'Select an approved voice reference in Fish Audio.';
    }
  } catch {
    showToast('Backend is not reachable. The interface remains in local preview mode.');
  }
}

function stopSpeaking() {
  if (jarvisAudio) {
    jarvisAudio.pause();
    jarvisAudio.currentTime = 0;
    if (jarvisAudio.src) URL.revokeObjectURL(jarvisAudio.src);
    jarvisAudio = null;
  }
  $('#reactor-stage').dataset.state = 'standby';
  $('#reactor-state').textContent = 'STANDBY';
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
      systemNotice(data.setup || data.error || 'Fish Audio could not generate speech.');
      return;
    }

    stopSpeaking();
    const blob = await response.blob();
    jarvisAudio = new Audio(URL.createObjectURL(blob));
    jarvisAudio.onended = () => {
      URL.revokeObjectURL(jarvisAudio.src);
      jarvisAudio = null;
      $('#reactor-stage').dataset.state = 'standby';
      $('#reactor-state').textContent = 'STANDBY';
    };
    $('#reactor-stage').dataset.state = 'speaking';
    $('#reactor-state').textContent = 'SPEAKING';
    await jarvisAudio.play();
  } catch {
    systemNotice('Speech playback failed or the browser blocked audio.');
  }
}

async function saveBackendSettings() {
  const payload = {
    theme: $('#theme-setting').value,
    reduceMotion: $('#motion-setting').checked === false,
    wakeWord: $('#wake-setting').checked,
    memoryEnabled: true,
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

  $('#open-settings').addEventListener('click', openSettings);
  $('#open-settings-secondary').addEventListener('click', openSettings);
  $('#done-settings').addEventListener('click', () => $('#settings-dialog').close());
  ['#theme-setting', '#motion-setting', '#wake-setting'].forEach((selector) => {
    $(selector).addEventListener('change', applyPreferences);
  });

  $('#voice-button').addEventListener('click', () => showToast('Voice interaction is not connected yet. No microphone has been activated.'));
  $('#mic-status').addEventListener('click', () => showToast('Voice services will be configured in a later phase.'));
  $('#voice-info').addEventListener('click', () => showToast('Set FISH_REFERENCE_ID in .env to enable the configured JARVIS voice.'));
  $('#stop-speaking').addEventListener('click', () => {
    stopSpeaking();
    showToast('Speech playback stopped.');
  });
  $('#mute-speaking').addEventListener('click', () => {
    voiceMuted = !voiceMuted;
    $('#mute-speaking').textContent = voiceMuted ? 'UNMUTE' : 'MUTE';
    if (voiceMuted) stopSpeaking();
    showToast(voiceMuted ? 'JARVIS speech muted.' : 'JARVIS speech unmuted.');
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
      showToast('Wake-word preference saved. Listening is not active in this phase.');
    }
  });
}

initialize();
