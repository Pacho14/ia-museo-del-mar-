/* ═══════════════════════════════════════════════════
   app.js — Main application logic
   Handles: routing, chat, API calls, UI glue
═══════════════════════════════════════════════════ */

// ─── Conversation history ──────────────────────────
let conversationHistory = [];

// ─── Section routing ──────────────────────────────
function showSection(name) {
  const sections = { tour: 'sectionTour', pieces: 'sectionPieces', admin: 'sectionAdmin' };
  Object.entries(sections).forEach(([key, id]) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (key === name) {
      el.classList.remove('hidden');
      el.classList.add('flex');
    } else {
      el.classList.add('hidden');
      el.classList.remove('flex');
    }
  });

  // Update nav active state
  document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
  const map = { tour: 0, pieces: 1, admin: 2 };
  const btns = document.querySelectorAll('.nav-btn');
  if (btns[map[name]]) btns[map[name]].classList.add('active');

  if (name === 'pieces') { renderPieces(); }
  if (name === 'admin')  { renderAdminPieces(); populateAdminConfig(); }
}

function populateAdminConfig() {
  const config = loadAPIConfig();
  const provEl = document.getElementById('aiProvider');
  const keyEl  = document.getElementById('apiKeyInput');
  if (provEl) provEl.value = config.provider || 'openai';
  if (keyEl && config.apiKey) keyEl.value = config.apiKey;
}

// ─── Append message to chat ───────────────────────
function appendMessage(role, text) {
  const container = document.getElementById('chatMessages');
  if (!container) return;

  const wrap = document.createElement('div');
  wrap.className = role === 'nor' ? 'msg-nor' : 'msg-user';

  const label = document.createElement('span');
  label.className = 'msg-label';
  label.textContent = role === 'nor' ? 'NØR' : 'Tú';

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.textContent = text;

  if (role === 'nor') {
    wrap.appendChild(label);
    wrap.appendChild(bubble);
  } else {
    wrap.appendChild(bubble);
    wrap.appendChild(label);
  }

  container.appendChild(wrap);
  container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
}

// ─── Show / hide typing indicator ─────────────────
function setTyping(show) {
  const el = document.getElementById('typingIndicator');
  if (!el) return;
  el.classList.toggle('hidden', !show);
}

// ─── Handle textarea Enter key ─────────────────────
function handleInputKey(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
}

function autoResize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 128) + 'px';
}

// ─── Send message ──────────────────────────────────
async function sendMessage() {
  const input = document.getElementById('userInput');
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;

  input.value = '';
  input.style.height = 'auto';

  appendMessage('user', text);
  resetIdleTimer();

  // Add to conversation history
  conversationHistory.push({ role: 'user', content: text });

  setTyping(true);
  triggerNorEmotion('think');

  try {
    const reply = await callAI(conversationHistory);
    setTyping(false);
    appendMessage('nor', reply);
    if (window.speakTTS) window.speakTTS(reply);
    conversationHistory.push({ role: 'assistant', content: reply });

    // Limit history to last 20 turns
    if (conversationHistory.length > 40) {
      conversationHistory = conversationHistory.slice(-40);
    }

    triggerNorEmotion('speak');
    startMouthAnim();
    setTimeout(stopMouthAnim, 2800);
  } catch (err) {
    setTyping(false);
    appendMessage('nor', 'El canal se ha silenciado por un momento.');
    console.error('[NØR API error]', err);
  }
}

// ─── AI API call ───────────────────────────────────
async function callAI(history) {
  const config = loadAPIConfig();

  if (!config.apiKey) {
    // Dev offline fallback
    return offlineFallback(history[history.length - 1]?.content || '');
  }

  const systemPrompt = buildSystemPrompt();

  if (config.provider === 'openai') {
    return callOpenAI(config.apiKey, systemPrompt, history);
  } else if (config.provider === 'anthropic') {
    return callAnthropic(config.apiKey, systemPrompt, history);
  } else if (config.provider === 'openrouter') {
    return callOpenRouter(config.apiKey, systemPrompt, history);
  }

  return offlineFallback(history[history.length - 1]?.content || '');
}

// ─── OpenAI ───────────────────────────────────────
async function callOpenAI(apiKey, systemPrompt, history) {
  const messages = [
    { role: 'system', content: systemPrompt },
    ...history,
  ];

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o',
      messages,
      max_tokens: 200,
      temperature: 0.75,
    }),
  });

  if (!res.ok) throw new Error(`OpenAI ${res.status}`);
  const data = await res.json();
  return data.choices[0].message.content.trim();
}

// ─── Anthropic (Claude) ────────────────────────────
async function callAnthropic(apiKey, systemPrompt, history) {
  const messages = history.map(m => ({
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content: m.content,
  }));

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-3-5-sonnet-20241022',
      system: systemPrompt,
      messages,
      max_tokens: 200,
    }),
  });

  if (!res.ok) throw new Error(`Anthropic ${res.status}`);
  const data = await res.json();
  return data.content[0].text.trim();
}

// ─── OpenRouter ────────────────────────────────────
async function callOpenRouter(apiKey, systemPrompt, history) {
  const messages = [
    { role: 'system', content: systemPrompt },
    ...history,
  ];

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
      'HTTP-Referer': window.location.origin,
      'X-Title': 'Museo del Mar - NØR',
    },
    body: JSON.stringify({
      model: 'anthropic/claude-3.5-sonnet',
      messages,
      max_tokens: 200,
      temperature: 0.75,
    }),
  });

  if (!res.ok) throw new Error(`OpenRouter ${res.status}`);
  const data = await res.json();
  return data.choices[0].message.content.trim();
}

// ─── Offline fallback (no API key) ────────────────
function offlineFallback(input) {
  const lower = input.toLowerCase();

  if (lower.includes('colección') || lower.includes('pieza') || lower.includes('exhibición')) {
    const pieces = loadPieces();
    if (pieces.length) {
      return `Esta colección alberga ${pieces.length} piezas. Entre ellas: ${pieces.slice(0, 2).map(p => p.name).join(', ')}. Puedes explorarlas en la sección Colección.`;
    }
    return 'La colección está siendo preparada. Pronto habrá piezas para explorar.';
  }

  if (lower.includes('museo') || lower.includes('recorrido') || lower.includes('tour')) {
    return 'El Museo del Mar preserva el conocimiento de las profundidades. Cada pieza en esta colección tiene una historia que el océano no ha olvidado.';
  }

  const fallbacks = [
    'El canal se ha silenciado. Configura una API Key en el panel de administración para activar la conversación completa.',
    'Ese territorio permanece congelado para mí… pero podemos acercarnos con cautela.',
    'El océano guarda sus secretos. Configura una API Key para desbloquear la conversación.',
  ];
  return fallbacks[Math.floor(Math.random() * fallbacks.length)];
}

// ─── Toast notification ────────────────────────────
function showToast(msg) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = msg;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.transition = 'opacity 0.4s';
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 400);
  }, 2500);
}

// ─── Bootstrap ────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  showSection('tour');
  initNor();

  // Keyboard shortcut: Escape closes model viewer
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeViewer();
  });

  // Focus input on load
  setTimeout(() => {
    const input = document.getElementById('userInput');
    if (input) input.focus();
  }, 800);
});
