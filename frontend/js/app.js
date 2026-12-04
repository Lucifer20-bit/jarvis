const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const clockOptions = { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false };
const dateOptions = { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' };
let toastTimer;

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
  } catch {
    $('#settings-saved').textContent = 'Browser storage unavailable';
  }
}

function initialize() {
  updateClock();
  window.setInterval(updateClock, 1000);
  $('#cpu-value').textContent = 'SIM 34%';
  $('#memory-value').textContent = 'SIM 58%';
  $('#network-value').textContent = 'SIMULATED';
  loadPreferences();

  $('#open-settings').addEventListener('click', openSettings);
  $('#open-settings-secondary').addEventListener('click', openSettings);
  $('#done-settings').addEventListener('click', () => $('#settings-dialog').close());
  ['#theme-setting', '#motion-setting', '#wake-setting'].forEach((selector) => {
    $(selector).addEventListener('change', applyPreferences);
  });

  $('#voice-button').addEventListener('click', () => showToast('Voice interaction is not connected yet. No microphone has been activated.'));
  $('#mic-status').addEventListener('click', () => showToast('Voice services will be configured in a later phase.'));
  $('#voice-info').addEventListener('click', () => showToast('Fish Audio and speech recognition setup is part of the voice integration phase.'));

  $$('.quick-card').forEach((button) => {
    button.addEventListener('click', () => runQuickCommand(button.dataset.command));
  });

  $('#chat-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = $('#chat-input');
    const text = input.value.trim();
    if (!text) return;
    appendMessage(text, 'user-message');
    input.value = '';
    input.style.height = '';
    systemNotice('Message is shown locally only; it was not sent to an AI service. Connect the backend to enable JARVIS conversations.');
    recordActivity('Local message entered · not sent', '—');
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
