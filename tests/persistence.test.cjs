'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const KEY = 'planning-assistant:v2';
const fixture = (version = 7) => JSON.stringify({
  version, products: [{ id: 'a', name: 'A', color: '#0969da' }],
  sprints: [{ id: 's', name: 'Sprint', start: '2026-12-07', end: '2026-12-18', capacity: 20 }],
  epics: [{ id: 'e', name: 'Topic', products: ['a'] }],
  stories: [{ id: 'x', title: 'Saved story', epicId: 'e', product: 'a', sprintId: 's', points: 5 }],
  ...(version > 7 ? { futureField: { mustSurvive: true } } : {}),
});

function browser(storage = new Map()) {
  const alerts = [];
  const nodes = { '.toolbar': {}, main: {}, dialog: { open: false, close() { this.open = false; } } };
  const context = vm.createContext({
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
    document: { getElementById: (id) => nodes[id], querySelector: (selector) => nodes[selector] },
    window: {}, TextEncoder, URL, alert: (text) => alerts.push(text),
    confirm() { throw new Error('Unexpected confirmation'); },
    setTimeout: () => 1, clearTimeout() {},
  });
  for (const name of ['core.js', 'app.js', 'plan-file.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', name), 'utf8'), context, { filename: name });
  }
  vm.runInContext('render = () => {}; renderPlanFile = () => {};', context);
  return { run: (source) => vm.runInContext(source, context), storage, alerts, nodes, context };
}

function fileHandle(text, modified = 1) {
  let writes = 0;
  return {
    name: 'synthetic-plan.json',
    get text() { return text; },
    get writes() { return writes; },
    replace(value) { text = value; },
    async getFile() { return { lastModified: modified, text: async () => text }; },
    async createWritable() {
      writes++;
      return { write: async (value) => { text = value; }, close: async () => {} };
    },
  };
}

test('startup restores previous-format browser data after date helpers initialize', () => {
  const b = browser(new Map([[KEY, fixture(6)]]));
  assert.equal(b.run('state.stories[0].title'), 'Saved story');
  assert.equal(b.run('state.stories[0].endSprintId'), 's');
  b.run('save()');
  assert.equal(JSON.parse(b.storage.get(KEY)).version, 7);
});

test('legacy storage key still migrates to current versioned browser storage', () => {
  const b = browser(new Map([['planning-assistant:v1', JSON.stringify({
    products: { legacy: { sprints: [], epics: [], stories: [] } },
  })]]));
  b.run('save()');
  assert.equal(JSON.parse(b.storage.get(KEY)).products[0].id, 'legacy');
});

test('unreadable browser JSON retains legacy fallback and can save the recovered plan', () => {
  const b = browser(new Map([[KEY, '{broken'], ['planning-assistant:v1', fixture(6)]]));
  assert.equal(b.run('state.stories[0].title'), 'Saved story');
  b.run('save()');
  assert.equal(JSON.parse(b.storage.get(KEY)).stories[0].title, 'Saved story');
});

test('newer local data blocks saving instead of falling back to an older plan', () => {
  const future = fixture(8);
  const b = browser(new Map([[KEY, future], ['planning-assistant:v1', fixture(6)]]));
  assert.equal(b.run('storageBlocked.name'), 'PlanVersionError');
  assert.throws(() => b.run('save()'), { name: 'PlanVersionError' });
  assert.equal(b.storage.get(KEY), future);
  assert.equal(b.nodes['.toolbar'].inert, true);
  assert.equal(b.nodes.main.inert, true);
  assert.match(b.alerts[0], /locked.*version 8/);
});

test('a newer app in another tab cannot have its browser data overwritten by a commit', () => {
  const b = browser(new Map([[KEY, fixture()]]));
  const future = fixture(8);
  b.storage.set(KEY, future);
  b.run('state.stories[0].title = "Old tab edit"; commit()');
  assert.equal(b.storage.get(KEY), future);
  assert.equal(b.run('storageBlocked.name'), 'PlanVersionError');
});

test('import rejects a future plan without replacement confirmation or local changes', async () => {
  const b = browser(new Map([[KEY, fixture()]]));
  b.context.imported = { text: async () => fixture(8) };
  await b.run('importData(imported)');
  assert.equal(b.storage.get(KEY), fixture());
  assert.equal(b.run('state.stories[0].title'), 'Saved story');
  assert.match(b.alerts[0], /Could not import.*version 8/);
});

test('malformed imported and linked items never replace storage or open a writable file', async () => {
  const invalid = JSON.parse(fixture());
  invalid.stories = [null];
  const text = JSON.stringify(invalid);
  const b = browser(new Map([[KEY, fixture()]]));
  b.context.imported = { text: async () => text };
  await b.run('importData(imported)');
  assert.equal(b.storage.get(KEY), fixture());
  assert.match(b.alerts[0], /Invalid plan/);
  const handle = fileHandle(text);
  b.context.handle = handle;
  await b.run('planFile.handle = handle; queuePlanFile(() => writePlanFile())');
  assert.equal(handle.writes, 0);
  assert.equal(handle.text, text);
  assert.match(b.run('planFile.error'), /Invalid plan/);
});

test('invalid browser plan locks editing rather than replacing its original text', () => {
  const raw = JSON.parse(fixture());
  raw.epics = [null];
  const text = JSON.stringify(raw);
  const b = browser(new Map([[KEY, text]]));
  assert.equal(b.run('storageBlocked.name'), 'PlanValidationError');
  assert.throws(() => b.run('save()'), { name: 'PlanValidationError' });
  assert.equal(b.storage.get(KEY), text);
});

test('connecting a newer plan fails explicitly without replacing board or file', async () => {
  const b = browser(new Map([[KEY, fixture()]]));
  const handle = fileHandle(fixture(8));
  b.context.handle = handle;
  await b.run('planFile.handle = handle; queuePlanFile(() => syncPlanFile())');
  assert.equal(handle.writes, 0);
  assert.equal(handle.text, fixture(8));
  assert.equal(b.storage.get(KEY), fixture());
  assert.equal(b.run('planFile.connected'), false);
  assert.match(b.run('planFile.error'), /version 8/);
});

test('automatic saves recheck future file versions even when lastModified does not change', async () => {
  const b = browser(new Map([[KEY, fixture()]]));
  const handle = fileHandle(fixture());
  b.context.handle = handle;
  b.run('planFile.handle = handle; planFile.connected = true; planFile.lastModified = 1');
  handle.replace(fixture(8));
  await b.run('savePlanFile(); planFile.queue');
  assert.equal(handle.writes, 0);
  assert.equal(handle.text, fixture(8));
  assert.equal(b.run('planFile.connected'), false);
  assert.match(b.run('planFile.error'), /version 8/);
});

test('previous-format linked plans load and save as v7 with their points intact', async () => {
  const b = browser();
  const handle = fileHandle(fixture(6));
  b.context.handle = handle;
  await b.run('planFile.handle = handle; queuePlanFile(() => syncPlanFile())');
  assert.equal(b.run('state.stories[0].points'), 5);
  assert.equal(b.run('planFile.connected'), true);
  await b.run('savePlanFile(); planFile.queue');
  assert.equal(JSON.parse(handle.text).version, 7);
  assert.equal(JSON.parse(handle.text).stories[0].endSprintId, 's');
  assert.equal(handle.writes, 1);
});
