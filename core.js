'use strict';

// Pure plan data, migrations, scheduling and capacity calculations.

const STORAGE_KEY = 'planning-assistant:v2';
const LEGACY_STORAGE_KEY = 'planning-assistant:v1';
const PLAN_VERSION = 7;

class PlanVersionError extends Error {
  constructor(version) {
    super(Number.isSafeInteger(version) && version > PLAN_VERSION
      ? `This plan uses format version ${version}; this app supports up to ${PLAN_VERSION}. Update the app and reload. The newer data has not been overwritten.`
      : 'This plan has an invalid format version. Use a compatible app or recover a valid backup. The stored data has not been overwritten.');
    this.name = 'PlanVersionError';
  }
}

function assertPlanVersion(data) {
  const version = data?.version;
  if (version !== undefined && (!Number.isSafeInteger(version) || version < 1 || version > PLAN_VERSION)) {
    throw new PlanVersionError(version);
  }
}
const DEFAULT_PRODUCTS = [
  { id: 'product-a', name: 'Product A', color: '#0969da' },
  { id: 'product-b', name: 'Product B', color: '#8250df' },
  { id: 'product-c', name: 'Product C', color: '#1a7f37' },
];
// Suggested colours for new products, used in order until each is taken.
const PRODUCT_COLOURS = ['#0969da', '#8250df', '#1a7f37', '#bc4c00', '#bf3989', '#1b7c83', '#9a6700', '#cf222e', '#6e7781'];
const HEX_COLOUR = /^#[0-9a-f]{6}$/i;
const MARKER_COLOURS = ['green', 'orange', 'red'];
const MAX_PRODUCT_NAME = 12;
const ALL = 'ALL';

const defaultProducts = () => DEFAULT_PRODUCTS.map((p) => ({ ...p }));

function emptyState() {
  return { jiraBaseUrl: '', products: defaultProducts(), sprints: [], epics: [], stories: [] };
}

function isISODate(value) {
  const match = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function normalizeProducts(list) {
  const out = [];
  for (const p of list) {
    const id = typeof p?.id === 'string' ? p.id.trim() : '';
    if (!id || out.some((o) => o.id === id)) continue;
    const name = (typeof p.name === 'string' && p.name.trim()) || id;
    const color = HEX_COLOUR.test(p.color) ? p.color : PRODUCT_COLOURS[out.length % PRODUCT_COLOURS.length];
    out.push({ id, name, color });
  }
  return out.length ? out : defaultProducts();
}

// Plans saved before products were editable have no product list, only product ids on topics and
// stories. Rebuild the list from those ids, in the order they first appear, named after the id.
function productsInUse(s) {
  const ids = [];
  const add = (id) => { if (typeof id === 'string' && id.trim() && !ids.includes(id.trim())) ids.push(id.trim()); };
  s.epics.forEach((e) => (Array.isArray(e.products) ? e.products : [e.product]).forEach(add));
  s.stories.forEach((st) => add(st.product));
  return ids.length ? normalizeProducts(ids.map((id) => ({ id }))) : defaultProducts();
}

// v1 stored separate sprints/epics/stories per product. Sprints with identical dates are merged.
function migrateV1(old) {
  const s = emptyState();
  const sprintByDates = new Map();
  s.products = normalizeProducts(Object.keys(old.products).map((id) => ({ id })));
  for (const { id: product } of s.products) {
    const p = old.products[product];
    if (!s.jiraBaseUrl && p.jiraBaseUrl) s.jiraBaseUrl = p.jiraBaseUrl;
    const sprintIds = new Map();
    for (const sprint of p.sprints || []) {
      const key = `${sprint.start}|${sprint.end}`;
      if (!sprintByDates.has(key)) {
        sprintByDates.set(key, sprint.id);
        s.sprints.push({ ...sprint });
      }
      sprintIds.set(sprint.id, sprintByDates.get(key));
    }
    s.epics.push(...(p.epics || []).map((e) => ({ ...e, product })));
    s.stories.push(...(p.stories || []).map((st) => ({
      ...st,
      product,
      sprintId: (st.sprintId && sprintIds.get(st.sprintId)) || null,
    })));
  }
  return s;
}

function normalizeState(raw) {
  assertPlanVersion(raw);
  if (raw && raw.products && !raw.sprints) raw = migrateV1(raw);
  const s = { ...emptyState(), ...(raw || {}) };
  for (const k of ['sprints', 'epics', 'stories']) if (!Array.isArray(s[k])) s[k] = [];
  s.products = Array.isArray(raw?.products) ? normalizeProducts(raw.products) : productsInUse(s);
  const ids = s.products.map((p) => p.id);
  s.epics.forEach((e) => {
    // Older data stored a single `product` per topic.
    const list = Array.isArray(e.products) ? e.products : [e.product];
    e.products = ids.filter((p) => list.includes(p));
    if (!e.products.length) e.products = [ids[0]];
    e.markers = (Array.isArray(e.markers) ? e.markers : []).map((marker, index) => {
      if (!marker || typeof marker !== 'object') return null;
      const name = typeof marker.name === 'string' ? marker.name.trim() : '';
      const date = typeof marker.date === 'string' ? marker.date : '';
      if (!name || !isISODate(date) || !MARKER_COLOURS.includes(marker.color)) return null;
      return {
        id: typeof marker.id === 'string' && marker.id ? marker.id : `marker-${index + 1}`,
        name,
        date,
        color: marker.color,
      };
    }).filter(Boolean);
    delete e.product;
  });
  s.sprints.forEach((sp) => {
    const c = sp.capacityCalc;
    const valid = c && Number(c.perPerson) > 0 && Array.isArray(c.daysOff) && c.daysOff.length
      && c.daysOff.every((n) => Number.isFinite(n) && n >= 0);
    if (!valid) delete sp.capacityCalc;
    else if (!(Number.isFinite(c.holidays) && c.holidays >= 0)) c.holidays = 0;
  });
  scheduleOrphans(s);
  return { jiraBaseUrl: s.jiraBaseUrl, products: s.products, sprints: s.sprints, epics: s.epics, stories: s.stories };
}

// The sprint new or unscheduled stories go to: the current/next sprint, else the latest one.
function defaultSprintId(sprints) {
  const sorted = [...sprints].sort((a, b) => a.start.localeCompare(b.start));
  const today = todayISO();
  return (sorted.find((s) => s.end >= today) || sorted[sorted.length - 1])?.id ?? null;
}

// Keep story membership, sprint ranges and lanes valid after loading or editing a plan.
function scheduleOrphans(s) {
  const products = s.products.map((p) => p.id);
  s.stories.forEach((story) => {
    const epic = s.epics.find((e) => e.id === story.epicId);
    if (epic) story.product = resolveProduct(epic, story.product);
    else {
      story.epicId = null;
      if (!products.includes(story.product)) story.product = products[0];
    }
  });
  const fallback = defaultSprintId(s.sprints);
  const sorted = [...s.sprints].sort((a, b) => a.start.localeCompare(b.start));
  const ids = new Set(sorted.map((sp) => sp.id));
  if (fallback) s.stories.forEach((st) => {
    if (!ids.has(st.sprintId)) st.sprintId = fallback;
    if (!ids.has(st.endSprintId)) st.endSprintId = st.sprintId;
    const [start, end] = storyRange(st, sorted);
    st.sprintId = sorted[start].id;
    st.endSprintId = sorted[end].id;
  });
  assignStoryLanes(s);
}


// A null preference shares a multi-product topic; otherwise prefer membership, fallback, then the first product.
function resolveProduct(epic, preferred, fallback = null) {
  if (preferred === null && epic.products.length > 1) return null;
  if (epic.products.includes(preferred)) return preferred;
  if (epic.products.includes(fallback)) return fallback;
  return epic.products[0];
}


const parseISO = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
function toISO(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const addDays = (iso, n) => {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
const fmtDate = (iso, withYear) =>
  parseISO(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: withYear ? 'numeric' : undefined });
function todayISO() {
  return toISO(new Date());
}


const sumPoints = (stories) => stories.reduce((t, s) => t + (Number(s.points) || 0), 0);

// Monday to Friday between the sprint's start and end dates, inclusive.
function workingDays(sprint) {
  let n = 0;
  for (let d = sprint.start; d <= sprint.end; d = addDays(d, 1)) {
    const day = parseISO(d).getDay();
    if (day !== 0 && day !== 6) n++;
  }
  return n;
}

// Each developer delivers the per-person points in proportion to the working days they're available;
// public holidays are a day off for everyone. Rounded down so the plan doesn't overcommit.
function expectedCapacity(perPerson, daysOff, working, holidays = 0) {
  if (!working) return 0;
  const total = daysOff.reduce((sum, off) => sum + (perPerson * Math.max(0, working - holidays - off)) / working, 0);
  return Math.floor(total + 1e-9);
}

// Whole or half days, typed with a dot or a comma ("1.5" or "1,5"). Empty means 0; anything else is NaN.
function parseDays(text) {
  const t = String(text ?? '').trim().replace(',', '.');
  if (!t) return 0;
  const n = /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
  return Number.isInteger(n * 2) ? n : NaN;
}


function storyRange(story, sprints) {
  const start = sprints.findIndex((s) => s.id === story.sprintId);
  const end = sprints.findIndex((s) => s.id === (story.endSprintId || story.sprintId));
  return [Math.min(start, end < 0 ? start : end), Math.max(start, end)];
}


function assignStoryLanes(s, preferredId) {
  const sprints = [...s.sprints].sort((a, b) => a.start.localeCompare(b.start));
  const occupied = new Map();
  const hasLane = (story) => Number.isSafeInteger(story.lane) && story.lane >= 0;
  // Saved positions take precedence over auto-placed stories; the moved card wins a collision.
  const stories = [
    ...s.stories.filter((story) => story.id === preferredId),
    ...s.stories.filter((story) => story.id !== preferredId && hasLane(story)),
    ...s.stories.filter((story) => story.id !== preferredId && !hasLane(story)),
  ];
  for (const story of stories) {
    const topic = story.epicId || null;
    if (!occupied.has(topic)) occupied.set(topic, new Map());
    const lanes = occupied.get(topic);
    const [start, end] = storyRange(story, sprints);
    let lane = hasLane(story) ? story.lane : 0;
    while (lanes.get(lane)?.some(([a, b]) => start <= b && end >= a)) lane++;
    story.lane = lane;
    if (!lanes.has(lane)) lanes.set(lane, []);
    lanes.get(lane).push([start, end]);
  }
}


// Browser storage, export files and the linked plan file share one versioned format.
function serializePlan(s) {
  assertPlanVersion(s);
  const { version, ...data } = s;
  return `${JSON.stringify({ version: PLAN_VERSION, ...data }, null, 2)}\n`;
}

function parsePlan(text) {
  const data = JSON.parse(text);
  assertPlanVersion(data);
  if (!data || typeof data !== 'object' || (!Array.isArray(data.sprints) && typeof data.products !== 'object')) {
    throw new Error('This is not a Planning Assistant plan.');
  }
  return data;
}


function resolveStoryProducts(story, s) {
  return story.product === null ? s.epics.find((e) => e.id === story.epicId).products : [story.product];
}

function storiesInSprint(s, sprintId) {
  const sprints = [...s.sprints].sort((a, b) => a.start.localeCompare(b.start));
  const index = sprints.findIndex((sprint) => sprint.id === sprintId);
  return s.stories.flatMap((story) => {
    const [start, end] = storyRange(story, sprints);
    return start <= index && index <= end
      ? [{ ...story, points: (Number(story.points) || 0) / (end - start + 1) }] : [];
  });
}

function productLoads(stories, s) {
  const shares = stories.flatMap((story) => {
    const products = resolveStoryProducts(story, s);
    return products.map((product) => ({ product, points: (Number(story.points) || 0) / products.length }));
  });
  return s.products.map(({ id: product }) => ({
    product, pts: sumPoints(shares.filter((story) => story.product === product)),
  })).filter((share) => share.pts > 0);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    emptyState, normalizeState, migrateV1, scheduleOrphans, resolveProduct, resolveStoryProducts,
    storyRange, assignStoryLanes, workingDays, expectedCapacity, parseDays, sumPoints,
    serializePlan, parsePlan, storiesInSprint, productLoads, PlanVersionError,
  };
}
