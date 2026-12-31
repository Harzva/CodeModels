/* CodeModels — Phase 0 Frozen SSOT State Store, URL Hash Machine & Decoupling Slots
 * - safeStorage with automatic in-memory fallback (immune to Safari private mode)
 * - Parameterized URL Hash FSM with 100% legacy anchor compatibility (#catalog/#arena/#roi/#firewall/#model/<id>)
 * - Single-overlay mutex (activeOverlay)
 * - Decoupled Playground Host registration slot (registerPlaygroundHost / getPlaygroundHost)
 */

const memLocal = new Map();
const memSession = new Map();

export const safeStorage = {
  getLocal(key) {
    try {
      const v = window.localStorage.getItem(key);
      return v === null ? (memLocal.has(key) ? memLocal.get(key) : null) : v;
    } catch {
      return memLocal.has(key) ? memLocal.get(key) : null;
    }
  },
  setLocal(key, value) {
    const str = String(value);
    memLocal.set(key, str);
    try {
      window.localStorage.setItem(key, str);
    } catch {
      // Fallback already persisted in memLocal
    }
  },
  getSession(key) {
    try {
      const v = window.sessionStorage.getItem(key);
      return v === null ? (memSession.has(key) ? memSession.get(key) : null) : v;
    } catch {
      return memSession.has(key) ? memSession.get(key) : null;
    }
  },
  setSession(key, value) {
    const str = String(value);
    memSession.set(key, str);
    try {
      window.sessionStorage.setItem(key, str);
    } catch {
      // Fallback already persisted in memSession
    }
  },
};

export const VALID_VIEWS = Object.freeze(['plaza', 'arena', 'roi', 'firewall']);
export const VALID_OVERLAYS = Object.freeze(['model-drawer', 'filter-drawer', 'compare-modal', 'submit-drawer']);
export const VALID_MODEL_TABS = Object.freeze(['overview', 'code', 'run']);
export const MAX_COMPARE = 4;

export const DEFAULT_FILTERS = Object.freeze({
  q: '',
  pillar: 'all',
  purity: 'all',
  tier: 'all',
  domain: 'all',
  era: 'all',
  bench: 'all',
  verify: 'all',
  format: 'all',
  runnableOnly: false,
  savedOnly: false,
  sort: 'era_hot',
});

export const DEFAULT_ROI = Object.freeze({
  dailyCalls: 50000,
  tokens: 220,
  price: 0.30,
  compile: 0.18,
  preset: 'startup',
});

function readJsonList(getter, key, limit = 100) {
  const raw = getter(key);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return [...new Set(parsed.filter((x) => typeof x === 'string' && x.trim().length > 0))].slice(0, limit);
    }
  } catch {
    // Ignore malformed storage
  }
  return [];
}

function resolveInitialLang() {
  try {
    const q = new URLSearchParams(window.location.search).get('lang');
    if (q === 'en' || q === 'zh') return q;
  } catch {
    // Ignore
  }
  const stored = safeStorage.getLocal('zth-lang');
  return stored === 'en' ? 'en' : 'zh';
}

function resolveInitialTheme() {
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr === 'light' || attr === 'dark') return attr;
  const stored = safeStorage.getLocal('zth-theme');
  if (stored === 'light' || stored === 'dark') return stored;
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

let currentState = {
  view: 'plaza',
  lang: resolveInitialLang(),
  theme: resolveInitialTheme(),
  viewMode: safeStorage.getLocal('codemodels-view-mode') === 'list' ? 'list' : 'matrix',
  dataStatus: 'loading', // 'loading' | 'ready' | 'error'
  dataSource: 'live',    // 'live' | 'mock'
  usedFallback: false,
  anyMockFlag: false,
  filters: { ...DEFAULT_FILTERS },
  activeOverlay: null,
  activeModelId: null,
  activeModelTab: 'overview',
  lastOverlayTrigger: null,
  savedIds: readJsonList((k) => safeStorage.getLocal(k), 'codemodels-saved-v1', 200),
  compareIds: readJsonList((k) => safeStorage.getSession(k), 'codemodels-compare-v1', MAX_COMPARE),
  arenaTab: 0,
  roi: { ...DEFAULT_ROI },
};

const listeners = new Set();
let playgroundHost = null;
let hashSyncBound = false;

export function registerPlaygroundHost(host) {
  playgroundHost = host || null;
  notify(currentState, currentState, 'playground-host');
}

export function getPlaygroundHost() {
  return playgroundHost;
}

export function getState() {
  return currentState;
}

export function subscribe(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify(next, prev, reason) {
  for (const fn of listeners) {
    try {
      fn(next, prev, reason);
    } catch (err) {
      console.error('[CodeModels state subscriber error]', err);
    }
  }
}

export function parseHashToPatch(rawHash) {
  const cleaned = String(rawHash || '').replace(/^#/, '').trim();
  if (!cleaned) {
    return {
      view: 'plaza',
      filters: { ...DEFAULT_FILTERS },
      activeOverlay: null,
      activeModelId: null,
      activeModelTab: 'overview',
      normalized: false,
    };
  }

  // Legacy alias #model/<id> or #model/<id>/run
  const modelAlias = cleaned.match(/^model\/([^/?#]+)(?:\/(overview|code|run))?(?:\?(.*))?$/i);
  if (modelAlias) {
    const id = decodeURIComponent(modelAlias[1]);
    const tab = VALID_MODEL_TABS.includes(modelAlias[2]) ? modelAlias[2] : 'overview';
    return {
      view: 'plaza',
      activeOverlay: 'model-drawer',
      activeModelId: id,
      activeModelTab: tab,
      normalized: true,
    };
  }

  const qIdx = cleaned.indexOf('?');
  const rawRoute = (qIdx >= 0 ? cleaned.slice(0, qIdx) : cleaned).toLowerCase();
  const queryStr = qIdx >= 0 ? cleaned.slice(qIdx + 1) : '';
  const params = new URLSearchParams(queryStr);

  let view = 'plaza';
  let normalized = false;
  if (rawRoute === 'arena') view = 'arena';
  else if (rawRoute === 'roi') view = 'roi';
  else if (rawRoute === 'firewall') view = 'firewall';
  else if (rawRoute === 'catalog' || rawRoute === 'plaza' || rawRoute === 'overview' || rawRoute === '') {
    view = 'plaza';
    if (rawRoute === 'overview') normalized = true;
  }

  const nextFilters = { ...DEFAULT_FILTERS };
  if (params.has('q')) nextFilters.q = params.get('q') || '';
  if (params.has('pillar')) nextFilters.pillar = params.get('pillar') || 'all';
  if (params.has('purity')) nextFilters.purity = params.get('purity') || 'all';
  if (params.has('tier')) nextFilters.tier = params.get('tier') || 'all';
  if (params.has('domain')) nextFilters.domain = params.get('domain') || 'all';
  if (params.has('gen')) nextFilters.era = params.get('gen') || 'all';
  if (params.has('era')) nextFilters.era = params.get('era') || 'all';
  if (params.has('bench')) nextFilters.bench = params.get('bench') || 'all';
  if (params.has('verify')) nextFilters.verify = params.get('verify') || 'all';
  if (params.has('format')) nextFilters.format = params.get('format') || 'all';
  if (params.get('runnable') === '1' || params.get('runnable') === 'true') nextFilters.runnableOnly = true;
  if (params.get('saved') === '1' || params.get('saved') === 'true') nextFilters.savedOnly = true;
  if (params.has('sort')) nextFilters.sort = params.get('sort') || 'era_hot';

  const modelId = params.get('model') || null;
  const rawTab = params.get('tab') || 'overview';
  const activeModelTab = VALID_MODEL_TABS.includes(rawTab) ? rawTab : 'overview';

  return {
    view,
    filters: nextFilters,
    activeOverlay: modelId ? 'model-drawer' : null,
    activeModelId: modelId,
    activeModelTab,
    normalized,
  };
}

export function serializeStateToHash(st) {
  const route = st.view === 'plaza' ? 'catalog' : st.view;
  const params = new URLSearchParams();
  if (st.view === 'plaza') {
    const f = st.filters || DEFAULT_FILTERS;
    if (f.q && f.q.trim()) params.set('q', f.q.trim());
    if (f.pillar && f.pillar !== 'all') params.set('pillar', f.pillar);
    if (f.purity && f.purity !== 'all') params.set('purity', f.purity);
    if (f.tier && f.tier !== 'all') params.set('tier', f.tier);
    if (f.domain && f.domain !== 'all') params.set('domain', f.domain);
    if (f.era && f.era !== 'all') params.set('gen', f.era);
    if (f.bench && f.bench !== 'all') params.set('bench', f.bench);
    if (f.verify && f.verify !== 'all') params.set('verify', f.verify);
    if (f.format && f.format !== 'all') params.set('format', f.format);
    if (f.runnableOnly) params.set('runnable', '1');
    if (f.savedOnly) params.set('saved', '1');
    if (f.sort && f.sort !== 'era_hot') params.set('sort', f.sort);
  }
  if (st.activeOverlay === 'model-drawer' && st.activeModelId) {
    params.set('model', st.activeModelId);
    if (st.activeModelTab && st.activeModelTab !== 'overview') {
      params.set('tab', st.activeModelTab);
    }
  }
  const qs = params.toString();
  if (route === 'catalog' && !qs) {
    return '#catalog';
  }
  return qs ? `#${route}?${qs}` : `#${route}`;
}

function syncUrlHash(nextState, mode) {
  if (!mode || mode === 'none') return;
  if (typeof window === 'undefined' || !window.history) return;
  const targetHash = serializeStateToHash(nextState);
  if (window.location.hash === targetHash) return;
  try {
    const url = window.location.pathname + window.location.search + targetHash;
    if (mode === 'push') {
      window.history.pushState({ hash: targetHash }, '', url);
    } else {
      window.history.replaceState({ hash: targetHash }, '', url);
    }
  } catch {
    // Ignore history restrictions under unusual origins
  }
}

export function setState(patch, opts = {}) {
  const prev = currentState;
  const next = {
    ...prev,
    ...patch,
    filters: patch.filters ? { ...prev.filters, ...patch.filters } : prev.filters,
    roi: patch.roi ? { ...prev.roi, ...patch.roi } : prev.roi,
  };
  currentState = next;
  if (opts.history && opts.history !== 'none') {
    syncUrlHash(next, opts.history);
  }
  notify(next, prev, opts.reason || 'update');
  return next;
}

export function navigateView(view, opts = {}) {
  const target = VALID_VIEWS.includes(view) ? view : 'plaza';
  const patch = {
    view: target,
    activeOverlay: null,
    activeModelId: null,
    activeModelTab: 'overview',
  };
  setState(patch, { history: opts.history || 'push', reason: 'navigate' });
  if (opts.scrollTop !== false && typeof window !== 'undefined') {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
}

export function updateFilters(filterPatch, opts = {}) {
  setState(
    {
      view: 'plaza',
      filters: { ...currentState.filters, ...filterPatch },
    },
    { history: opts.history || 'replace', reason: 'filters' }
  );
}

export function resetFilters() {
  setState(
    {
      view: 'plaza',
      filters: { ...DEFAULT_FILTERS },
    },
    { history: 'replace', reason: 'filters-reset' }
  );
}

export function openModelDrawer(modelId, tab = 'overview', triggerEl = null) {
  if (!modelId) return;
  const safeTab = VALID_MODEL_TABS.includes(tab) ? tab : 'overview';
  setState(
    {
      activeOverlay: 'model-drawer',
      activeModelId: modelId,
      activeModelTab: safeTab,
      lastOverlayTrigger: triggerEl || document.activeElement || null,
    },
    { history: 'push', reason: 'overlay-open' }
  );
}

export function setModelDrawerTab(tab) {
  if (currentState.activeOverlay !== 'model-drawer') return;
  const safeTab = VALID_MODEL_TABS.includes(tab) ? tab : 'overview';
  setState({ activeModelTab: safeTab }, { history: 'replace', reason: 'drawer-tab' });
}

export function openOverlay(name, triggerEl = null) {
  if (!VALID_OVERLAYS.includes(name)) return;
  setState(
    {
      activeOverlay: name,
      activeModelId: name === 'model-drawer' ? currentState.activeModelId : null,
      lastOverlayTrigger: triggerEl || document.activeElement || null,
    },
    { history: name === 'model-drawer' ? 'push' : 'none', reason: 'overlay-open' }
  );
}

export function closeOverlay() {
  if (!currentState.activeOverlay) return;
  const wasModel = currentState.activeOverlay === 'model-drawer';
  const trigger = currentState.lastOverlayTrigger;
  setState(
    {
      activeOverlay: null,
      activeModelId: null,
      activeModelTab: 'overview',
      lastOverlayTrigger: null,
    },
    { history: wasModel ? 'push' : 'none', reason: 'overlay-close' }
  );
  if (trigger && typeof trigger.focus === 'function' && document.contains(trigger)) {
    try {
      trigger.focus({ preventScroll: true });
    } catch {
      trigger.focus();
    }
  }
}

export function toggleSaved(modelId) {
  if (!modelId) return false;
  const set = new Set(currentState.savedIds);
  let added = false;
  if (set.has(modelId)) {
    set.delete(modelId);
  } else {
    set.add(modelId);
    added = true;
  }
  const nextIds = [...set];
  safeStorage.setLocal('codemodels-saved-v1', JSON.stringify(nextIds));
  setState({ savedIds: nextIds }, { history: 'none', reason: 'saved' });
  return added;
}

export function addSavedBatch(ids) {
  const set = new Set(currentState.savedIds);
  let added = 0;
  for (const id of ids || []) {
    if (id && !set.has(id)) {
      set.add(id);
      added += 1;
    }
  }
  const nextIds = [...set];
  safeStorage.setLocal('codemodels-saved-v1', JSON.stringify(nextIds));
  setState({ savedIds: nextIds }, { history: 'none', reason: 'saved' });
  return added;
}

export function clearSaved() {
  safeStorage.setLocal('codemodels-saved-v1', '[]');
  setState(
    {
      savedIds: [],
      filters: currentState.filters.savedOnly ? { ...currentState.filters, savedOnly: false } : currentState.filters,
    },
    { history: 'replace', reason: 'saved-clear' }
  );
}

export function toggleCompare(modelId) {
  if (!modelId) return { ok: false, reason: 'invalid' };
  const list = [...currentState.compareIds];
  const idx = list.indexOf(modelId);
  if (idx >= 0) {
    list.splice(idx, 1);
    safeStorage.setSession('codemodels-compare-v1', JSON.stringify(list));
    setState({ compareIds: list }, { history: 'none', reason: 'compare' });
    return { ok: true, added: false, count: list.length };
  }
  if (list.length >= MAX_COMPARE) {
    return { ok: false, reason: 'limit', max: MAX_COMPARE, count: list.length };
  }
  list.push(modelId);
  safeStorage.setSession('codemodels-compare-v1', JSON.stringify(list));
  setState({ compareIds: list }, { history: 'none', reason: 'compare' });
  return { ok: true, added: true, count: list.length };
}

export function removeCompare(modelId) {
  const list = currentState.compareIds.filter((id) => id !== modelId);
  safeStorage.setSession('codemodels-compare-v1', JSON.stringify(list));
  const nextOverlay = list.length === 0 && currentState.activeOverlay === 'compare-modal' ? null : currentState.activeOverlay;
  setState({ compareIds: list, activeOverlay: nextOverlay }, { history: 'none', reason: 'compare' });
}

export function clearCompare() {
  safeStorage.setSession('codemodels-compare-v1', '[]');
  const nextOverlay = currentState.activeOverlay === 'compare-modal' ? null : currentState.activeOverlay;
  setState({ compareIds: [], activeOverlay: nextOverlay }, { history: 'none', reason: 'compare' });
}

export function setLang(lang) {
  const next = lang === 'en' ? 'en' : 'zh';
  safeStorage.setLocal('zth-lang', next);
  document.documentElement.lang = next === 'en' ? 'en' : 'zh-CN';
  setState({ lang: next }, { history: 'none', reason: 'lang' });
}

export function setTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light';
  safeStorage.setLocal('zth-theme', next);
  document.documentElement.setAttribute('data-theme', next);
  setState({ theme: next }, { history: 'none', reason: 'theme' });
}

export function toggleTheme() {
  setTheme(currentState.theme === 'dark' ? 'light' : 'dark');
}

export function setViewMode(mode) {
  const next = mode === 'list' ? 'list' : 'matrix';
  safeStorage.setLocal('codemodels-view-mode', next);
  setState({ viewMode: next }, { history: 'none', reason: 'view-mode' });
}

export function setArenaTab(idx) {
  const n = Number(idx);
  setState({ arenaTab: Number.isFinite(n) && n >= 0 ? n : 0 }, { history: 'none', reason: 'arena-tab' });
}

export function updateRoi(roiPatch) {
  setState({ roi: { ...currentState.roi, ...roiPatch } }, { history: 'none', reason: 'roi' });
}

export function initHashSync() {
  if (hashSyncBound) return;
  hashSyncBound = true;

  const applyFromLocation = (isInitial) => {
    const parsed = parseHashToPatch(window.location.hash);
    const patch = {
      view: parsed.view,
      activeOverlay: parsed.activeOverlay,
      activeModelId: parsed.activeModelId,
      activeModelTab: parsed.activeModelTab,
    };
    if (parsed.filters) {
      patch.filters = parsed.filters;
    }
    setState(patch, {
      history: isInitial && parsed.normalized ? 'replace' : 'none',
      reason: 'hashchange',
    });
  };

  applyFromLocation(true);
  window.addEventListener('hashchange', () => applyFromLocation(false));
  window.addEventListener('popstate', () => applyFromLocation(false));
}
