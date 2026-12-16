'use strict';

const STORAGE_KEY = 'planning-assistant:v2';
const LEGACY_STORAGE_KEY = 'planning-assistant:v1';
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

// ---------- State ----------
// One team, one set of sprints (with team capacity). Products have a stable `id` (what topics and
// stories reference) plus an editable name and colour. Topics (stored as `epics`) belong to one or
// more products and are kept in a single global priority order. A story belongs to one product,
// or uses product: null to share all products of a multi-product topic.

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
    if (epic) story.product = productFor(epic, story.product, null);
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

function loadState() {
  for (const key of [STORAGE_KEY, LEGACY_STORAGE_KEY]) {
    try {
      const raw = JSON.parse(localStorage.getItem(key));
      if (raw) return normalizeState(raw);
    } catch { /* try the next key */ }
  }
  return emptyState();
}

let state = loadState();
let view = ALL; // ALL or a product code; the board always opens on the combined view

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function commit() {
  scheduleOrphans(state);
  save();
  savePlanFile();
  render();
}

const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36);

const inView = (story) => view === ALL || storyProducts(story).includes(view);
const visibleEpics = () => state.epics.filter((e) => view === ALL || e.products.includes(view));
const epicById = (id) => state.epics.find((e) => e.id === id);
const productIds = () => state.products.map((p) => p.id);
const productById = (id) => state.products.find((p) => p.id === id);
const productName = (id) => productById(id)?.name ?? id;
const storyProducts = (story) => story.product === null ? epicById(story.epicId).products : [story.product];

// A null preference shares a multi-product topic; otherwise prefer membership, the view, then the first product.
function productFor(epic, preferred, fallback = view) {
  if (preferred === null && epic.products.length > 1) return null;
  if (epic.products.includes(preferred)) return preferred;
  if (epic.products.includes(fallback)) return fallback;
  return epic.products[0];
}

// ---------- Helpers ----------

function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
  }
  return el;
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

// First Monday strictly after the given ISO date (default: today).
function nextMondayISO(afterISO = todayISO()) {
  const d = parseISO(afterISO);
  d.setDate(d.getDate() + (((8 - d.getDay()) % 7) || 7));
  return toISO(d);
}

// Sprints run Monday → Friday of the following week.
const SPRINT_END_OFFSET = 11;

const sortedSprints = () => [...state.sprints].sort((a, b) => a.start.localeCompare(b.start));
const sumPoints = (stories) => stories.reduce((t, s) => t + (Number(s.points) || 0), 0);
const fmtPoints = (n) => (Number.isInteger(n) ? n : n.toFixed(1));

function isCurrent(sprint) {
  const t = todayISO();
  return sprint.start <= t && t <= sprint.end;
}

const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);

// Maps a date to a fractional sprint-column position (0..n); dates between sprints snap to the next sprint.
function columnPos(iso, sprints) {
  for (let i = 0; i < sprints.length; i++) {
    const { start, end } = sprints[i];
    if (iso <= start) return i;
    const endExcl = addDays(end, 1);
    if (iso < endExcl) return i + daysBetween(start, iso) / daysBetween(start, endExcl);
  }
  return sprints.length;
}

// Month and quarter segments covering the sprints, positioned in sprint columns.
function timelineSegments(sprints) {
  const first = parseISO(sprints[0].start);
  const last = parseISO(sprints.reduce((m, s) => (s.end > m ? s.end : m), sprints[0].end));
  const today = todayISO();
  const months = [];
  const quarters = [];
  for (let d = new Date(first.getFullYear(), first.getMonth(), 1); d <= last; d.setMonth(d.getMonth() + 1)) {
    const from = toISO(d);
    const to = toISO(new Date(d.getFullYear(), d.getMonth() + 1, 1));
    const year = d.getFullYear();
    const q = Math.floor(d.getMonth() / 3) + 1;
    const month = {
      from, to,
      label: d.toLocaleDateString('en-GB', { month: 'long' }),
      title: d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
      current: from <= today && today < to,
    };
    months.push(month);
    const quarter = quarters[quarters.length - 1];
    if (quarter && quarter.key === `${year}-${q}`) {
      quarter.to = to;
      quarter.current ||= month.current;
    } else {
      quarters.push({ key: `${year}-${q}`, from, to, label: `Q${q} ${year}`, title: `Q${q} ${year}`, current: month.current });
    }
  }
  const place = (seg) => ({ ...seg, a: columnPos(seg.from, sprints), b: columnPos(seg.to, sprints) });
  const visible = (seg) => seg.b - seg.a > 0;
  return { months: months.map(place).filter(visible), quarters: quarters.map(place).filter(visible) };
}

const productBadge = (product) => h('span', { class: 'badge', dataset: { product } }, productName(product));

const JIRA_KEY = /^[A-Z][A-Z0-9_]+-\d+$/;

function epicLink(epic) {
  const ref = (epic.jira || '').trim();
  if (/^https?:\/\//i.test(ref)) return ref;
  const base = (state.jiraBaseUrl || '').trim().replace(/\/+$/, '');
  if (JIRA_KEY.test(ref) && /^https?:\/\//i.test(base)) return `${base}/browse/${ref}`;
  return null;
}

function epicLinkLabel(epic) {
  const ref = (epic.jira || '').trim();
  if (JIRA_KEY.test(ref)) return ref;
  const m = ref.match(/\/browse\/([A-Z][A-Z0-9_]+-\d+)/);
  return m ? m[1] : 'Jira';
}

// ---------- Dialog / forms ----------

const dialog = document.getElementById('dialog');

function selectInput(f) {
  const option = (o) => h('option', { value: o.value, selected: o.value === f.value }, o.label);
  const groups = [...new Set(f.options.map((o) => o.group).filter(Boolean))];
  const children = groups.length
    ? groups.map((g) => h('optgroup', { label: g }, f.options.filter((o) => o.group === g).map(option)))
    : f.options.map(option);
  return h('select', { name: f.name }, children);
}

function checksInput(f) {
  return h('div', { class: 'checks' }, f.options.map((o) => h('label', {},
    h('input', { type: 'checkbox', name: f.name, value: o.value, checked: f.value.includes(o.value) }),
    o.label)));
}

function openForm({ title, fields, onSave, onDelete, deleteLabel = 'Delete', deleteConfirm, saveLabel = 'Save' }) {
  const error = h('p', { class: 'form-error', role: 'alert' });
  const form = h('form', { class: 'form' },
    h('h2', {}, title),
    fields.map((f) => {
      if (f.type === 'checks') {
        return h('div', { class: 'field', role: 'group', 'aria-label': f.label }, h('span', {}, f.label), checksInput(f));
      }
      const input = f.type === 'select'
        ? selectInput(f)
        : h('input', {
          name: f.name,
          type: f.type || 'text',
          value: f.value ?? '',
          required: f.required,
          min: f.min,
          step: f.step,
          placeholder: f.placeholder,
          autocomplete: 'off',
        });
      return h('label', { class: 'field' }, h('span', {}, f.label), input, f.hint && h('small', {}, f.hint));
    }),
    error,
    h('div', { class: 'form-actions' },
      onDelete && h('button', {
        type: 'button',
        class: 'danger',
        onClick: () => {
          if (deleteConfirm && !confirm(deleteConfirm)) return;
          onDelete();
          dialog.close();
          commit();
        },
      }, deleteLabel),
      h('span', { class: 'spacer' }),
      h('button', { type: 'button', onClick: () => dialog.close() }, 'Cancel'),
      h('button', { type: 'submit', class: 'primary' }, saveLabel),
    ),
  );

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const formData = new FormData(form);
    const values = Object.fromEntries(formData);
    fields.filter((f) => f.type === 'checks').forEach((f) => { values[f.name] = formData.getAll(f.name); });
    const err = onSave(values);
    if (err) {
      error.textContent = err;
      return;
    }
    dialog.close();
    commit();
  });

  dialog.replaceChildren(form);
  dialog.showModal();
}

const productOptions = () => state.products.map((p) => ({ value: p.id, label: p.name }));

// Topics are stored as `epics` (and stories' `epicId`) to keep saved plans and exports compatible.
// An empty product component shares all of a topic's products; "none" is only valid with a product.
const epicValue = (epicId, product) => `${epicId || 'none'}|${product ?? ''}`;

function epicOptions() {
  const products = view === ALL ? productIds() : [view];
  return [
    ...visibleEpics().filter((e) => e.products.length > 1)
      .map((e) => ({ value: epicValue(e.id, null), label: e.name, group: 'All topic products' })),
    ...products.flatMap((product) => [
      ...state.epics
        .filter((e) => e.products.includes(product))
        .map((e) => ({ value: epicValue(e.id, product), label: e.name, group: productName(product) })),
      { value: epicValue(null, product), label: 'No topic', group: productName(product) },
    ]),
  ];
}

function sprintOptions() {
  return sortedSprints().map((s) => ({ value: s.id, label: `${s.name} (${fmtDate(s.start)} – ${fmtDate(s.end)})` }));
}

function parsePoints(v) {
  if (v === '' || v == null) return 0;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

// ---------- Product ----------

function nextProductColour() {
  const used = new Set(state.products.map((p) => p.color.toLowerCase()));
  return PRODUCT_COLOURS.find((c) => !used.has(c)) || PRODUCT_COLOURS[state.products.length % PRODUCT_COLOURS.length];
}

// Only single-product stories are deleted; shared stories follow their topic's remaining products.
function productUsage(id) {
  const ownTopics = state.epics.filter((e) => e.products.length === 1 && e.products[0] === id);
  return {
    ownTopics,
    sharedTopics: state.epics.filter((e) => e.products.length > 1 && e.products.includes(id)),
    stories: state.stories.filter((s) => s.product === id),
  };
}

function deleteProduct(id) {
  const { ownTopics } = productUsage(id);
  const gone = new Set(ownTopics.map((e) => e.id));
  state.products = state.products.filter((p) => p.id !== id);
  state.epics = state.epics.filter((e) => !gone.has(e.id));
  state.epics.forEach((e) => { e.products = e.products.filter((p) => p !== id); });
  state.stories = state.stories.filter((s) => s.product !== id && !gone.has(s.epicId));
  if (view === id) view = ALL;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function deleteProductMessage(product) {
  const { ownTopics, sharedTopics, stories } = productUsage(product.id);
  const lost = [
    ownTopics.length && plural(ownTopics.length, 'topic', 'topics'),
    stories.length && plural(stories.length, 'story', 'stories'),
  ].filter(Boolean);
  let msg = `Delete product "${product.name}"?`;
  if (lost.length) msg += ` Its ${lost.join(' and ')} will be deleted too.`;
  if (sharedTopics.length) {
    msg += ` ${plural(sharedTopics.length, 'shared topic stays', 'shared topics stay')} with the other products.`;
  }
  return msg;
}

function productForm(product) {
  const canDelete = product && state.products.length > 1;
  openForm({
    title: product ? `Edit ${product.name}` : 'New product',
    fields: [
      {
        name: 'name',
        label: 'Product name',
        value: product?.name,
        required: true,
        placeholder: 'e.g. Mobile',
        hint: `Short name shown on the tabs, topics and story cards (up to ${MAX_PRODUCT_NAME} characters).`,
      },
      { name: 'color', label: 'Colour', type: 'color', value: product?.color ?? nextProductColour() },
    ],
    onSave: (d) => {
      const name = d.name.trim();
      if (!name) return 'Enter a product name.';
      if (name.length > MAX_PRODUCT_NAME) return `Keep the name to ${MAX_PRODUCT_NAME} characters or fewer.`;
      if (['all', 'all products'].includes(name.toLowerCase())) return `"${name}" is reserved for the combined view.`;
      if (state.products.some((p) => p !== product && p.name.toLowerCase() === name.toLowerCase())) {
        return `There's already a product called "${name}".`;
      }
      const color = HEX_COLOUR.test(d.color) ? d.color.toLowerCase() : nextProductColour();
      if (product) {
        Object.assign(product, { name, color });
      } else {
        state.products.push({ id: uid(), name, color });
      }
    },
    onDelete: canDelete && (() => deleteProduct(product.id)),
    deleteConfirm: canDelete && deleteProductMessage(product),
  });
}

// Product colours are user-defined, so their CSS is generated rather than written in styles.css.
function renderProductStyles() {
  let style = document.getElementById('product-colours');
  if (!style) {
    style = h('style', { id: 'product-colours' });
    document.head.append(style);
  }
  style.textContent = state.products.map((p) => `[data-product="${CSS.escape(p.id)}"] {`
    + ` --product: ${p.color}; --product-soft: color-mix(in srgb, ${p.color} 14%, #fff); }`).join('\n');
}

// ---------- Sprint ----------

// Sprints are named "Sprint NN/YY": NN counts up within the year (YY) the sprint starts in.
const SPRINT_NAME = /(\d+)\s*\/\s*(\d{2})\s*$/;
function nextSprintName(startISO, sprints = state.sprints) {
  const yy = startISO.slice(2, 4);
  const used = sprints
    .map((s) => s.name.match(SPRINT_NAME))
    .filter((m) => m && m[2] === yy)
    .map((m) => Number(m[1]));
  return `Sprint ${String(Math.max(0, ...used) + 1).padStart(2, '0')}/${yy}`;
}

function sprintForm(sprint) {
  const all = sortedSprints();
  const last = all[all.length - 1];
  const index = sprint ? all.findIndex((s) => s.id === sprint.id) : -1;
  const moveTo = sprint && (all[index + 1] || all[index - 1]);
  const storyCount = sprint ? state.stories.filter((s) => {
    const [start, end] = storyRange(s, all);
    return start <= index && index <= end;
  }).length : 0;
  let defaults = sprint;
  if (!sprint) {
    const start = nextMondayISO(last ? last.end : undefined);
    defaults = {
      name: nextSprintName(start),
      start,
      end: addDays(start, SPRINT_END_OFFSET),
      capacity: last ? last.capacity : '',
    };
  }

  openForm({
    title: sprint ? 'Edit sprint' : 'New sprint',
    fields: [
      { name: 'name', label: 'Sprint name', value: defaults.name, required: true },
      { name: 'start', label: 'Start date', type: 'date', value: defaults.start, required: true },
      { name: 'end', label: 'End date', type: 'date', value: defaults.end, required: true },
      { name: 'capacity', label: 'Team capacity (story points)', type: 'number', min: 0, step: 'any', value: defaults.capacity },
    ],
    onSave: (d) => {
      if (d.end < d.start) return 'End date must be on or after the start date.';
      const capacity = parsePoints(d.capacity);
      if (Number.isNaN(capacity)) return 'Capacity must be a positive number.';
      const data = { name: d.name.trim(), start: d.start, end: d.end, capacity };
      if (sprint) Object.assign(sprint, data);
      else state.sprints.push({ id: uid(), ...data });
    },
    onDelete: sprint && (() => {
      state.stories = state.stories.filter((story) => {
        const [start, end] = storyRange(story, all);
        const remaining = all.slice(start, end + 1).filter((s) => s.id !== sprint.id);
        if (remaining.length) {
          story.sprintId = remaining[0].id;
          story.endSprintId = remaining[remaining.length - 1].id;
          return true;
        }
        if (!moveTo) return false;
        story.sprintId = story.endSprintId = moveTo.id;
        return true;
      });
      state.sprints = state.sprints.filter((s) => s.id !== sprint.id);
    }),
    deleteConfirm: sprint && (
      storyCount === 0 ? `Delete "${sprint.name}"?`
        : moveTo ? `Delete "${sprint.name}"? Stories spanning other sprints stay there; stories only in this sprint move to "${moveTo.name}".`
          : `Delete "${sprint.name}"? It's the only sprint, so its ${storyCount} ${storyCount === 1 ? 'story is' : 'stories are'} deleted too.`
    ),
  });

  if (!sprint) {
    // Keep the suggested name in step with the start date until the user types their own.
    const nameInput = dialog.querySelector('input[name="name"]');
    const startInput = dialog.querySelector('input[name="start"]');
    let suggested = nameInput.value;
    startInput.addEventListener('change', () => {
      if (!startInput.value || nameInput.value !== suggested) return;
      suggested = nameInput.value = nextSprintName(startInput.value);
    });
  }
}

// ---------- Capacity calculator ----------

const MAX_TEAM_SIZE = 50;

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

// This sprint's last calculation; otherwise the points and team size from the latest sprint
// calculated before it (or any sprint), with no days off.
function calcDefaults(sprint) {
  if (sprint.capacityCalc) return sprint.capacityCalc;
  const done = state.sprints.filter((s) => s.capacityCalc).sort((a, b) => a.start.localeCompare(b.start));
  const prev = done.filter((s) => s.start <= sprint.start).pop() || done.pop();
  return prev && { perPerson: prev.capacityCalc.perPerson, daysOff: prev.capacityCalc.daysOff.map(() => 0), holidays: 0 };
}

function capacityCalculator(sprint) {
  const working = workingDays(sprint);
  const prev = calcDefaults(sprint);
  openForm({
    title: `Capacity for ${sprint.name}`,
    saveLabel: 'Use this capacity',
    fields: [
      { name: 'perPerson', label: 'How many story points does one team member deliver in a sprint?', type: 'number', min: 0, step: 'any', value: prev?.perPerson ?? '', required: true },
      { name: 'team', label: 'How many developers are in the team?', type: 'number', min: 1, step: 1, value: prev?.daysOff.length || '', required: true },
      { name: 'holidays', label: 'How many public holidays are in this sprint?', value: prev?.holidays || 0, hint: 'Whole or half days, e.g. 1 or 1,5. Each one is a day off for every developer.' },
    ],
    onSave: (d) => {
      const perPerson = Number(d.perPerson);
      if (!(perPerson > 0)) return 'Enter the story points one team member delivers in a sprint.';
      const team = Number(d.team);
      if (!Number.isInteger(team) || team < 1 || team > MAX_TEAM_SIZE) return `Enter a team size from 1 to ${MAX_TEAM_SIZE}.`;
      const holidays = parseDays(d.holidays);
      if (!(holidays <= working)) return `Public holidays must be whole or half days, from 0 to ${working}.`;
      const daysOff = [];
      for (let i = 0; i < team; i++) {
        const off = parseDays(d[`off-${i}`]);
        if (!(off <= working - holidays)) return `Developer ${i + 1}: days off must be whole or half days, from 0 to ${working - holidays}.`;
        daysOff.push(off);
      }
      sprint.capacity = expectedCapacity(perPerson, daysOff, working, holidays);
      sprint.capacityCalc = { perPerson, daysOff, holidays };
    },
  });

  const form = dialog.querySelector('form');
  const perInput = form.querySelector('input[name="perPerson"]');
  const teamInput = form.querySelector('input[name="team"]');
  const holidaysInput = form.querySelector('input[name="holidays"]');
  holidaysInput.setAttribute('inputmode', 'decimal');
  const people = h('div', { class: 'people', role: 'group', 'aria-label': 'Days off per developer' });
  const result = h('p', { class: 'calc-result', 'aria-live': 'polite' });
  const typed = [...(prev?.daysOff ?? [])];

  form.querySelector('h2').after(h('p', { class: 'calc-intro' },
    `${sprint.name} has ${working} working ${working === 1 ? 'day' : 'days'} (Monday to Friday, ${fmtDate(sprint.start)} – ${fmtDate(sprint.end, true)}).`));
  form.querySelector('.form-error').before(
    h('div', { class: 'field' }, h('span', {}, 'How many days off does each developer have in this sprint?'), people),
    result,
  );

  const update = () => {
    const per = Number(perInput.value);
    const holidays = parseDays(holidaysInput.value);
    const offs = [...people.querySelectorAll('input')].map((i) => parseDays(i.value));
    const total = offs.reduce((a, b) => a + b, 0);
    if (!(per > 0 && offs.length)) result.textContent = 'Fill in the points per team member and the team size to see the capacity.';
    else if (Number.isNaN(holidays) || Number.isNaN(total)) result.textContent = 'Use whole or half days for holidays and days off, e.g. 1 or 1,5.';
    else {
      result.textContent = `Expected capacity: ${expectedCapacity(per, offs, working, holidays)} pts (${plural(offs.length, 'developer', 'developers')}, `
        + `${plural(holidays, 'public holiday', 'public holidays')}, ${plural(total, 'day', 'days')} off in total)`;
    }
  };
  const syncPeople = () => {
    people.querySelectorAll('input').forEach((input, i) => { typed[i] = input.value; });
    const n = Math.min(MAX_TEAM_SIZE, Math.max(0, Math.floor(Number(teamInput.value)) || 0));
    people.replaceChildren(...Array.from({ length: n }, (_, i) => h('label', { class: 'person' },
      h('span', {}, `Developer ${i + 1}`),
      h('input', { name: `off-${i}`, inputmode: 'decimal', value: typed[i] ?? 0, autocomplete: 'off', 'aria-label': `Developer ${i + 1} days off` }),
    )));
    update();
  };
  teamInput.addEventListener('input', syncPeople);
  form.addEventListener('input', (e) => { if (e.target !== teamInput) update(); });
  syncPeople();
}

// ---------- Epic ----------

function epicForm(epic) {
  openForm({
    title: epic ? 'Edit topic' : 'New topic',
    fields: [
      { name: 'name', label: 'Topic name', value: epic?.name, required: true },
      {
        name: 'products',
        label: 'Products',
        type: 'checks',
        options: productOptions(),
        value: epic?.products ?? [],
      },
      {
        name: 'jira',
        label: 'Jira key or link (optional)',
        value: epic?.jira,
        placeholder: 'ABC-123 or https://…/browse/ABC-123',
        hint: state.jiraBaseUrl ? null : 'Tip: set the Jira base URL in Settings to link by key only.',
      },
    ],
    onSave: (d) => {
      const products = productIds().filter((p) => d.products.includes(p));
      if (!products.length) return 'Pick at least one product.';
      const data = { name: d.name.trim(), products, jira: d.jira.trim(), markers: epic?.markers || [] };
      if (epic) {
        Object.assign(epic, data);
      } else {
        state.epics.push({ id: uid(), ...data });
      }
    },
    onDelete: epic && (() => {
      state.epics = state.epics.filter((e) => e.id !== epic.id);
      state.stories.forEach((s) => {
        if (s.epicId !== epic.id) return;
        s.epicId = null;
        if (s.product === null) s.product = epic.products[0];
      });
    }),
    deleteConfirm: epic && `Delete topic "${epic.name}"? Its stories move to the last row, without a topic.`
      + (state.stories.some((s) => s.epicId === epic.id && s.product === null)
        ? ` Shared stories will belong to ${productName(epic.products[0])}.` : ''),
  });
}

function markerForm(epic, marker) {
  if (!state.sprints.length) {
    if (confirm('Markers are placed on a sprint date. Add a sprint first?')) sprintForm(null);
    return;
  }
  openForm({
    title: marker ? 'Edit marker' : `New marker · ${epic.name}`,
    fields: [
      { name: 'name', label: 'Marker name', value: marker?.name, required: true },
      {
        name: 'date',
        label: 'Date',
        type: 'date',
        value: marker?.date || sortedSprints()[0].start,
        required: true,
        hint: 'Choose a day inside a sprint. The marker is positioned on that date.',
      },
      {
        name: 'color',
        label: 'Text colour',
        type: 'select',
        options: MARKER_COLOURS.map((color) => ({ value: color, label: color[0].toUpperCase() + color.slice(1) })),
        value: marker?.color || 'green',
      },
    ],
    onSave: (d) => {
      const date = typeof d.date === 'string' ? d.date : '';
      if (!isISODate(date) || !sortedSprints().some((sprint) => sprint.start <= date && date <= sprint.end)) {
        return 'Choose a date that falls inside one of the planned sprints.';
      }
      if (!MARKER_COLOURS.includes(d.color)) return 'Choose a marker colour.';
      const data = { name: d.name.trim(), date, color: d.color };
      if (marker) Object.assign(marker, data);
      else epic.markers.push({ id: uid(), ...data });
    },
    onDelete: marker && (() => {
      epic.markers = epic.markers.filter((item) => item.id !== marker.id);
    }),
  });
}

// Reorders within the global priority list, so it works the same in filtered product views.
function placeEpic(id, targetId, after) {
  if (id === targetId) return;
  const epics = state.epics;
  const from = epics.findIndex((e) => e.id === id);
  if (from < 0) return;
  const [epic] = epics.splice(from, 1);
  const to = epics.findIndex((e) => e.id === targetId);
  epics.splice(to < 0 ? epics.length : to + (after ? 1 : 0), 0, epic);
  commit();
}

// ---------- Story ----------

function storyRange(story, sprints = sortedSprints()) {
  const start = sprints.findIndex((s) => s.id === story.sprintId);
  const end = sprints.findIndex((s) => s.id === (story.endSprintId || story.sprintId));
  return [Math.min(start, end < 0 ? start : end), Math.max(start, end)];
}

function shiftedStoryRange(story, sprintId) {
  const sprints = sortedSprints();
  const [first, last] = storyRange(story, sprints);
  const length = last - first + 1;
  const target = sprints.findIndex((s) => s.id === sprintId);
  const start = Math.min(target, sprints.length - length);
  return { sprintId: sprints[start].id, endSprintId: sprints[start + length - 1].id };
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

function resizeStory(story, side, event, card) {
  if (event.button !== 0) return;
  event.preventDefault();
  event.stopPropagation();
  const sprints = sortedSprints();
  const original = storyRange(story, sprints);
  let range = [...original];
  const row = card.closest('.story-row');
  const columnAt = (x) => {
    const rect = row.getBoundingClientRect();
    return Math.max(0, Math.min(sprints.length - 1, Math.floor((x - rect.left) / (rect.width / sprints.length))));
  };
  const preview = () => {
    card.style.gridColumn = `${range[0] + 1} / ${range[1] + 2}`;
  };
  const move = (e) => {
    if (e.pointerId !== event.pointerId) return;
    if (side === 'start') range[0] = Math.min(columnAt(e.clientX), range[1]);
    else range[1] = Math.max(columnAt(e.clientX), range[0]);
    preview();
  };
  const finish = (apply) => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', cancel);
    window.removeEventListener('keydown', key, true);
    card.classList.remove('resizing');
    if (apply) {
      story.sprintId = sprints[range[0]].id;
      story.endSprintId = sprints[range[1]].id;
      assignStoryLanes(state, story.id);
      commit();
    } else {
      range = original;
      preview();
    }
  };
  const up = (e) => { if (e.pointerId === event.pointerId) { move(e); finish(true); } };
  const cancel = (e) => { if (e.pointerId === event.pointerId) finish(false); };
  const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); finish(false); } };
  card.classList.add('resizing');
  event.currentTarget.setPointerCapture(event.pointerId);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', cancel);
  window.addEventListener('keydown', key, true);
}

function storyForm(story, defaults = {}) {
  if (state.sprints.length === 0) {
    if (confirm('Stories are planned into sprints. Add a sprint first?')) sprintForm(null);
    return;
  }
  const defaultEpic = epicById(defaults.epicId);
  const defaultProduct = defaultEpic
    ? productFor(defaultEpic, defaults.product)
    : defaults.product || (view === ALL ? productIds()[0] : view);
  const storyEpic = story && epicById(story.epicId);
  openForm({
    title: story ? 'Edit story' : 'New story',
    fields: [
      { name: 'title', label: 'Short name', value: story?.title, required: true },
      { name: 'points', label: 'Story points', type: 'number', min: 0, step: 'any', value: story?.points ?? '' },
      story ? {
        name: 'product',
        label: 'Product',
        type: 'select',
        options: [
          ...(storyEpic?.products.length > 1 ? [{ value: '', label: 'All topic products' }] : []),
          ...productOptions().filter((p) => !storyEpic || storyEpic.products.includes(p.value)),
        ],
        value: story.product ?? '',
        hint: `Topic: ${storyEpic?.name ?? 'No topic'}. ` + (storyEpic?.products.length > 1
          ? 'Shared stories appear under all its products.' : 'Drag the card to change its topic.'),
      } : {
        name: 'epic',
        label: 'Topic',
        type: 'select',
        options: epicOptions(),
        value: epicValue(defaults.epicId, defaultProduct),
      },
      {
        name: 'sprintId',
        label: 'Sprint',
        type: 'select',
        options: sprintOptions(),
        value: story ? story.sprintId : defaults.sprintId || defaultSprintId(state.sprints),
      },
    ],
    onSave: (d) => {
      const points = parsePoints(d.points);
      if (Number.isNaN(points)) return 'Story points must be a positive number.';
      const sep = story ? -1 : d.epic.indexOf('|');
      const epic = epicById(story ? story.epicId : d.epic.slice(0, sep));
      const product = (story ? d.product : d.epic.slice(sep + 1)) || null;
      if (product === null) {
        if (!epic || epic.products.length < 2) return 'Sharing requires a topic with more than one product.';
      } else {
        if (!productIds().includes(product)) return 'Pick a product.';
        if (epic && !epic.products.includes(product)) return 'Pick a product that belongs to the topic.';
      }
      const sprints = sortedSprints();
      const selectedSprint = sprints.findIndex((s) => s.id === d.sprintId);
      if (selectedSprint < 0) return 'Pick a sprint.';
      if (story) {
        const [start, end] = storyRange(story, sprints);
        if (selectedSprint + end - start >= sprints.length) {
          return 'Choose an earlier starting sprint so the whole story fits.';
        }
      }
      const data = {
        title: d.title.trim(),
        points,
        epicId: epic ? epic.id : null,
        product,
        sprintId: d.sprintId,
      };
      if (story) Object.assign(data, shiftedStoryRange(story, d.sprintId));
      else data.endSprintId = d.sprintId;
      if (story) {
        Object.assign(story, data);
        assignStoryLanes(state, story.id);
      } else state.stories.push({ id: uid(), ...data });
    },
    onDelete: story && (() => {
      state.stories = state.stories.filter((s) => s.id !== story.id);
    }),
    deleteConfirm: story && `Delete story "${story.title}"?`,
  });
}

function moveStory(id, epicId, sprintId, lane) {
  const story = state.stories.find((s) => s.id === id);
  if (!story) return;
  const previousProducts = storyProducts(story);
  story.epicId = epicId;
  Object.assign(story, shiftedStoryRange(story, sprintId));
  if (epicId) story.product = productFor(epicById(epicId), story.product);
  else if (story.product === null) story.product = previousProducts.includes(view) ? view : previousProducts[0];
  else if (view !== ALL) story.product = view;
  story.lane = lane;
  assignStoryLanes(state, story.id);
  commit();
}

// ---------- Drag and drop ----------

let drag = null; // { type: 'story' | 'epic', id, sprintOffset? }

function clearDropMarkers() {
  document.querySelectorAll('.drop-target, .drop-before, .drop-after')
    .forEach((el) => el.classList.remove('drop-target', 'drop-before', 'drop-after'));
  document.querySelectorAll('.story-drop-preview').forEach((el) => el.remove());
}

function startDrag(e, type, id, el) {
  drag = { type, id };
  if (type === 'story') {
    const row = el.closest('.story-row');
    const sprints = sortedSprints();
    const [start, end] = storyRange(state.stories.find((s) => s.id === id), sprints);
    const rect = row.getBoundingClientRect();
    const column = Math.floor((e.clientX - rect.left) / (rect.width / sprints.length));
    drag.sprintOffset = Math.max(0, Math.min(end - start, column - start));
  }
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', `${type}:${id}`);
  requestAnimationFrame(() => el.classList.add('dragging'));
}

function endDrag(el) {
  drag = null;
  el.classList.remove('dragging');
  clearDropMarkers();
}

// ---------- Rendering ----------

function renderViews() {
  if (view !== ALL && !productById(view)) view = ALL;
  const nav = document.getElementById('products');
  const current = productById(view);
  nav.replaceChildren(
    ...[ALL, ...productIds()].map((v) => h('button', {
      type: 'button',
      'aria-pressed': String(v === view),
      dataset: v === ALL ? {} : { product: v },
      onClick: () => {
        view = v;
        render();
      },
    }, v !== ALL && h('span', { class: 'dot' }), v === ALL ? 'All products' : productName(v))),
    ...(current ? [h('button', {
      type: 'button',
      class: 'product-action',
      title: `Rename, recolour or delete ${current.name}`,
      onClick: () => productForm(current),
    }, 'Edit')] : []),
  );
}

function loadBlock(sprintStories, capacity) {
  const used = sumPoints(sprintStories);
  const shares = sprintStories.flatMap((story) => {
    const products = storyProducts(story);
    return products.map((product) => ({ product, points: (Number(story.points) || 0) / products.length }));
  });
  const byProduct = productIds()
    .map((product) => ({ product, pts: sumPoints(shares.filter((s) => s.product === product)) }))
    .filter((x) => x.pts > 0);
  const scale = Math.max(capacity || 0, used) || 1;
  const pct = capacity ? used / capacity : 0;
  const cls = capacity && pct > 1 ? 'over' : capacity && pct >= 0.85 ? 'near' : '';
  const summary = capacity
    ? [`${fmtPoints(used)} / ${fmtPoints(capacity)} · `,
      used <= capacity ? `${fmtPoints(capacity - used)} free` : `${fmtPoints(used - capacity)} over`]
    : [`${fmtPoints(used)} planned · no capacity set`];

  // The bar is always team load; segments show each product's share.
  return h('div', { class: `load ${cls}` },
    summary,
    h('div', { class: 'bar', title: byProduct.map((x) => `${productName(x.product)}: ${fmtPoints(x.pts)} pts`).join('\n') },
      byProduct.map((x) => h('span', {
        dataset: { product: x.product },
        class: view === ALL || x.product === view ? '' : 'faded',
        style: `width:${(x.pts / scale) * 100}%`,
      })),
    ),
    byProduct.length > 0 && h('div', { class: 'breakdown' },
      byProduct.map((x) => h('span', { class: view !== ALL && x.product !== view ? 'faded' : '' },
        h('span', { class: 'dot', dataset: { product: x.product } }), `${productName(x.product)} ${fmtPoints(x.pts)}`))),
  );
}

function sprintHeader(sprint) {
  const current = isCurrent(sprint);
  const sprints = sortedSprints();
  const index = sprints.findIndex((s) => s.id === sprint.id);
  return h('div', { class: `head sprint-head${current ? ' current' : ''}` },
    h('div', { class: 'name-row' },
      h('button', { type: 'button', class: 'link', title: 'Edit sprint', onClick: () => sprintForm(sprint) }, sprint.name),
      current && h('span', { class: 'tag' }, 'Current'),
    ),
    h('div', { class: 'dates' }, `${fmtDate(sprint.start)} – ${fmtDate(sprint.end, true)}`),
    h('div', { class: 'capacity-row' }, h('label', { class: 'capacity' },
      'Capacity',
      h('input', {
        type: 'number',
        min: 0,
        step: 'any',
        value: sprint.capacity ?? '',
        'aria-label': `Team capacity for ${sprint.name}`,
        onChange: (e) => {
          const v = parsePoints(e.target.value);
          if (!Number.isNaN(v)) sprint.capacity = v;
          commit();
        },
      }),
    ), h('button', {
      type: 'button',
      class: 'link calc',
      title: 'Work out the capacity from the team size and days off',
      onClick: () => capacityCalculator(sprint),
    }, 'Calculate')),
    loadBlock(state.stories.flatMap((story) => {
      const [start, end] = storyRange(story, sprints);
      return start <= index && index <= end
        ? [{ ...story, points: (Number(story.points) || 0) / (end - start + 1) }] : [];
    }), sprint.capacity),
  );
}

function epicCell(epic, index, visible) {
  // The last row holds stories without a topic; its label is a button that adds a topic at the bottom of the list.
  if (!epic) {
    return h('div', { class: 'epic no-epic', title: 'Stories in this row have no topic' },
      h('button', { type: 'button', class: 'add', onClick: () => epicForm(null) }, '+ topic'),
    );
  }

  const link = epicLink(epic);
  const shared = epic.products.length > 1;
  const el = h('div', {
    class: 'epic',
    draggable: 'true',
    dataset: { id: epic.id, product: epic.products[0] },
    onDragstart: (e) => startDrag(e, 'epic', epic.id, el),
    onDragend: () => endDrag(el),
    onDragover: (e) => {
      if (drag?.type !== 'epic' || drag.id === epic.id) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const before = e.clientY < r.top + r.height / 2;
      el.classList.toggle('drop-before', before);
      el.classList.toggle('drop-after', !before);
    },
    onDragleave: () => el.classList.remove('drop-before', 'drop-after'),
    onDrop: (e) => {
      if (drag?.type !== 'epic') return;
      e.preventDefault();
      placeEpic(drag.id, epic.id, el.classList.contains('drop-after'));
    },
  },
    h('span', { class: 'handle', title: 'Drag to reprioritise' }, '⋮⋮'),
    h('span', { class: 'rank', title: 'Priority' }, index + 1),
    h('button', { type: 'button', class: 'link', title: 'Edit topic', onClick: () => epicForm(epic) }, epic.name),
    h('div', { class: 'meta' },
      (view === ALL || shared) && epic.products.map(productBadge),
      link
        ? h('a', { href: link, target: '_blank', rel: 'noopener noreferrer', draggable: 'false' }, `${epicLinkLabel(epic)} ↗`)
        : epic.jira && h('span', { title: 'Set the Jira base URL in Settings to make this a link' }, epic.jira),
      h('button', { type: 'button', class: 'marker-add', onClick: () => markerForm(epic, null) }, '+ marker'),
      h('span', { class: 'reorder' },
        h('button', {
          type: 'button',
          title: 'Move up',
          disabled: index === 0,
          onClick: () => placeEpic(epic.id, visible[index - 1].id, false),
        }, '▲'),
        h('button', {
          type: 'button',
          title: 'Move down',
          disabled: index === visible.length - 1,
          onClick: () => placeEpic(epic.id, visible[index + 1].id, true),
        }, '▼'),
      ),
    ),
  );
  return el;
}

function storyCard(story, showProduct) {
  const shared = story.product === null;
  const products = storyProducts(story).map(productName).join(', ');
  const edge = (side) => h('button', {
    type: 'button',
    class: `range-edge ${side}`,
    dataset: { edge: side },
    title: `Drag to change the ${side === 'start' ? 'first' : 'last'} sprint; use left/right arrow keys when focused`,
    'aria-label': `Change ${side === 'start' ? 'first' : 'last'} sprint for ${story.title}`,
    onPointerdown: (e) => resizeStory(story, side, e, el),
    onClick: (e) => e.stopPropagation(),
    onDragstart: (e) => { e.preventDefault(); e.stopPropagation(); },
    onKeydown: (e) => {
      e.stopPropagation();
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      const sprints = sortedSprints();
      const range = storyRange(story, sprints);
      const delta = e.key === 'ArrowLeft' ? -1 : 1;
      if (side === 'start') range[0] = Math.max(0, Math.min(range[1], range[0] + delta));
      else range[1] = Math.min(sprints.length - 1, Math.max(range[0], range[1] + delta));
      story.sprintId = sprints[range[0]].id;
      story.endSprintId = sprints[range[1]].id;
      assignStoryLanes(state, story.id);
      commit();
      document.querySelector(`.card[data-id="${CSS.escape(story.id)}"] [data-edge="${side}"]`)?.focus();
    },
  });
  const el = h('div', {
    class: shared ? 'card shared' : 'card',
    draggable: 'true',
    tabindex: '0',
    title: `${shared ? `All topic products: ${products}` : products} · drag to arrange · Alt+Up/Down to change row · click to edit`,
    dataset: shared ? { id: story.id } : { id: story.id, product: story.product },
    onDragstart: (e) => {
      e.stopPropagation();
      startDrag(e, 'story', story.id, el);
    },
    onDragend: () => endDrag(el),
    onClick: () => { if (!el.classList.contains('resizing')) storyForm(story); },
    onKeydown: (e) => {
      if (e.altKey && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        moveStory(story.id, story.epicId, story.sprintId, Math.max(0, story.lane + (e.key === 'ArrowUp' ? -1 : 1)));
        document.querySelector(`.card[data-id="${CSS.escape(story.id)}"]`)?.focus();
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        storyForm(story);
      }
    },
  },
    edge('start'),
    h('span', { class: 'title' }, story.title),
    shared ? h('span', { class: 'badge', title: products }, 'Shared') : showProduct && productBadge(story.product),
    edge('end'),
  );
  return el;
}

function storyRow(epic, sprints) {
  const epicId = epic ? epic.id : null;
  const topicStories = state.stories.filter((s) => (s.epicId || null) === epicId);
  const stories = topicStories.filter(inView);
  const markers = epic ? [...(epic.markers || [])].sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name)) : [];
  const markerBand = markers.length ? markers.length * 38 + 4 : 0;
  const showProduct = view === ALL && (!epic || epic.products.length > 1);
  const laneCount = topicStories.reduce((count, story) => Math.max(count, story.lane + 1), 1);
  const cards = stories.map((story) => {
    const [start, end] = storyRange(story, sprints);
    const card = storyCard(story, showProduct);
    card.style.gridColumn = `${start + 1} / ${end + 2}`;
    card.style.gridRow = String(story.lane + (markerBand ? 2 : 1));
    return card;
  });
  const markerEls = markers.map((marker, index) => {
    const position = markerPosition(marker.date, sprints);
    return h('button', {
      type: 'button',
      class: `release-marker ${marker.color}`,
      title: `Scheduled for ${fmtDate(marker.date, true)} · click to edit`,
      'aria-label': `${marker.name}, scheduled for ${fmtDate(marker.date, true)}. Click to edit.`,
      style: `left:calc(${position * 100}%);top:${4 + index * 38}px`,
      onClick: () => markerForm(epic, marker),
    }, h('span', { class: 'marker-name' }, marker.name));
  });
  const row = h('div', {
    class: 'story-row',
    style: `grid-column: 2 / -1; grid-template-columns: repeat(${sprints.length}, var(--col)); grid-template-rows: ${markerBand ? `${markerBand}px ` : ''}repeat(${laneCount}, minmax(44px, auto)) 44px`,
    onDragover: (e) => {
      if (drag?.type !== 'story') return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      clearDropMarkers();
      const target = dropAt(e);
      if (!target) return;
      row.append(h('div', {
        class: 'story-drop-preview',
        'aria-hidden': 'true',
        style: `grid-column: ${target.start + 1} / ${target.end + 2}; grid-row: ${target.lane + (markerBand ? 2 : 1)}`,
      }, 'Move here'));
    },
    onDragleave: (e) => { if (!row.contains(e.relatedTarget)) clearDropMarkers(); },
    onDrop: (e) => {
      if (drag?.type !== 'story') return;
      e.preventDefault();
      const target = dropAt(e);
      if (target) moveStory(drag.id, epicId, sprints[target.start].id, target.lane);
    },
  },
    sprints.map((sprint, i) => h('div', {
      class: isCurrent(sprint) ? 'cell current' : 'cell',
      dataset: { sprint: sprint.id },
      style: `grid-column: ${i + 1}; grid-row: 1 / ${laneCount + (markerBand ? 3 : 2)}`,
    }, h('button', {
        type: 'button',
        class: 'add',
        onClick: () => storyForm(null, { epicId, sprintId: sprint.id, product: epic ? productFor(epic) : undefined }),
      }, '+ story'))),
    markerEls,
    cards,
  );
  const dropAt = (event) => {
    const rect = row.getBoundingClientRect();
    const column = Math.floor((event.clientX - rect.left) / (rect.width / sprints.length));
    if (column < 0 || column >= sprints.length) return null;
    const story = state.stories.find((s) => s.id === drag.id);
    const sprint = sprints[Math.max(0, column - drag.sprintOffset)];
    const range = shiftedStoryRange(story, sprint.id);
    const start = sprints.findIndex((s) => s.id === range.sprintId);
    const end = sprints.findIndex((s) => s.id === range.endSprintId);
    const heights = getComputedStyle(row).gridTemplateRows.split(' ').map(Number.parseFloat);
    let bottom = rect.top;
    const rowIndex = heights.findIndex((height) => { bottom += height; return event.clientY < bottom; });
    const lane = rowIndex < 0 ? laneCount : Math.max(0, Math.min(laneCount, rowIndex - (markerBand ? 1 : 0)));
    return { start, end, lane };
  };
  return row;
}

function markerPosition(date, sprints) {
  const day = parseISO(date).getTime();
  const dayMs = 86400000;
  const containing = sprints.findIndex((sprint) => sprint.start <= date && date <= sprint.end);
  if (containing >= 0) {
    const sprint = sprints[containing];
    const start = parseISO(sprint.start).getTime();
    const duration = Math.max(1, Math.round((parseISO(sprint.end).getTime() - start) / dayMs) + 1);
    const offset = Math.max(0, Math.round((day - start) / dayMs));
    return (containing + Math.min(offset / duration, 1)) / sprints.length;
  }
  let nearest = { distance: Infinity, position: 0 };
  sprints.forEach((sprint, index) => {
    const start = parseISO(sprint.start).getTime();
    const end = parseISO(sprint.end).getTime();
    for (const [boundary, position] of [[start, index / sprints.length], [end, (index + 1) / sprints.length]]) {
      const distance = Math.abs(day - boundary);
      if (distance < nearest.distance) nearest = { distance, position };
    }
  });
  return nearest.position;
}

function timeline(sprints) {
  const { months, quarters } = timelineSegments(sprints);
  const n = sprints.length;
  const bar = (cls, segments) => h('div', { class: `timeline-bar ${cls}` },
    segments.map((s, i) => h('div', {
      class: ['segment', i % 2 ? 'alt' : '', s.current ? 'current' : ''].filter(Boolean).join(' '),
      style: `left:${(s.a / n) * 100}%;width:${((s.b - s.a) / n) * 100}%`,
      title: s.title,
    }, h('span', {}, s.label))));
  return h('div', { class: 'head timeline' }, bar('quarters', quarters), bar('months', months));
}

function renderBoard() {
  const sprints = sortedSprints();
  const epics = visibleEpics();
  const board = document.getElementById('board');
  board.style.gridTemplateColumns = `var(--epic-col) repeat(${sprints.length}, var(--col))`;

  const cells = [
    h('div', { class: `head corner${sprints.length ? ' with-timeline' : ''}` },
      h('div', { class: 'title' }, 'Topics'),
    ),
    sprints.length > 0 && timeline(sprints),
    ...sprints.map(sprintHeader),
  ];

  [...epics, null].forEach((epic, i) => {
    cells.push(epicCell(epic, i, epics));
    if (sprints.length) cells.push(storyRow(epic, sprints));
  });

  board.replaceChildren(...cells);
  const isEmpty = state.sprints.length === 0 && state.epics.length === 0 && state.stories.length === 0;
  board.hidden = isEmpty;
  document.getElementById('empty').hidden = !isEmpty;
}

function render() {
  renderProductStyles();
  renderViews();
  renderBoard();
}

// ---------- Settings / import / export / demo ----------

function settingsForm() {
  openForm({
    title: 'Settings',
    fields: [
      {
        name: 'jiraBaseUrl',
        label: 'Jira base URL',
        type: 'url',
        value: state.jiraBaseUrl,
        placeholder: 'https://yourcompany.atlassian.net',
        hint: 'Used to turn Jira keys like ABC-123 into links.',
      },
    ],
    onSave: (d) => {
      state.jiraBaseUrl = d.jiraBaseUrl.trim();
    },
  });
}

// The format of export files and the plan file.
const serializePlan = (s) => `${JSON.stringify({ version: 7, ...s }, null, 2)}\n`;

function parsePlan(text) {
  const data = JSON.parse(text);
  if (!data || typeof data !== 'object' || (!Array.isArray(data.sprints) && typeof data.products !== 'object')) {
    throw new Error('This is not a Planning Assistant plan.');
  }
  return data;
}

function exportData() {
  const blob = new Blob([serializePlan(state)], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `planning-assistant-${todayISO()}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
}

async function importData(file) {
  try {
    const data = parsePlan(await file.text());
    if (!confirm('Replace all current plans with the imported file?')) return;
    state = normalizeState(data);
    commit();
  } catch (err) {
    alert(`Could not import this file: ${err.message}`);
  }
}

function loadDemo() {
  const start = nextMondayISO();
  state.sprints = [];
  [0, 1, 2, 3].forEach((i) => {
    const sprintStart = addDays(start, i * 14);
    state.sprints.push({
      id: uid(),
      name: nextSprintName(sprintStart),
      start: sprintStart,
      end: addDays(start, i * 14 + SPRINT_END_OFFSET),
      capacity: 40,
    });
  });
  // The demo uses the default products, re-adding any of them that were renamed or deleted.
  const demoProduct = (id) => {
    const def = DEFAULT_PRODUCTS.find((p) => p.id === id);
    const found = state.products.find((p) => p.name.toLowerCase() === def.name.toLowerCase())
      || productById(id);
    if (found) return found.id;
    const taken = state.products.some((p) => p.color.toLowerCase() === def.color);
    state.products.push({ ...def, color: taken ? nextProductColour() : def.color });
    return id;
  };
  const [A, B, C] = DEFAULT_PRODUCTS.map((p) => demoProduct(p.id));
  const epic = (name, products, jira) => ({ id: uid(), name, products, jira });
  state.epics = [
    epic('Reporting update', [A], 'DEMO-101'),
    epic('Checkout performance', [B], 'DEMO-87'),
    epic('New onboarding flow', [C], 'DEMO-112'),
    epic('Payments provider migration', [A, B], 'DEMO-120'),
    epic('Promotions engine', [B], 'DEMO-95'),
  ];
  const [e1, e2, e3, e4, e5] = state.epics.map((e) => e.id);
  const [s1, s2, s3, s4] = state.sprints.map((s) => s.id);
  state.stories = [
    { title: 'Report data model', points: 5, epicId: e1, sprintId: s1 },
    { title: 'Daily export job', points: 8, epicId: e1, sprintId: s1 },
    { title: 'Audit log fields', points: 3, epicId: e1, sprintId: s2 },
    { title: 'Profile slow queries', points: 3, epicId: e2, sprintId: s1 },
    { title: 'Cache basket totals', points: 8, epicId: e2, sprintId: s2 },
    { title: 'Lazy-load payment SDK', points: 5, epicId: e2, sprintId: s2 },
    { title: 'Welcome screens', points: 5, epicId: e3, sprintId: s2 },
    { title: 'Sign-up step redesign', points: 13, epicId: e3, sprintId: s3 },
    { title: 'Onboarding analytics', points: 3, epicId: e3, sprintId: s4 },
    { title: 'Provider sandbox setup', points: 5, epicId: e4, sprintId: s3 },
    { title: 'Dual-run payments', points: 13, epicId: e4, product: B, sprintId: s4 },
    { title: 'Promo rules API', points: 8, epicId: e5, sprintId: s4 },
    { title: 'Tech debt: logging', points: 2, epicId: null, product: C, sprintId: s3 },
  ].map((s) => ({ id: uid(), ...s, product: s.product || epicById(s.epicId).products[0] }));
  view = ALL;
  commit();
}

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

// A message and a row of buttons (null for a spacer); resolves with the clicked button's value, or null if dismissed.
function choose({ title, text, choices }) {
  return new Promise((resolve) => {
    dialog.replaceChildren(h('div', { class: 'form' },
      h('h2', {}, title),
      text.map((t) => t && h('p', { class: 'form-text' }, t)),
      h('div', { class: 'form-actions' }, choices.map((c) => (c
        ? h('button', { type: 'button', class: c.class, onClick: () => { resolve(c.value ?? null); dialog.close(); } }, c.label)
        : h('span', { class: 'spacer' })))),
    ));
    dialog.addEventListener('close', () => resolve(null), { once: true });
    dialog.showModal();
  });
}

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
  file = file || await planFile.handle.getFile();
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

// ---------- Wire up ----------

document.getElementById('add-sprint').addEventListener('click', () => sprintForm(null));
document.getElementById('add-epic').addEventListener('click', () => epicForm(null));
document.getElementById('add-story').addEventListener('click', () => storyForm(null));
document.getElementById('add-product').addEventListener('click', () => productForm(null));
document.getElementById('empty-sprint').addEventListener('click', () => sprintForm(null));
document.getElementById('empty-epic').addEventListener('click', () => epicForm(null));
document.getElementById('demo').addEventListener('click', loadDemo);
document.getElementById('settings').addEventListener('click', settingsForm);
document.getElementById('export').addEventListener('click', exportData);
const importInput = document.getElementById('import-file');
document.getElementById('import').addEventListener('click', () => importInput.click());
importInput.addEventListener('change', () => {
  if (importInput.files[0]) importData(importInput.files[0]);
  importInput.value = '';
});
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) dialog.close();
});
document.getElementById('plan-file').addEventListener('click', planFileClicked);
window.addEventListener('focus', checkPlanFile);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) checkPlanFile();
});

render();
initPlanFile();
