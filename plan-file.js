'use strict';

// ---------- Plan file ----------
// Optional link to a JSON file, such as plan.json in the repository, so the plan is shared through git
// rather than an online database (decision). Uses the File System Access API (Chrome and Edge only).
// The file handle is kept in IndexedDB; the browser asks again for access on each visit. While
// connected, every commit() also writes the file. PLAN_FILE_SYNC_KEY remembers the file text and the
// board as they were when last in sync, to tell which side changed since.

const PLAN_FILE_SYNC_KEY = 'planning-assistant:file-sync';
const PLAN_FILE_TYPES = [{ description: 'Planning Assistant plan', accept: { 'application/json': ['.json'] } }];
const planFile = {
  supported: 'showOpenFilePicker' in window && 'indexedDB' in window,
  handle: null,
  connected: false,
  error: '',
  lastModified: 0,
  saving: false,
  savedAt: 0,
  savedTimer: null,
  queue: Promise.resolve(),
};

function clearPlanFileFeedback() {
  clearTimeout(planFile.savedTimer);
  planFile.savedTimer = null;
  planFile.savedAt = 0;
  planFile.saving = false;
}

function handleStore(mode, op) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('planning-assistant', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('handles');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('handles', mode);
      const r = op(tx.objectStore('handles'));
      tx.oncomplete = () => { db.close(); resolve(r.result); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    };
  });
}

function readSync() {
  try {
    return JSON.parse(localStorage.getItem(PLAN_FILE_SYNC_KEY)) || {};
  } catch {
    return {};
  }
}
const writeSync = (file, board) => localStorage.setItem(PLAN_FILE_SYNC_KEY, JSON.stringify({ file, board }));
const isEmptyBoard = (s) => !s.sprints.length && !s.epics.length && !s.stories.length;

async function setPlanFile(handle) {
  clearPlanFileFeedback();
  planFile.handle = handle;
  planFile.connected = false;
  planFile.error = '';
  localStorage.removeItem(PLAN_FILE_SYNC_KEY);
  try {
    await handleStore('readwrite', (s) => (handle ? s.put(handle, 'plan') : s.delete('plan')));
  } catch { /* the link then lasts until the page is closed */ }
  renderPlanFile();
}

function planFileFailed(err) {
  clearPlanFileFeedback();
  planFile.connected = false;
  planFile.error = err.name === 'NotFoundError' ? 'the file was moved or deleted.' : err.message;
  renderPlanFile();
}

// File work runs one task at a time, so writes and checks never overlap.
function queuePlanFile(task) {
  planFile.queue = planFile.queue.then(task).catch(planFileFailed);
  return planFile.queue;
}

async function writePlanFile() {
  ensureCompatibleStorage();
  // Recheck even when timestamps match: external writers may preserve lastModified.
  const file = await planFile.handle.getFile();
  if (file.size > MAX_PLAN_BYTES) throw new PlanValidationError('file exceeds 10 MiB.');
  const existing = await file.text();
  if (existing.trim()) parsePlan(existing);
  clearPlanFileFeedback();
  planFile.saving = true;
  renderPlanFile();
  const text = serializePlan(state);
  const writable = await planFile.handle.createWritable();
  await writable.write(text);
  await writable.close();
  planFile.lastModified = (await planFile.handle.getFile()).lastModified;
  writeSync(text, text);
  planFile.saving = false;
  planFile.savedAt = Date.now();
  planFile.savedTimer = setTimeout(() => {
    planFile.savedTimer = null;
    renderPlanFile();
  }, 2400);
  renderPlanFile();
}

// Whichever side changed since they were last in sync wins; if both did (or they never were), the user picks.
async function syncPlanFile(file) {
  ensureCompatibleStorage();
  file = file || await planFile.handle.getFile();
  if (file.size > MAX_PLAN_BYTES) throw new PlanValidationError('file exceeds 10 MiB.');
  const text = await file.text();
  const data = text.trim() ? parsePlan(text) : null;
  const board = serializePlan(state);
  const sync = readSync();
  const fileChanged = text !== sync.file;
  const boardChanged = board !== sync.board;
  planFile.lastModified = file.lastModified;
  planFile.connected = true;
  planFile.error = '';
  let useFile = data && fileChanged && (!boardChanged || isEmptyBoard(state));
  if (data && fileChanged && !useFile && text !== board) {
    const name = planFile.handle.name;
    const choice = await choose({
      title: 'Which plan do you want to keep?',
      text: [sync.file
        ? `${name} and the board in this browser have both changed since they were last in sync.`
        : `${name} and the board in this browser are different.`,
      `Loading ${name} replaces the board in this browser. Keeping this board saves it over ${name}.`],
      choices: [{ label: 'Keep this board', value: 'board' }, null, { label: `Load ${name}`, value: 'file', class: 'primary' }],
    });
    if (!choice) {
      planFile.connected = false;
      renderPlanFile();
      return;
    }
    useFile = choice === 'file';
  }
  if (useFile) {
    clearPlanFileFeedback();
    state = normalizeState(data);
    save();
    writeSync(text, serializePlan(state));
    render();
  } else if (text !== board) {
    await writePlanFile();
  } else {
    writeSync(text, board);
  }
  renderPlanFile();
}

function savePlanFile() {
  if (!planFile.connected) return;
  queuePlanFile(async () => {
    if (!planFile.connected) return;
    const file = await planFile.handle.getFile();
    // Changed outside the app (e.g. by git pull) since the last read or write: don't overwrite it blindly.
    if (file.lastModified !== planFile.lastModified) await syncPlanFile(file);
    else await writePlanFile();
  });
}

// Picks up a newer file (e.g. after git pull) when the user comes back to the window.
function checkPlanFile() {
  if (!planFile.connected || dialog.open) return;
  queuePlanFile(async () => {
    if (!planFile.connected) return;
    const file = await planFile.handle.getFile();
    if (file.lastModified !== planFile.lastModified) await syncPlanFile(file);
  });
}

function reportPlanFileError() {
  if (planFile.error) alert(`Could not use ${planFile.handle.name}: ${planFile.error}`);
}

async function linkPlanFile(create) {
  let handle;
  try {
    handle = create
      ? await showSaveFilePicker({ suggestedName: 'plan.json', types: PLAN_FILE_TYPES })
      : (await showOpenFilePicker({ types: PLAN_FILE_TYPES }))[0];
    if (await handle.requestPermission({ mode: 'readwrite' }) !== 'granted') return;
  } catch (err) {
    if (err.name !== 'AbortError') alert(`Could not open the file: ${err.message}`);
    return;
  }
  await setPlanFile(handle);
  await queuePlanFile(() => syncPlanFile());
  reportPlanFileError();
}

async function reconnectPlanFile() {
  try {
    if (await planFile.handle.requestPermission({ mode: 'readwrite' }) !== 'granted') return;
  } catch (err) {
    planFileFailed(err);
    return;
  }
  await queuePlanFile(() => syncPlanFile());
  reportPlanFileError();
}

async function planFileClicked() {
  const name = planFile.handle?.name;
  if (name && !planFile.connected && !planFile.error) {
    reconnectPlanFile();
    return;
  }
  if (planFile.connected) {
    const choice = await choose({
      title: name,
      text: [
        `Every change on the board is saved to ${name}.`,
        'Before you start, get the latest version with git pull: the board loads it when you come back to this window. When you finish, commit and push the file so others get your changes.',
      ],
      choices: [{ label: 'Unlink', value: 'unlink', class: 'danger' }, null, { label: 'Link another file', value: 'link' }, { label: 'Close', class: 'primary' }],
    });
    if (choice === 'unlink') setPlanFile(null);
    if (choice !== 'link') return;
  }
  const choice = await choose({
    title: 'Link a plan file',
    text: [
      planFile.error && `Could not use ${name}: ${planFile.error}`,
      'Keep the plan in a JSON file, such as plan.json in the repository folder, so others can open it after a git pull. Every change on the board is saved to the file.',
      'Open the file if it already exists; otherwise create it from this board.',
    ],
    choices: [{ label: 'Cancel' }, null, { label: 'Create new file', value: 'create' }, { label: 'Open file', value: 'open', class: 'primary' }],
  });
  if (choice) linkPlanFile(choice === 'create');
}

function renderPlanFile() {
  const button = document.getElementById('plan-file');
  button.hidden = !planFile.supported;
  const name = planFile.handle?.name;
  const saving = planFile.connected && planFile.saving;
  const saved = planFile.connected && planFile.savedTimer !== null;
  const savedTime = planFile.savedAt ? new Date(planFile.savedAt).toLocaleTimeString() : '';
  const [label, title] = !name ? ['Link plan file', 'Keep the board in a JSON file, such as plan.json in the repository']
    : saving ? ['Saving…', `Saving to ${name} on this computer`]
      : planFile.connected ? [saved ? '✓ Saved' : `✓ ${name}`, savedTime
        ? `Last saved to ${name} at ${savedTime} on this computer. Commit and push to share on GitHub.`
        : `Every change is saved to ${name} on this computer. Commit and push to share on GitHub.`]
      : planFile.error ? [`⚠ ${name}`, `Could not use ${name}: ${planFile.error}`]
        : [`Open ${name}`, `Click to let the browser use ${name} again`];
  const labelElement = button.querySelector('.plan-file-label');
  if (labelElement.textContent !== label) labelElement.textContent = label;
  button.title = title;
  button.dataset.saveState = saving ? 'saving' : saved ? 'saved' : 'idle';
  button.classList.toggle('attention', Boolean(name) && !planFile.connected);
}

async function initPlanFile() {
  renderPlanFile();
  if (!planFile.supported) return;
  try {
    planFile.handle = (await handleStore('readonly', (s) => s.get('plan'))) || null;
  } catch {
    planFile.handle = null;
  }
  if (planFile.handle && await planFile.handle.queryPermission({ mode: 'readwrite' }) === 'granted') {
    await queuePlanFile(() => syncPlanFile());
  }
  renderPlanFile();
}
