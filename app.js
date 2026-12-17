'use strict';

// ---------- State ----------
// One team, one set of sprints (with team capacity). Products have a stable `id` (what topics and
// stories reference) plus an editable name and colour. Topics (stored as `epics`) belong to one or
// more products and are kept in a single global priority order. A story belongs to one product,
// or uses product: null to share all products of a multi-product topic.

let storageBlocked = null;

function loadState() {
  for (const key of [STORAGE_KEY, LEGACY_STORAGE_KEY]) {
    try {
      const raw = JSON.parse(localStorage.getItem(key));
      if (raw) return normalizeState(raw);
    } catch (err) {
      if (err instanceof PlanVersionError || err instanceof PlanValidationError) {
        storageBlocked = err;
        return emptyState();
      }
      // Unreadable legacy storage retains the existing fallback to the next key.
    }
  }
  return emptyState();
}

let state = loadState();
let view = ALL; // ALL or a product code; the board always opens on the combined view

function save() {
  ensureCompatibleStorage();
  localStorage.setItem(STORAGE_KEY, serializePlan(state));
}

function lockStorage(err) {
  storageBlocked = err;
  document.querySelector('.toolbar').inert = true;
  document.querySelector('main').inert = true;
  if (dialog.open) dialog.close();
  alert(`The board is locked to protect the plan saved in this browser. ${err.message}`);
}

function ensureCompatibleStorage() {
  try {
    if (storageBlocked) throw storageBlocked;
    const text = localStorage.getItem(STORAGE_KEY);
    if (text) {
      let raw;
      try {
        raw = JSON.parse(text);
      } catch (err) {
        if (!(err instanceof SyntaxError)) throw err;
        // Keep loadState's existing recovery from unreadable JSON.
        return;
      }
      assertPlanVersion(raw);
      assertPlanData(raw);
    }
  } catch (err) {
    if (err instanceof PlanVersionError || err instanceof PlanValidationError) lockStorage(err);
    throw err;
  }
}

function commit() {
  try {
    ensureCompatibleStorage();
    scheduleOrphans(state);
    save();
  } catch (err) {
    if (err instanceof PlanVersionError || err instanceof PlanValidationError) return;
    throw err;
  }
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
const storyProducts = (story) => resolveStoryProducts(story, state);
const productFor = (epic, preferred, fallback = view) => resolveProduct(epic, preferred, fallback);

// ---------- Helpers ----------

function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
  }
  return el;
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
  if (safeHttpUrl(ref)) return safeHttpUrl(ref);
  const base = (state.jiraBaseUrl || '').trim().replace(/\/+$/, '');
  if (JIRA_KEY.test(ref) && safeHttpUrl(base)) return safeHttpUrl(`${base}/browse/${ref}`);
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
let productStyleSheet;
function renderProductStyles() {
  if (!productStyleSheet) {
    productStyleSheet = new CSSStyleSheet();
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, productStyleSheet];
  }
  // CSSOM updates preserve dynamic colours without allowing inline stylesheet text in the CSP.
  const sheet = productStyleSheet;
  while (sheet.cssRules.length) sheet.deleteRule(0);
  for (const p of state.products) {
    sheet.insertRule(`[data-product="${CSS.escape(p.id)}"] {`
      + ` --product: ${p.color}; --product-soft: color-mix(in srgb, ${p.color} 14%, #fff); }`, sheet.cssRules.length);
  }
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

function markerForm(epic, marker, sprint) {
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
        value: marker?.date || sprint?.start || sortedSprints()[0].start,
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

function shiftedStoryRange(story, sprintId) {
  const sprints = sortedSprints();
  const [first, last] = storyRange(story, sprints);
  const length = last - first + 1;
  const target = sprints.findIndex((s) => s.id === sprintId);
  const start = Math.min(target, sprints.length - length);
  return { sprintId: sprints[start].id, endSprintId: sprints[start + length - 1].id };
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
  const byProduct = productLoads(sprintStories, state);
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
    loadBlock(storiesInSprint(state, sprint.id), sprint.capacity),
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
  const hasMarkers = markers.length > 0;
  const showProduct = view === ALL && (!epic || epic.products.length > 1);
  const laneCount = topicStories.reduce((count, story) => Math.max(count, story.lane + 1), 1);
  const cards = stories.map((story) => {
    const [start, end] = storyRange(story, sprints);
    const card = storyCard(story, showProduct);
    card.style.gridColumn = `${start + 1} / ${end + 2}`;
    card.style.gridRow = String(story.lane + (hasMarkers ? 2 : 1));
    return card;
  });
  const markerEls = markers.map((marker) => {
    const position = markerPosition(marker.date, sprints);
    const tooltipId = `marker-date-${uid()}`;
    return h('button', {
      type: 'button',
      class: `release-marker ${marker.color}`,
      'aria-label': `${marker.name}. Click to edit.`,
      'aria-describedby': tooltipId,
      style: `left:calc(${position * 100}%);top:4px`,
      onClick: () => markerForm(epic, marker),
      onKeydown: (e) => {
        if (e.key === 'Escape') e.currentTarget.dataset.tooltipDismissed = 'true';
      },
      onMouseleave: (e) => { delete e.currentTarget.dataset.tooltipDismissed; },
      onBlur: (e) => { delete e.currentTarget.dataset.tooltipDismissed; },
    },
      h('span', { class: 'marker-name' }, marker.name),
      h('span', { id: tooltipId, class: 'marker-tooltip', role: 'tooltip' }, `Scheduled for ${fmtDate(marker.date, true)}`),
    );
  });
  const row = h('div', {
    class: 'story-row',
    style: `grid-column: 2 / -1; grid-template-columns: repeat(${sprints.length}, var(--col)); grid-template-rows: ${hasMarkers ? 'var(--marker-band, 42px) ' : ''}repeat(${laneCount}, minmax(44px, auto)) 44px`,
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
        style: `grid-column: ${target.start + 1} / ${target.end + 2}; grid-row: ${target.lane + (hasMarkers ? 2 : 1)}`,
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
      style: `grid-column: ${i + 1}; grid-row: 1 / ${laneCount + (hasMarkers ? 3 : 2)}`,
    }, h('div', { class: 'cell-actions' }, h('button', {
        type: 'button',
        class: 'add',
        onClick: () => storyForm(null, { epicId, sprintId: sprint.id, product: epic ? productFor(epic) : undefined }),
      }, '+ story'),
      epic && h('button', {
        type: 'button',
        class: 'add marker-add',
        onClick: () => markerForm(epic, null, sprint),
      }, '+ marker')))),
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
    const lane = rowIndex < 0 ? laneCount : Math.max(0, Math.min(laneCount, rowIndex - (hasMarkers ? 1 : 0)));
    return { start, end, lane };
  };
  return row;
}

function layoutMarkers(row) {
  const markers = [...row.querySelectorAll('.release-marker')];
  if (!markers.length) return;
  const { lines, lineCount } = packMarkerLines(markers.map((marker) => marker.getBoundingClientRect()));
  markers.forEach((marker, index) => { marker.style.top = `${4 + lines[index] * 38}px`; });
  row.style.setProperty('--marker-band', `${4 + lineCount * 38}px`);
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
  // Measure attached, visible labels rather than estimating their text widths.
  board.querySelectorAll('.story-row').forEach(layoutMarkers);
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
      if (d.jiraBaseUrl.trim() && !safeHttpUrl(d.jiraBaseUrl)) return 'Enter an HTTP or HTTPS URL without credentials (at most 2048 characters).';
      state.jiraBaseUrl = d.jiraBaseUrl.trim();
    },
  });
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
    if (file.size > MAX_PLAN_BYTES) throw new PlanValidationError('file exceeds 10 MiB.');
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
