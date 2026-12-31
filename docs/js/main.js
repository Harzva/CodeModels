/* CodeModels — App Shell Orchestrator (S6 / v4)
 * Single ES Module entrypoint coordinating:
 * - Playground registry initialization (prior to overlay mounting)
 * - Persistent overlays (model drawer, compare tray/modal, submit modal)
 * - Topbar navigation, language/theme toggles, footer & data-source banner
 * - Global keyboard shortcuts ('/' -> plaza search, 'Escape' -> close overlay)
 * - Lazy-once view mounting with honest loading/error states (never opacity: 0)
 * - Store subscription, URL hash sync, and resilient loadAllData() hydration
 */

import {
  getState,
  subscribe,
  setState,
  navigateView,
  openOverlay,
  closeOverlay,
  setLang,
  toggleTheme,
  initHashSync,
} from './core/state.js';
import { clearNode, el } from './core/dom.js';
import { loadAllData, getModels } from './data/models.js';
import { getLockedSubtitle } from './data/i18n.js';
import { initPlaygroundRegistry } from './playground/registry.js';
import { mountPlaza, updatePlaza } from './views/plaza.js';
import { mountArena, updateArena } from './views/arena.js';
import { mountRoi, updateRoi } from './views/roi.js';
import { mountFirewall, updateFirewall } from './views/firewall.js';
import { mountModelDrawer, syncModelDrawer } from './components/drawer.js';
import { mountCompare, syncCompare } from './components/compare.js';
import { mountSubmitModal, syncSubmitModal } from './components/submit-modal.js';

const SHELL_COPY = Object.freeze({
  zh: Object.freeze({
    skipLink: '跳至主内容',
    brandAria: 'CodeModels 模型广场首页',
    navAria: '主导航',
    langAria: '语言切换',
    submitBtn: '+ 提交模型',
    themeToDark: '深色',
    themeToDarkAria: '切换深色模式',
    themeToLight: '浅色',
    themeToLightAria: '切换浅色模式',
    repoFooter: 'GitHub 仓库',
    nav: Object.freeze({
      plaza: '模型广场',
      arena: 'M1 Max 实测',
      roi: '回本测算',
      firewall: '核验红线',
    }),
    footerNav: Object.freeze({
      plaza: '模型广场',
      arena: 'M1 Max 实测',
      firewall: '核验红线',
    }),
    mockBadge: '预览数据',
    mockText: '当前显示本地 Mock 契约数据，等待同步真实导出数据（./data/*.json）。',
    fallbackBadge: '降级数据',
    fallbackText: '部分真实数据加载失败，当前已自动回退至本地契约数据（./data/*.json）。',
    errorBadge: '加载失败',
    errorBannerPrefix: '模型数据加载失败：',
    errorTitle: '暂时无法加载模型数据',
    errorDefaultMsg: '未能读取本地模型目录或实测数据文件。',
    errorFileHint: '当前通过 file:// 打开页面，浏览器可能阻止读取 JSON。请在仓库根目录运行 python3 -m http.server -d docs 8080 后访问 http://127.0.0.1:8080/。',
    errorRetry: '重新加载',
    loadingText: '正在加载 CodeModels 纯代码模型广场（源码核验 · 0 权重 · 0 Token）…',
    loadingView: '正在加载视图数据…',
    viewErrorTitle: '视图渲染异常',
    footerLoading: 'CodeModels · 离线借 AI 编译、部署期 0 权重 · 0 Token',
    footerReady: (s) => `CodeModels · ${s.total} 项纯代码模型（${s.l1} 可直接运行 · ${s.l2} 生成工具 · ${s.runnable} 可试跑）· 0 权重 · 0 Token`,
    plazaCountAria: (n) => `共 ${n} 项模型`,
  }),
  en: Object.freeze({
    skipLink: 'Skip to main content',
    brandAria: 'CodeModels Plaza Home',
    navAria: 'Primary navigation',
    langAria: 'Language selector',
    submitBtn: '+ Submit',
    themeToDark: 'Dark',
    themeToDarkAria: 'Switch to dark mode',
    themeToLight: 'Light',
    themeToLightAria: 'Switch to light mode',
    repoFooter: 'GitHub Repo',
    nav: Object.freeze({
      plaza: 'Plaza',
      arena: 'Benchmarks',
      roi: 'ROI',
      firewall: 'Rules',
    }),
    footerNav: Object.freeze({
      plaza: 'Plaza',
      arena: 'Benchmarks',
      firewall: 'Rules',
    }),
    mockBadge: 'Preview data',
    mockText: 'Showing local mock contract data while live ./data/*.json exports are unavailable.',
    fallbackBadge: 'Fallback data',
    fallbackText: 'Some live data files were unavailable; fell back to local contract data (./data/*.json).',
    errorBadge: 'Load error',
    errorBannerPrefix: 'Failed to load model data: ',
    errorTitle: 'Unable to load catalog data',
    errorDefaultMsg: 'Could not read local catalog or benchmark data files.',
    errorFileHint: 'This page is opened via file://, which blocks ES Module/JSON fetches in browsers. Run python3 -m http.server -d docs 8080 and open http://127.0.0.1:8080/.',
    errorRetry: 'Retry',
    loadingText: 'Loading CodeModels Pure-Code Plaza (source-audited · 0 weights · 0 tokens)…',
    loadingView: 'Loading view data…',
    viewErrorTitle: 'View render error',
    footerLoading: 'CodeModels · Compile-time AI, runtime 0 weights · 0 tokens',
    footerReady: (s) => `CodeModels · ${s.total} pure-code models (${s.l1} ready to run · ${s.l2} generators · ${s.runnable} live) · 0 weights · 0 tokens`,
    plazaCountAria: (n) => `${n} models total`,
  }),
});

const VIEW_DEFS = Object.freeze({
  plaza: Object.freeze({ panelId: 'view-plaza', mount: mountPlaza, update: updatePlaza }),
  arena: Object.freeze({ panelId: 'view-arena', mount: mountArena, update: updateArena }),
  roi: Object.freeze({ panelId: 'view-roi', mount: mountRoi, update: updateRoi }),
  firewall: Object.freeze({ panelId: 'view-firewall', mount: mountFirewall, update: updateFirewall }),
});

const VIEW_NAMES = Object.freeze(Object.keys(VIEW_DEFS));

let booted = false;
let syncedOnce = false;
let loadInFlight = null;
let lastLoadError = '';
let focusSearchRaf = 0;

const mountedViews = new Set();
const panelFallbackKind = new Map(); // viewName -> 'loading' | 'error' | 'view-error'
const viewPanels = new Map();
const overlaysReady = { drawer: false, compare: false, submit: false };
const els = {};

function getCopy(lang) {
  return lang === 'en' ? SHELL_COPY.en : SHELL_COPY.zh;
}

function isFileProtocol() {
  return typeof window !== 'undefined' && Boolean(window.location && window.location.protocol === 'file:');
}

function isPlainLeftClick(event) {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey &&
    !event.defaultPrevented
  );
}

function isTypingTarget(target) {
  if (!(target instanceof Element)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"], [contenteditable=""], [role="textbox"]'));
}

function sanitizeErrorMessage(err) {
  const raw = err && typeof err === 'object' && 'message' in err ? err.message : String(err || '');
  const compact = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!compact) return '';
  const redacted = compact.replace(/(?:\/[A-Za-z0-9._-]+){3,}/g, '[path]');
  return redacted.length > 200 ? `${redacted.slice(0, 197)}…` : redacted;
}

function computeModelStats(models) {
  let l1 = 0;
  let l2 = 0;
  let runnable = 0;
  const list = Array.isArray(models) ? models : [];
  for (let i = 0; i < list.length; i += 1) {
    const m = list[i];
    if (!m) continue;
    if (m.tier === 'L1_artifact') l1 += 1;
    else if (m.tier === 'L2_factory') l2 += 1;
    if (m.runnable === true) runnable += 1;
  }
  return { total: list.length, l1, l2, runnable };
}

function cacheElements() {
  els.skipLink = document.getElementById('skip-link');
  els.brand = document.querySelector('.shell-brand');
  els.nav = document.getElementById('primary-nav');
  els.navTabs = [...document.querySelectorAll('#primary-nav [data-view]')];
  els.submitBtn = document.getElementById('btn-open-submit');
  els.langToggle = document.getElementById('lang-toggle');
  els.langZh = document.getElementById('lang-zh');
  els.langEn = document.getElementById('lang-en');
  els.themeToggle = document.getElementById('theme-toggle');
  els.themeToggleText = els.themeToggle ? els.themeToggle.querySelector('.theme-toggle-text') : null;
  els.fileBanner = document.getElementById('file-protocol-banner');
  els.dataBanner = document.getElementById('data-source-banner');
  els.dataBannerBadge = document.getElementById('data-source-banner-badge');
  els.dataBannerText = document.getElementById('data-source-banner-text');
  els.footerLinks = [...document.querySelectorAll('[data-footer-view]')];
  els.footerRepoLink = document.querySelector('.shell-footer-links a[href^="https://github.com/"]');
  els.footerMeta = document.getElementById('footer-meta');
  els.trayRoot = document.getElementById('compare-tray-root');
  els.overlayRoot = document.getElementById('overlay-root');

  for (const name of VIEW_NAMES) {
    const panel = document.getElementById(VIEW_DEFS[name].panelId);
    if (panel) viewPanels.set(name, panel);
  }
}

function mountOverlays() {
  if (!els.overlayRoot) return;
  try {
    mountModelDrawer(els.overlayRoot);
    overlaysReady.drawer = true;
  } catch (err) {
    console.error('[CodeModels] mountModelDrawer failed', err);
  }
  try {
    mountCompare(els.trayRoot, els.overlayRoot);
    overlaysReady.compare = true;
  } catch (err) {
    console.error('[CodeModels] mountCompare failed', err);
  }
  try {
    mountSubmitModal(els.overlayRoot);
    overlaysReady.submit = true;
  } catch (err) {
    console.error('[CodeModels] mountSubmitModal failed', err);
  }
}

function syncOverlays(state) {
  if (overlaysReady.drawer) {
    try {
      syncModelDrawer(state);
    } catch (err) {
      console.error('[CodeModels] syncModelDrawer failed', err);
    }
  }
  if (overlaysReady.compare) {
    try {
      syncCompare(state);
    } catch (err) {
      console.error('[CodeModels] syncCompare failed', err);
    }
  }
  if (overlaysReady.submit) {
    try {
      syncSubmitModal(state);
    } catch (err) {
      console.error('[CodeModels] syncSubmitModal failed', err);
    }
  }
}

function focusPlazaSearch(attempt = 0) {
  if (focusSearchRaf) {
    window.cancelAnimationFrame(focusSearchRaf);
    focusSearchRaf = 0;
  }
  const input = document.getElementById('catalog-search');
  if (input && !input.disabled && !input.hidden && !input.closest('[hidden]')) {
    try {
      input.focus({ preventScroll: false });
    } catch {
      input.focus();
    }
    if (typeof input.select === 'function') {
      input.select();
    }
    return;
  }
  if (attempt < 5 && getState().view === 'plaza' && getState().dataStatus !== 'error') {
    focusSearchRaf = window.requestAnimationFrame(() => {
      focusSearchRaf = 0;
      focusPlazaSearch(attempt + 1);
    });
  }
}

function bindShellEvents() {
  if (els.brand) {
    els.brand.addEventListener('click', (event) => {
      if (!isPlainLeftClick(event)) return;
      event.preventDefault();
      navigateView('plaza');
    });
  }

  for (const tab of els.navTabs) {
    tab.addEventListener('click', (event) => {
      if (!isPlainLeftClick(event)) return;
      const view = tab.getAttribute('data-view');
      if (!view || !VIEW_DEFS[view]) return;
      event.preventDefault();
      navigateView(view);
    });
  }

  for (const link of els.footerLinks) {
    link.addEventListener('click', (event) => {
      if (!isPlainLeftClick(event)) return;
      const view = link.getAttribute('data-footer-view');
      if (!view || !VIEW_DEFS[view]) return;
      event.preventDefault();
      navigateView(view);
    });
  }

  if (els.submitBtn) {
    els.submitBtn.addEventListener('click', () => {
      openOverlay('submit-drawer', els.submitBtn);
    });
  }

  if (els.langZh) {
    els.langZh.addEventListener('click', () => setLang('zh'));
  }
  if (els.langEn) {
    els.langEn.addEventListener('click', () => setLang('en'));
  }

  if (els.themeToggle) {
    els.themeToggle.addEventListener('click', () => toggleTheme());
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (getState().activeOverlay) {
        event.preventDefault();
        closeOverlay();
      }
      return;
    }

    if (
      event.key === '/' &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !event.defaultPrevented &&
      !isTypingTarget(event.target)
    ) {
      event.preventDefault();
      const st = getState();
      if (st.view !== 'plaza' || st.activeOverlay) {
        navigateView('plaza', { scrollTop: true });
      }
      focusPlazaSearch(0);
    }
  });
}

function updateNavTabContent(tab, view, label, stats, showCount, copy) {
  let labelNode = tab.querySelector('.shell-nav-label');
  if (!labelNode) {
    clearNode(tab);
    labelNode = el('span', { className: 'shell-nav-label' });
    tab.appendChild(labelNode);
  }
  if (labelNode.textContent !== label) {
    labelNode.textContent = label;
  }

  if (view === 'plaza') {
    let badge = tab.querySelector('.shell-nav-count');
    if (showCount && stats.total > 0) {
      const countText = String(stats.total);
      if (!badge) {
        badge = el('span', { className: 'shell-nav-count tabular-nums' });
        tab.appendChild(badge);
      }
      if (badge.textContent !== countText) {
        badge.textContent = countText;
      }
      badge.setAttribute('aria-label', copy.plazaCountAria(stats.total));
      badge.hidden = false;
    } else if (badge) {
      badge.hidden = true;
    }
  }
}

function syncChrome(state, copy, stats) {
  const docEl = document.documentElement;
  const targetLang = state.lang === 'en' ? 'en' : 'zh-CN';
  if (docEl.lang !== targetLang) docEl.lang = targetLang;
  if (docEl.getAttribute('data-theme') !== state.theme) {
    docEl.setAttribute('data-theme', state.theme);
  }

  let subtitle = '';
  try {
    subtitle = getLockedSubtitle(state.lang);
  } catch {
    subtitle = state.lang === 'en'
      ? 'Compile-Time AI, Runtime Pure Code — 0 Weights · 0 API Tokens'
      : '离线借 AI 炼出纯代码模型，上线 0 权重 · 0 Token 推理';
  }
  const nextTitle = `CodeModels — ${subtitle}`;
  if (document.title !== nextTitle) {
    document.title = nextTitle;
  }

  if (els.skipLink && els.skipLink.textContent !== copy.skipLink) {
    els.skipLink.textContent = copy.skipLink;
  }
  if (els.brand) els.brand.setAttribute('aria-label', copy.brandAria);
  if (els.nav) els.nav.setAttribute('aria-label', copy.navAria);
  if (els.langToggle) els.langToggle.setAttribute('aria-label', copy.langAria);

  const isEn = state.lang === 'en';
  if (els.langZh) {
    els.langZh.classList.toggle('is-active', !isEn);
    els.langZh.setAttribute('aria-pressed', String(!isEn));
  }
  if (els.langEn) {
    els.langEn.classList.toggle('is-active', isEn);
    els.langEn.setAttribute('aria-pressed', String(isEn));
  }

  const isDark = state.theme === 'dark';
  if (els.themeToggle) {
    els.themeToggle.setAttribute('aria-pressed', String(isDark));
    els.themeToggle.setAttribute('aria-label', isDark ? copy.themeToLightAria : copy.themeToDarkAria);
  }
  if (els.themeToggleText) {
    const label = isDark ? copy.themeToLight : copy.themeToDark;
    if (els.themeToggleText.textContent !== label) {
      els.themeToggleText.textContent = label;
    }
  }

  if (els.submitBtn && els.submitBtn.textContent !== copy.submitBtn) {
    els.submitBtn.textContent = copy.submitBtn;
  }

  const showCount = state.dataStatus === 'ready';
  for (const tab of els.navTabs) {
    const view = tab.getAttribute('data-view');
    if (!view || !VIEW_DEFS[view]) continue;
    const isActive = state.view === view;
    tab.classList.toggle('is-active', isActive);
    if (isActive) {
      tab.setAttribute('aria-current', 'page');
    } else {
      tab.removeAttribute('aria-current');
    }
    updateNavTabContent(tab, view, copy.nav[view] || view, stats, showCount, copy);
  }

  for (const link of els.footerLinks) {
    const view = link.getAttribute('data-footer-view');
    const label = copy.footerNav[view];
    if (label && link.textContent !== label) {
      link.textContent = label;
    }
  }
  if (els.footerRepoLink && els.footerRepoLink.textContent !== copy.repoFooter) {
    els.footerRepoLink.textContent = copy.repoFooter;
  }
  if (els.footerMeta) {
    const nextFooter = state.dataStatus === 'ready' ? copy.footerReady(stats) : copy.footerLoading;
    if (els.footerMeta.textContent !== nextFooter) {
      els.footerMeta.textContent = nextFooter;
    }
  }
}

function syncDataBanner(state, copy) {
  const banner = els.dataBanner;
  if (!banner) return;

  if (state.dataStatus === 'error') {
    banner.hidden = false;
    banner.classList.remove('shell-notice-amber');
    banner.classList.add('shell-notice-error');
    banner.setAttribute('role', 'alert');
    if (els.dataBannerBadge) els.dataBannerBadge.textContent = copy.errorBadge;
    if (els.dataBannerText) {
      const detail = lastLoadError || copy.errorDefaultMsg;
      els.dataBannerText.textContent = `${copy.errorBannerPrefix}${detail}`;
    }
    return;
  }

  const isMockOrFallback =
    state.dataStatus === 'ready' &&
    (state.dataSource === 'mock' || state.usedFallback || state.anyMockFlag);

  if (isMockOrFallback) {
    banner.hidden = false;
    banner.classList.remove('shell-notice-error');
    banner.classList.add('shell-notice-amber');
    banner.setAttribute('role', 'status');
    const isMock = state.dataSource === 'mock' || state.anyMockFlag;
    if (els.dataBannerBadge) {
      els.dataBannerBadge.textContent = isMock ? copy.mockBadge : copy.fallbackBadge;
    }
    if (els.dataBannerText) {
      els.dataBannerText.textContent = isMock ? copy.mockText : copy.fallbackText;
    }
    return;
  }

  banner.hidden = true;
  banner.classList.remove('shell-notice-error');
  banner.classList.add('shell-notice-amber');
  banner.setAttribute('role', 'status');
}

function renderLoadingState(viewName, panel, copy) {
  clearNode(panel);
  panel.appendChild(
    el('p', {
      className: 'shell-loading-fallback',
      text: viewName === 'plaza' ? copy.loadingText : copy.loadingView,
    })
  );
  panelFallbackKind.set(viewName, 'loading');
}

function renderErrorState(viewName, panel, copy, detail, options = {}) {
  const { allowRetry = true, title = copy.errorTitle } = options;
  mountedViews.delete(viewName);
  clearNode(panel);

  const children = [
    el('h2', { className: 'shell-error-title', text: title }),
    el('p', { className: 'shell-error-msg', text: detail || copy.errorDefaultMsg }),
  ];
  if (isFileProtocol()) {
    children.push(el('p', { className: 'shell-error-hint', text: copy.errorFileHint }));
  }
  if (allowRetry) {
    children.push(
      el('button', {
        className: 'shell-btn-primary shell-error-retry',
        type: 'button',
        text: copy.errorRetry,
        onClick: () => {
          setState({ dataStatus: 'loading' }, { reason: 'data-retry' });
          hydrateData();
        },
      })
    );
  }

  panel.appendChild(el('section', { className: 'shell-error-state', role: 'alert' }, ...children));
  panelFallbackKind.set(viewName, allowRetry ? 'error' : 'view-error');
}

function syncViews(state, copy) {
  for (const name of VIEW_NAMES) {
    const panel = viewPanels.get(name);
    if (!panel) continue;
    panel.hidden = state.view !== name;
  }

  const activeName = VIEW_DEFS[state.view] ? state.view : 'plaza';
  const activeDef = VIEW_DEFS[activeName];
  const activePanel = viewPanels.get(activeName);
  if (!activePanel) return;

  if (state.dataStatus === 'loading') {
    if (!mountedViews.has(activeName)) {
      renderLoadingState(activeName, activePanel, copy);
    }
    return;
  }

  if (state.dataStatus === 'error') {
    if (panelFallbackKind.get(activeName) !== 'error' || activePanel.dataset.errorLang !== state.lang) {
      activePanel.dataset.errorLang = state.lang;
      renderErrorState(activeName, activePanel, copy, lastLoadError || copy.errorDefaultMsg, {
        allowRetry: true,
        title: copy.errorTitle,
      });
    }
    return;
  }

  // dataStatus === 'ready'
  if (!mountedViews.has(activeName)) {
    delete activePanel.dataset.errorLang;
    clearNode(activePanel);
    panelFallbackKind.delete(activeName);
    try {
      activeDef.mount(activePanel);
      mountedViews.add(activeName);
    } catch (err) {
      console.error(`[CodeModels] mount ${activeName} failed`, err);
      renderErrorState(activeName, activePanel, copy, sanitizeErrorMessage(err), {
        allowRetry: false,
        title: copy.viewErrorTitle,
      });
      return;
    }
  }

  try {
    activeDef.update(state);
  } catch (err) {
    console.error(`[CodeModels] update ${activeName} failed`, err);
  }
}

function syncShell(state) {
  syncedOnce = true;
  const copy = getCopy(state.lang);
  const models = state.dataStatus === 'ready' ? getModels() : [];
  const stats = computeModelStats(models);

  syncChrome(state, copy, stats);
  syncDataBanner(state, copy);
  syncViews(state, copy);
  syncOverlays(state);
}

function applyTopLevelSearchQueryFallback() {
  try {
    const rawHash = window.location.hash || '';
    if (rawHash.includes('q=')) return;
    const searchQ = new URLSearchParams(window.location.search).get('q');
    if (!searchQ || !searchQ.trim()) return;
    const st = getState();
    if (st.view === 'plaza' && !st.filters.q) {
      setState({ filters: { q: searchQ.trim() } }, { history: 'none', reason: 'search-query-init' });
    }
  } catch {
    // Ignore malformed search query
  }
}

function hydrateData() {
  if (loadInFlight) return loadInFlight;
  loadInFlight = (async () => {
    try {
      const result = await loadAllData();
      lastLoadError = '';
      setState(
        {
          dataStatus: 'ready',
          dataSource: result && result.dataSource ? result.dataSource : 'live',
          usedFallback: Boolean(result && result.usedFallback),
          anyMockFlag: Boolean(result && result.anyMockFlag),
        },
        { reason: 'data-ready' }
      );
    } catch (err) {
      console.error('[CodeModels] loadAllData failed', err);
      lastLoadError = sanitizeErrorMessage(err);
      setState({ dataStatus: 'error' }, { reason: 'data-error' });
    } finally {
      loadInFlight = null;
    }
  })();
  return loadInFlight;
}

async function boot() {
  if (booted) return;
  booted = true;

  cacheElements();

  if (isFileProtocol() && els.fileBanner) {
    els.fileBanner.hidden = false;
  }

  try {
    initPlaygroundRegistry();
  } catch (err) {
    console.error('[CodeModels] initPlaygroundRegistry failed', err);
  }

  mountOverlays();
  bindShellEvents();

  subscribe(syncShell);
  initHashSync();
  applyTopLevelSearchQueryFallback();

  if (!syncedOnce) {
    syncShell(getState());
  }

  await hydrateData();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    boot();
  }, { once: true });
} else {
  boot();
}
