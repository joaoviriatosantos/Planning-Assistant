'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeState, resolveProduct, resolveStoryProducts, assignStoryLanes,
  storiesInSprint, productLoads, sumPoints, workingDays, expectedCapacity, parseDays,
  serializePlan, parsePlan, PlanVersionError, PlanValidationError, safeHttpUrl, MAX_PLAN_BYTES, PLAN_LIMITS,
  packMarkerLines,
} = require('../core.js');

function plan() {
  return {
    version: 7,
    products: [{ id: 'a', name: 'A', color: '#0969da' }, { id: 'b', name: 'B', color: '#8250df' }],
    sprints: [
      { id: 's1', start: '2026-12-07', end: '2026-12-18', capacity: 40 },
      { id: 's2', start: '2026-12-21', end: '2027-01-01', capacity: 40 },
      { id: 's3', start: '2027-01-04', end: '2027-01-15', capacity: 40 },
    ],
    epics: [{ id: 'e', name: 'Topic', products: ['a', 'b'] }],
    stories: [{ id: 'x', title: 'Story', points: 12, epicId: 'e', product: 'a', sprintId: 's1' }],
  };
}

test('v1 migration merges dated sprints and retains both products and story assignments', () => {
  const sprint = { start: '2026-12-07', end: '2026-12-18' };
  const s = normalizeState({ products: {
    a: { jiraBaseUrl: 'https://example.test', sprints: [{ ...sprint, id: 's1' }],
      epics: [{ id: 'e1', name: 'A topic' }], stories: [{ id: 'x', epicId: 'e1', sprintId: 's1', points: 3 }] },
    b: { sprints: [{ ...sprint, id: 's2' }],
      epics: [{ id: 'e2', name: 'B topic' }], stories: [{ id: 'y', epicId: 'e2', sprintId: 's2', points: 5 }] },
  } });
  assert.equal(s.sprints.length, 1);
  assert.equal(s.jiraBaseUrl, 'https://example.test');
  assert.deepEqual(s.epics.map((e) => e.products), [['a'], ['b']]);
  assert.deepEqual(s.stories.map((story) => [story.product, story.sprintId, story.endSprintId, story.points]),
    [['a', 's1', 's1', 3], ['b', 's1', 's1', 5]]);
});

test('unversioned plans rebuild products, single-sprint ranges and missing topic membership', () => {
  const raw = plan();
  delete raw.version;
  delete raw.products;
  raw.epics[0] = { id: 'e', name: 'Old topic', product: 'legacy' };
  raw.stories[0].product = 'legacy';
  raw.stories.push({ id: 'orphan', epicId: 'deleted', product: 'other', sprintId: 's2', points: 2 });
  const s = normalizeState(raw);
  assert.deepEqual(s.products.map((p) => p.id), ['legacy', 'other']);
  assert.deepEqual(s.epics[0].products, ['legacy']);
  assert.equal(s.stories[0].endSprintId, 's1');
  assert.equal(s.stories[1].epicId, null);
  assert.equal(s.stories[1].product, 'other');
});

test('v4 ranges and points survive lane migration, including reversed or missing endpoints', () => {
  const raw = plan();
  raw.version = 4;
  raw.stories[0].endSprintId = 's3';
  raw.stories.push({ ...raw.stories[0], id: 'y', sprintId: 's3', endSprintId: 's2', points: 5 });
  raw.stories.push({ ...raw.stories[0], id: 'z', endSprintId: 'missing', points: 2 });
  const s = normalizeState(raw);
  assert.deepEqual(s.stories.map((story) => [story.sprintId, story.endSprintId, story.points, story.lane]),
    [['s1', 's3', 12, 0], ['s2', 's3', 5, 1], ['s1', 's1', 2, 1]]);
});

test('v6 migration preserves shared assignments and saved lanes without inventing markers', () => {
  const raw = plan();
  raw.version = 6;
  Object.assign(raw.stories[0], { product: null, endSprintId: 's2', lane: 3 });
  const s = normalizeState(raw);
  assert.deepEqual(s.epics[0].markers, []);
  assert.deepEqual(
    [s.stories[0].product, s.stories[0].endSprintId, s.stories[0].lane, s.stories[0].points],
    [null, 's2', 3, 12],
  );
  assert.deepEqual(normalizeState(parsePlan(serializePlan(s))), s);
});

test('v7 round trips markers and capacity inputs and removes invalid legacy values', () => {
  const raw = plan();
  const marker = { id: 'm', name: 'PROD', date: '2026-12-16', color: 'green' };
  raw.epics[0].markers = [marker, { ...marker, date: '2026-02-30' }, { ...marker, color: 'purple' }];
  raw.sprints[0].capacityCalc = { perPerson: 8, daysOff: [0, 1.5] };
  raw.sprints[1].capacityCalc = { perPerson: 0, daysOff: [1] };
  const s = normalizeState(raw);
  assert.deepEqual(s.epics[0].markers, [marker]);
  assert.equal(s.sprints[0].capacityCalc.holidays, 0);
  assert.equal(s.sprints[1].capacityCalc, undefined);
  assert.deepEqual(normalizeState(parsePlan(serializePlan(s))), s);
});

test('shared membership follows topics, becomes specific on one product, and never arises implicitly', () => {
  const raw = plan();
  raw.stories[0].product = null;
  let s = normalizeState(raw);
  assert.deepEqual(resolveStoryProducts(s.stories[0], s), ['a', 'b']);
  s.epics[0].products = ['b'];
  s = normalizeState(s);
  assert.equal(s.stories[0].product, 'b');
  assert.equal(resolveProduct({ products: ['a', 'b'] }, 'a', 'b'), 'a');
  assert.equal(resolveProduct({ products: ['a', 'b'] }, undefined, 'b'), 'b');
  assert.equal(resolveProduct({ products: ['a', 'b'] }, undefined), 'a');
  assert.equal(resolveProduct({ products: ['a', 'b'] }, null), null);
  s.stories[0].epicId = null;
  s.stories[0].product = null;
  assert.equal(normalizeState(s).stories[0].product, 'a');
});

test('lanes reserve hidden products and gaps, share non-overlapping space and isolate topics', () => {
  const s = plan();
  s.stories = [
    { ...s.stories[0], id: 'missing', product: 'b' },
    { ...s.stories[0], id: 'saved', lane: 0 },
    { ...s.stories[0], id: 'gap', lane: 3 },
    { ...s.stories[0], id: 'later', sprintId: 's2', lane: 0 },
    { ...s.stories[0], id: 'other-topic', epicId: null, lane: 0 },
  ];
  assignStoryLanes(s);
  assert.deepEqual(s.stories.map((story) => story.lane), [1, 0, 3, 0, 0]);
  s.stories[0].lane = 0;
  assignStoryLanes(s, 'missing');
  assert.deepEqual(s.stories.map((story) => story.lane), [0, 1, 3, 0, 0]);
});

test('inclusive range endpoints collide even when only their boundary sprint overlaps', () => {
  const s = plan();
  s.stories[0].endSprintId = 's2';
  s.stories.push({ ...s.stories[0], id: 'y', sprintId: 's2', endSprintId: 's3' });
  assignStoryLanes(s);
  assert.deepEqual(s.stories.map((story) => story.lane), [0, 1]);
});

test('markers in distant sprints share one line instead of stacking by index', () => {
  assert.deepEqual(packMarkerLines([{ left: 100, right: 140 }, { left: 500, right: 540 }]),
    { lines: [0, 0], lineCount: 1 });
});

test('overlapping marker extents wrap, while later markers reuse the first available line', () => {
  assert.deepEqual(packMarkerLines([
    { left: 70, right: 130 },
    { left: 70, right: 170 },
    { left: 160, right: 200 },
    { left: 155, right: 215 },
  ]), { lines: [0, 1, 0, 2], lineCount: 3 });
});

test('marker packing leaves an eight-pixel gap and stacks labels just inside it', () => {
  assert.deepEqual(packMarkerLines([{ left: 0, right: 40 }, { left: 48, right: 80 }]),
    { lines: [0, 0], lineCount: 1 });
  assert.deepEqual(packMarkerLines([{ left: 0, right: 40 }, { left: 47.9, right: 80 }]),
    { lines: [0, 1], lineCount: 2 });
});

test('capacity splits total points over chronological sprints then products without duplication', () => {
  const raw = plan();
  Object.assign(raw.stories[0], { product: null, endSprintId: 's3' });
  raw.stories.push({ ...raw.stories[0], id: 'y', product: 'a', points: 3, endSprintId: 's1' });
  raw.sprints.reverse();
  const s = normalizeState(raw);
  const first = storiesInSprint(s, 's1');
  assert.equal(sumPoints(first), 7);
  assert.deepEqual(productLoads(first, s), [{ product: 'a', pts: 5 }, { product: 'b', pts: 2 }]);
  assert.equal(s.sprints.reduce((total, sp) => total + sumPoints(storiesInSprint(s, sp.id)), 0), 15);
  assert.equal(sumPoints(storiesInSprint(s, 's2')), 4);
});

test('capacity calculator handles weekdays, half days, holidays, rounding and no working days', () => {
  assert.equal(workingDays({ start: '2026-12-07', end: '2026-12-18' }), 10);
  assert.equal(workingDays({ start: '2026-12-12', end: '2026-12-13' }), 0);
  assert.equal(expectedCapacity(8, [0, 1.5, 20], 10, 1), 13);
  assert.equal(expectedCapacity(8, [0], 0), 0);
  assert.equal(parseDays('1,5'), 1.5);
  assert.equal(parseDays('0.5'), 0.5);
  assert.ok(Number.isNaN(parseDays('1.25')));
  assert.equal(workingDays({ start: '9999-12-31', end: '9999-12-31' }), 1);
  const raw = plan();
  raw.sprints[0].capacityCalc = { perPerson: '1e999', daysOff: [0] };
  assert.equal(normalizeState(raw).sprints[0].capacityCalc, undefined);
});

test('future and malformed format versions are rejected before normalizing or serializing', () => {
  for (const version of [8, 999, '8', null, 0, 7.5]) {
    const raw = { ...plan(), version, futureField: { preserve: true } };
    const before = JSON.stringify(raw);
    assert.throws(() => parsePlan(before), PlanVersionError);
    assert.throws(() => normalizeState(raw), PlanVersionError);
    assert.throws(() => serializePlan(raw), PlanVersionError);
    assert.equal(JSON.stringify(raw), before);
  }
});

test('malformed items, excessive text, counts and dates are rejected explicitly', () => {
  for (const change of [
    (s) => { s.stories.push(null); },
    (s) => { s.stories[0].title = {}; },
    (s) => { s.stories[0].title = 'x'.repeat(501); },
    (s) => { s.sprints[0].start = 123; },
    (s) => { s.sprints[0].end = '9999-12-31'; },
    (s) => { s.stories[0].lane = 10001; },
    (s) => { s.stories[0].points = -1; },
    (s) => { s.epics = Array(PLAN_LIMITS.epics + 1).fill(s.epics[0]); },
    (s) => { s.stories.push({ ...s.stories[0] }); },
    (s) => { s.epics[0].markers = Array(201).fill(null); },
  ]) {
    const raw = plan();
    change(raw);
    assert.throws(() => normalizeState(raw), PlanValidationError);
    assert.throws(() => parsePlan(JSON.stringify(raw)), PlanValidationError);
  }
  assert.throws(() => parsePlan(' '.repeat(MAX_PLAN_BYTES + 1)), PlanValidationError);
  assert.throws(() => normalizeState({ products: { a: null } }), PlanValidationError);
});

test('limits accept their boundaries without truncating existing plan fields', () => {
  const raw = plan();
  raw.stories[0].title = 'x'.repeat(500);
  raw.epics[0].markers = Array.from({ length: 200 }, (_, i) => ({
    id: `m${i}`, name: 'Release', date: '2026-12-16', color: 'green',
  }));
  const s = normalizeState(parsePlan(JSON.stringify(raw)));
  assert.equal(s.stories[0].title, raw.stories[0].title);
  assert.equal(s.epics[0].markers.length, 200);
});

test('data links allow only HTTP(S), preserve Jira keys and remove unsafe bases', () => {
  for (const value of ['javascript:alert(1)', 'data:text/html,hi', 'file:///tmp/plan', 'https://user:pass@example.test', {}]) {
    assert.equal(safeHttpUrl(value), '');
  }
  const raw = plan();
  raw.jiraBaseUrl = 'javascript:alert(1)';
  raw.epics[0].jira = 'data:text/html,hi';
  const s = normalizeState(raw);
  assert.equal(s.jiraBaseUrl, '');
  assert.equal(s.epics[0].jira, '');
  raw.epics[0].jira = 'EXP-123';
  assert.equal(normalizeState(raw).epics[0].jira, 'EXP-123');
  assert.equal(safeHttpUrl('https://example.test/browse/EXP-123'), 'https://example.test/browse/EXP-123');
});
