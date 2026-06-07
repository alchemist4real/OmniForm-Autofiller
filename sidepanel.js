// CW4ZY GFORM — sidepanel.js v2
// by alchemist4real
// PERSISTENT sidebar — state never dies, rating saved to chrome.storage

// ── State ─────────────────────────────────────────
let selectedRating = 4; // default — loaded from storage immediately
let logLines = [];
let pageCount = 0;
let isOnForm = false;

// ── DOM refs ──────────────────────────────────────
const dot         = document.getElementById('dot');
const dotStatus   = document.getElementById('dotStatus');
const logArea     = document.getElementById('logArea');
const logEmpty    = document.getElementById('logEmpty');
const formBadge   = document.getElementById('formBadge');
const formBadgeText = document.getElementById('formBadgeText');
const pageCounter = document.getElementById('pageCounter');
const ratingDesc  = document.getElementById('ratingDesc');

const RATING_LABELS = {
  1: 'Sangat Kurang',
  2: 'Kurang',
  3: 'Cukup',
  4: 'Baik',
  5: 'Sangat Baik',
};

// ── Load saved rating from storage ────────────────
chrome.storage.local.get(['ratingCol'], (res) => {
  const saved = res.ratingCol;
  if (saved && saved >= 1 && saved <= 5) {
    selectedRating = saved;
  }
  applyRatingUI(selectedRating);
});

// ── Apply rating visually ─────────────────────────
function applyRatingUI(col) {
  // Buttons
  document.querySelectorAll('.r-btn').forEach(b => {
    b.classList.toggle('selected', parseInt(b.dataset.val) === col);
  });
  // Map items
  document.querySelectorAll('.rating-map-item').forEach(item => {
    item.classList.toggle('active', parseInt(item.dataset.col) === col);
  });
  // Desc
  ratingDesc.textContent = RATING_LABELS[col] || '';
}

// ── Rating buttons ─────────────────────────────────
document.querySelectorAll('.r-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const val = parseInt(btn.dataset.val);
    selectedRating = val;
    applyRatingUI(val);
    // Persist to storage so it survives sidebar close/reopen
    chrome.storage.local.set({ ratingCol: val });
    addLog(`rating → ${val} (${RATING_LABELS[val]})`, 'info');
  });
});

// ── Log ───────────────────────────────────────────
function now() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}`;
}

function addLog(text, type = 'info') {
  logEmpty.style.display = 'none';

  const line = document.createElement('div');
  line.className = `log-line ${type}`;
  line.innerHTML = `<span class="log-ts">${now()}</span><span class="log-text">${text}</span>`;

  // Prepend (newest on top)
  logArea.insertBefore(line, logEmpty.nextSibling || logArea.firstChild);
  logLines.push(line);

  // Keep last 40 lines
  if (logLines.length > 40) {
    const old = logLines.shift();
    old.remove();
  }

  // Dot state
  setDot(type);
}

function setDot(type) {
  dot.className = 'status-dot';
  dotStatus.textContent = type;

  if (type === 'done') {
    dot.classList.add('done');
    setTimeout(() => { dot.className = 'status-dot'; dotStatus.textContent = 'idle'; }, 3000);
  } else if (type === 'warn') {
    dot.classList.add('warn');
  } else if (type === 'ok' || type === 'action' || type === 'info') {
    dot.classList.add('active', 'scanning');
    clearTimeout(dot._scanTO);
    dot._scanTO = setTimeout(() => {
      dot.classList.remove('scanning');
    }, 1500);
  }
}

// Clear log
document.getElementById('btnClear').addEventListener('click', () => {
  logLines.forEach(l => l.remove());
  logLines = [];
  logEmpty.style.display = '';
  dot.className = 'status-dot';
  dotStatus.textContent = 'idle';
});

// ── Form tab detection ─────────────────────────────
async function getFormTab() {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0];
    if (tab?.url?.includes('docs.google.com/forms')) return tab;
    return null;
  } catch { return null; }
}

async function recheckForm() {
  const tab = await getFormTab();
  isOnForm = !!tab;

  if (isOnForm) {
    document.getElementById('main-ui').style.display = 'flex';
    document.getElementById('not-form-ui').style.display = 'none';
    formBadge.className = 'badge badge-ok';
    formBadgeText.textContent = 'form detected';
    document.getElementById('btnRun').disabled = false;
    document.getElementById('btnFill').disabled = false;
  } else {
    document.getElementById('main-ui').style.display = 'flex';
    document.getElementById('not-form-ui').style.display = 'none';
    formBadge.className = 'badge badge-err';
    formBadgeText.textContent = 'not on a google form';
    document.getElementById('btnRun').disabled = true;
    document.getElementById('btnFill').disabled = true;
  }
}

document.getElementById('btnRecheck').addEventListener('click', recheckForm);

// Re-check whenever tab changes focus
chrome.tabs.onActivated.addListener(() => recheckForm());
chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === 'complete') recheckForm();
});

// ── Send action to content script ─────────────────
async function sendAction(action) {
  const tab = await getFormTab();

  if (!tab) {
    recheckForm();
    addLog('no google form found in active tab', 'warn');
    return;
  }

  // Double-check rating before sending — CRITICAL
  const col = (typeof selectedRating === 'number' && selectedRating >= 1 && selectedRating <= 5)
    ? selectedRating : 4;

  addLog(`${action} — col ${col} (${RATING_LABELS[col]})`, 'info');

  // Inject content script (safe: won't re-register due to guard in content.js)
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js'],
    });
  } catch (_) { /* already injected = ok */ }

  chrome.tabs.sendMessage(tab.id, { action, ratingCol: col }, (resp) => {
    if (chrome.runtime.lastError) {
      addLog('inject failed — refresh the form tab', 'warn');
    }
  });

  if (action === 'run') {
    pageCount = 0;
  }
}

// ── Listen for logs from content script ───────────
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'log') {
    addLog(msg.text, msg.logType);

    // Track page advances
    if (msg.logType === 'action' && /berikutnya|next/i.test(msg.text)) {
      pageCount++;
      pageCounter.textContent = `page ${pageCount + 1}`;
    }
    if (msg.logType === 'done' && /submitted/i.test(msg.text)) {
      pageCounter.textContent = `done ✓`;
    }
  }
});

// ── Buttons ───────────────────────────────────────
document.getElementById('btnRun').addEventListener('click', () => sendAction('run'));
document.getElementById('btnFill').addEventListener('click', () => sendAction('fillOnly'));

// ── Init ──────────────────────────────────────────
recheckForm();
formBadgeText.textContent = 'checking...';
