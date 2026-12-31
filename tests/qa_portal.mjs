#!/usr/bin/env node
/**
 * CodeModels v3 Model Plaza — 5-Gate Cold-Start Portal QA Runner.
 *
 * Self-contained Node ESM script that:
 * 1. Serves ../docs under /CodeModels/ and ../contracts under /contracts/ on 127.0.0.1.
 * 2. Gate 4 Static Scan: zero local home/volume absolute paths, zero root-absolute asset paths,
 *    zero external CDNs, zero forbidden colors (#2d6b50, #090d16, #0d1117, #0f172a, green HSL 80..170),
 *    and zero legacy monolith references.
 * 3. Gate 1/2/3/5 Live Chromium E2E across 5 viewports x light/dark themes:
 *    - 1440x900 above-the-fold Model Plaza geometry (firstCardTop <= 165px, >= 6 full cards)
 *    - 38 models (15 L1, 23 L2, 5 runnable), zero NaN/undefined, single visible search box
 *    - ZH <-> EN locked subtitle toggle, Light <-> Dark neutral charcoal theme toggle
 *    - Cross-facet sidebar filters, '/' search shortcut, Esc reset, Matrix/List toggle, Collection export
 *    - 2+1 Model Card Drawer + ALL 5 live 0-Token Playgrounds (real >0 us/op, Canvas/SVG rendered, 0 errors)
 *    - Compare Tray + Compare Modal (up to 4), Zero-Backend Submit Modal validation
 *    - Legacy hash anchor parity: #catalog, #arena (+ Cross-Domain Leaderboard + PyBot probe), #roi, #firewall, #model/<id>/run
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const DOCS_DIR = path.join(REPO_ROOT, 'docs');
const CONTRACTS_DIR = path.join(REPO_ROOT, 'contracts');
const SUBPATH = '/CodeModels/';

const LOCKED_SUBTITLE_ZH = '离线借 AI 炼出纯代码模型，上线 0 权重 · 0 Token 推理';
const LOCKED_SUBTITLE_EN = 'Compile-Time AI, Runtime Pure Code — 0 Weights · 0 API Tokens';
const BANNED_HEXES = new Set(['#2d6b50', '#090d16', '#0d1117', '#0f172a']);
const DATA_FILES = ['catalog.json', 'disqualified.json', 'm1max_receipt.json', 'artifact_sources.json'];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.gif': 'image/gif',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

const VIEWPORT_MATRIX = [
  { width: 1440, height: 900, theme: 'light', shot: 'v4-plaza-1440-light.png' },
  { width: 1440, height: 900, theme: 'dark', shot: 'v4-plaza-1440-dark.png' },
  { width: 1280, height: 800, theme: 'light', shot: 'v4-plaza-1280-light.png' },
  { width: 1024, height: 900, theme: 'light', shot: 'v4-plaza-1024-light.png' },
  { width: 768, height: 900, theme: 'light', shot: 'v4-plaza-768-light.png' },
  { width: 768, height: 900, theme: 'dark' },
  { width: 390, height: 844, theme: 'light', shot: 'v4-plaza-390-light.png' },
  { width: 390, height: 844, theme: 'dark' },
  { width: 375, height: 812, theme: 'light', shot: 'v4-plaza-375-light.png' },
  { width: 320, height: 568, theme: 'light', shot: 'v4-plaza-320-light.png' },
];

const argv = process.argv.slice(2);
const hasFlag = (name) => argv.includes(name);
const getOpt = (name) => {
  const idx = argv.indexOf(name);
  return idx >= 0 && idx + 1 < argv.length && !argv[idx + 1].startsWith('--') ? argv[idx + 1] : null;
};

const serveOnly = hasFlag('--serve') || hasFlag('--keep-open');
const asJson = hasFlag('--json');
const strictLive = hasFlag('--strict-live');
const screenshotsDir = getOpt('--screenshots-dir');

function resolvePlaywright() {
  const localReq = createRequire(import.meta.url);
  const attempts = [];
  if (process.env.PLAYWRIGHT_PATH) {
    attempts.push(() => localReq(process.env.PLAYWRIGHT_PATH));
    attempts.push(() => createRequire(path.join(process.env.PLAYWRIGHT_PATH, 'package.json'))('playwright'));
    attempts.push(() => createRequire(path.join(process.env.PLAYWRIGHT_PATH, 'package.json'))('playwright-core'));
  }
  attempts.push(() => localReq('playwright'));
  attempts.push(() => localReq('playwright-core'));
  for (const base of (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean)) {
    attempts.push(() => createRequire(path.join(base, 'package.json'))('playwright'));
    attempts.push(() => createRequire(path.join(base, 'package.json'))('playwright-core'));
  }
  for (const fn of attempts) {
    try {
      const mod = fn();
      if (mod?.chromium) return mod;
      if (mod?.default?.chromium) return mod.default;
    } catch {}
  }
  throw new Error('Playwright not found. Set PLAYWRIGHT_PATH or NODE_PATH.');
}

function safeJoin(rootDir, relPath) {
  const decoded = decodeURIComponent(relPath.replace(/\0/g, ''));
  const normalized = path.normalize(decoded).replace(/^([/\\])+/, '');
  const resolved = path.resolve(rootDir, normalized);
  return resolved === rootDir || resolved.startsWith(rootDir + path.sep) ? resolved : null;
}

function startStaticServer() {
  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = reqUrl.pathname;
    if (pathname === '/CodeModels') {
      res.writeHead(302, { Location: SUBPATH + reqUrl.search });
      res.end();
      return;
    }
    let mountRoot = null, relPath = null;
    if (pathname.startsWith(SUBPATH)) {
      mountRoot = DOCS_DIR;
      relPath = pathname.slice(SUBPATH.length) || 'index.html';
    } else if (pathname.startsWith('/contracts/')) {
      mountRoot = CONTRACTS_DIR;
      relPath = pathname.slice('/contracts/'.length);
    } else {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    if (relPath.endsWith('/')) relPath += 'index.html';
    const filePath = safeJoin(mountRoot, relPath);
    if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, port, baseUrl: `http://127.0.0.1:${port}${SUBPATH}`, origin: `http://127.0.0.1:${port}` });
    });
  });
}

function rgbToHsl(r, g, b) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2, d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;
  return { h: h * 360, s, l };
}

function checkColorForbidden(token) {
  const t = token.trim().toLowerCase();
  if (!t || t === 'transparent' || t === 'none') return null;
  if (t.startsWith('#')) {
    let clean = t.slice(1);
    if (clean.length === 3 || clean.length === 4) clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    if (clean.length !== 6 && clean.length !== 8) return null;
    if (clean.length === 8 && parseInt(clean.slice(6, 8), 16) === 0) return null;
    const hex = '#' + clean.slice(0, 6);
    if (BANNED_HEXES.has(hex)) return `banned ${hex}`;
    const rgb = [parseInt(clean.slice(0, 2), 16), parseInt(clean.slice(2, 4), 16), parseInt(clean.slice(4, 6), 16)];
    const hsl = rgbToHsl(rgb[0], rgb[1], rgb[2]);
    if (hsl.s > 0.12 && hsl.l > 0.08 && hsl.l < 0.92 && hsl.h >= 80 && hsl.h <= 170) return `green hue ${hsl.h.toFixed(1)}deg (${hex})`;
    return null;
  }
  const m = t.match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    if (m[4] !== undefined) {
      const a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      if (a <= 0.01) return null;
    }
    const rgb = [Math.round(+m[1]), Math.round(+m[2]), Math.round(+m[3])];
    const hex = '#' + rgb.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
    if (BANNED_HEXES.has(hex)) return `banned ${hex}`;
    const hsl = rgbToHsl(rgb[0], rgb[1], rgb[2]);
    if (hsl.s > 0.12 && hsl.l > 0.08 && hsl.l < 0.92 && hsl.h >= 80 && hsl.h <= 170) return `green hue ${hsl.h.toFixed(1)}deg (${hex})`;
  }
  return null;
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

function runStaticChecks(record) {
  const files = walkFiles(DOCS_DIR);
  const textExts = new Set(['.html', '.css', '.js', '.mjs', '.svg', '.json', '.md']);
  const privateHits = [], subpathHits = [], cdnHits = [], colorHits = [], pillHits = [];

  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    if (!textExts.has(ext)) continue;
    const rel = path.relative(REPO_ROOT, file);
    const content = fs.readFileSync(file, 'utf8');
    if (/(?:\/Users\/|\/Volumes\/)/.test(content)) privateHits.push(rel);

    if (ext === '.html' || ext === '.css' || ext === '.js' || ext === '.svg') {
      const stripped = ext === '.css'
        ? content.replace(/\/\*[\s\S]*?\*\//g, '')
        : ext === '.html' || ext === '.svg'
          ? content.replace(/<!--[\s\S]*?-->/g, '')
          : content;

      const rootAbsRe = /(?:href|src|fetch|from|url)\s*(?:=|\()?\s*["'`]?(\/(?:data|css|js|assets|favicon\.svg)(?:[/"'`?)\s]|$))/gi;
      for (const m of stripped.matchAll(rootAbsRe)) subpathHits.push(`${rel}: ${m[1].trim()}`);

      if (ext === '.html') {
        for (const m of stripped.matchAll(/<(?:script|img|iframe)\b[^>]*\bsrc\s*=\s*["'](https?:\/\/[^"']+)["']|<link\b[^>]*\bhref\s*=\s*["'](https?:\/\/[^"']+)["']/gi)) {
          cdnHits.push(`${rel}: ${m[1] || m[2]}`);
        }
      }
      if (ext === '.css') {
        for (const m of stripped.matchAll(/@import\s+(?:url\()?["']?(https?:\/\/[^"')]+)|url\(\s*["']?(https?:\/\/[^"')]+)/gi)) {
          cdnHits.push(`${rel}: ${m[1] || m[2]}`);
        }
        if (/border-radius\s*:\s*999\d*px/i.test(stripped)) {
          pillHits.push(rel);
        }
      }
      if (ext === '.css' || ext === '.svg' || ext === '.html') {
        for (const m of stripped.matchAll(/#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b|rgba?\([^)]+\)/gi)) {
          const prev = m.index > 0 ? stripped[m.index - 1] : '';
          if (m[0].startsWith('#') && (prev === '"' || prev === "'" || prev === '/')) {
            const before = stripped.slice(Math.max(0, m.index - 20), m.index);
            if (/(?:href|xlink:href|url\()\s*=?["']?$/i.test(before)) continue;
          }
          const issue = checkColorForbidden(m[0]);
          if (issue) colorHits.push(`${rel}: ${issue}`);
        }
      } else if (ext === '.js') {
        for (const m of stripped.matchAll(/#(?:2d6b50|090d16|0d1117|0f172a)\b/gi)) {
          colorHits.push(`${rel}: banned ${m[0].toLowerCase()}`);
        }
      }
    }
  }

  record('static', 'privacy_paths', privateHits.length === 0, privateHits.length ? privateHits : `${files.length} files clean`);
  record('static', 'subpath_safety', subpathHits.length === 0, subpathHits.length ? subpathHits : '0 root-absolute paths');
  record('static', 'no_external_cdn', cdnHits.length === 0, cdnHits.length ? cdnHits : '0 external CDN refs');
  record('static', 'forbidden_colors_source', colorHits.length === 0, colorHits.length ? colorHits.slice(0, 12) : '0 banned colors');
  record('static', 'no_999px_pill_overload', pillHits.length === 0, pillHits.length ? pillHits : '0 999px pill rules in CSS');
  record('static', 'legacy_monolith_retired', !fs.existsSync(path.join(DOCS_DIR, 'app.js')) && !fs.existsSync(path.join(DOCS_DIR, 'styles.css')), 'docs/app.js & docs/styles.css retired');
}

function inspectLiveDataState() {
  const dataDir = path.join(DOCS_DIR, 'data');
  const present = DATA_FILES.every((f) => fs.existsSync(path.join(dataDir, f)));
  let allReal = false;
  if (present) {
    try {
      allReal = ['catalog.json', 'disqualified.json', 'm1max_receipt.json'].every((f) => JSON.parse(fs.readFileSync(path.join(dataDir, f), 'utf8')).is_mock === false);
    } catch { allReal = false; }
  }
  return { hasLiveData: present, allReal };
}

async function runBrowserChecks(pw, serverInfo, liveState, record, shotsOut) {
  const executablePath = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const browser = await pw.chromium.launch({
    headless: true,
    ...(fs.existsSync(executablePath) ? { executablePath } : {}),
  });
  if (screenshotsDir) fs.mkdirSync(screenshotsDir, { recursive: true });

  try {
    // 1. Viewport x Theme Matrix (5 viewports x light/dark)
    for (const vp of VIEWPORT_MATRIX) {
      const scope = `${vp.width}x${vp.height}:${vp.theme}`;
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        colorScheme: vp.theme,
        hasTouch: vp.width < 768,
        isMobile: vp.width < 768,
      });
      await ctx.addInitScript((theme) => {
        localStorage.setItem('zth-theme', theme);
        localStorage.setItem('zth-lang', 'zh');
      }, vp.theme);
      const page = await ctx.newPage();
      const pageErrors = [], consoleErrors = [], bad404 = [], extReqs = [];
      page.on('pageerror', (e) => pageErrors.push(String(e)));
      page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 180)); });
      page.on('response', (r) => { if (r.status() >= 400) bad404.push(`${r.status()} ${r.url()}`); });
      await page.route('**/*', (route) => {
        const u = route.request().url();
        if (/^(?:data:|blob:|about:)/.test(u) || u.startsWith(serverInfo.origin)) return route.continue();
        extReqs.push(u);
        return route.abort();
      });

      await page.goto(serverInfo.baseUrl, { waitUntil: 'networkidle' });
      await page.waitForSelector('#catalog-list > *', { timeout: 6000 });
      await page.waitForTimeout(200);

      const probe = await page.evaluate(({ bannedList }) => {
        const banned = new Set(bannedList);
        const vis = (el) => {
          const s = getComputedStyle(el); const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility === 'visible' && Number(s.opacity) > 0;
        };
        const parseRgb = (str) => {
          const m = (str || '').match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/);
          if (!m || (m[4] !== undefined && Number(m[4]) <= 0.01)) return null;
          return [Math.round(+m[1]), Math.round(+m[2]), Math.round(+m[3])];
        };
        const toHex = ([r, g, b]) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
        const toHsl = ([r, g, b]) => {
          const rn = r / 255, gn = g / 255, bn = b / 255;
          const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
          const l = (max + min) / 2, d = max - min;
          if (d === 0) return { h: 0, s: 0, l };
          const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
          let h = max === rn ? ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6 : max === gn ? ((bn - rn) / d + 2) / 6 : ((rn - gn) / d + 4) / 6;
          return { h: h * 360, s, l };
        };
        const colorHits = [];
        for (const el of document.querySelectorAll('*')) {
          if (!vis(el)) continue;
          const cs = getComputedStyle(el);
          for (const prop of ['color', 'backgroundColor', 'borderTopColor', 'borderBottomColor']) {
            const rgb = parseRgb(cs[prop]);
            if (!rgb) continue;
            const hex = toHex(rgb);
            if (banned.has(hex)) colorHits.push(`${el.localName}.${prop}: ${hex}`);
            const hsl = toHsl(rgb);
            if (hsl.s > 0.12 && hsl.l > 0.08 && hsl.l < 0.92 && hsl.h >= 80 && hsl.h <= 170) colorHits.push(`${el.localName}.${prop}: green ${hex}`);
          }
        }
        const cards = [...document.querySelectorAll('#catalog-list > *')];
        const rects = cards.map((c) => { const r = c.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; });
        const thumbImgs = [...document.querySelectorAll('#catalog-list img')];
        const brokenThumbs = thumbImgs.filter((im) => !im.complete || im.naturalWidth === 0).length;
        const searchBoxes = [...document.querySelectorAll('input[type="search"], [role="searchbox"]')].filter(vis).length;
        const bodyBg = getComputedStyle(document.body).backgroundColor;
        const bodyRgb = parseRgb(bodyBg);
        const txt = document.body.innerText;
        return {
          bodyBg, bodyRgb,
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          cardCount: cards.length,
          thumbImgs: thumbImgs.length,
          brokenThumbs,
          firstCardTop: rects[0]?.top ?? -1,
          fullyVisible: rects.filter((r) => r.top >= 0 && r.bottom <= window.innerHeight).length,
          searchBoxes,
          subtitle: (document.getElementById('hero-subtitle')?.textContent || '').trim(),
          bannerVisible: vis(document.getElementById('data-source-banner')),
          colorHits: [...new Set(colorHits)].slice(0, 8),
          hasNaN: /\bNaN\b|\bundefined\b/.test(txt),
        };
      }, { bannedList: [...BANNED_HEXES] });

      record(scope, 'zero_errors', pageErrors.length === 0 && consoleErrors.length === 0 && bad404.length === 0 && extReqs.length === 0, { pageErrors, consoleErrors, bad404, extReqs });
      record(scope, 'overflow', probe.scrollWidth <= probe.innerWidth + 1, `${probe.scrollWidth}px <= ${probe.innerWidth}px`);
      record(scope, 'single_search_box', probe.searchBoxes === 1, `${probe.searchBoxes}`);
      record(scope, 'cards_43_clean', probe.cardCount === 43 && !probe.hasNaN, `cards=${probe.cardCount}, hasNaN=${probe.hasNaN}`);
      record(scope, 'thumbs_loaded', probe.brokenThumbs === 0 && probe.thumbImgs >= 10, `thumbs=${probe.thumbImgs}, broken=${probe.brokenThumbs}`);
      record(scope, 'locked_subtitle_zh', probe.subtitle === LOCKED_SUBTITLE_ZH, probe.subtitle);
      record(scope, 'forbidden_colors_computed', probe.colorHits.length === 0, probe.colorHits.length ? probe.colorHits : '0 banned computed colors');
      if (liveState.allReal) record(scope, 'live_banner_hidden', !probe.bannerVisible, `bannerVisible=${probe.bannerVisible}`);
      if (vp.theme === 'light') {
        record(scope, 'canvas_bg_light', probe.bodyBg === 'rgb(255, 255, 255)', probe.bodyBg);
      } else {
        const [r, g, b] = probe.bodyRgb || [255, 255, 255];
        record(scope, 'canvas_bg_dark_neutral', r <= 40 && g <= 40 && b <= 40 && Math.max(r, g, b) - Math.min(r, g, b) <= 10, probe.bodyBg);
      }
      if (vp.width === 1440 && vp.theme === 'light') {
        record(scope, 'above_fold_plaza_geometry', probe.firstCardTop > 0 && probe.firstCardTop <= 165 && probe.fullyVisible >= 6, `firstCardTop=${probe.firstCardTop}px, fullyVisible=${probe.fullyVisible}`);
      }
      if (screenshotsDir && vp.shot) {
        const out = path.join(screenshotsDir, vp.shot);
        await page.screenshot({ path: out, fullPage: false });
        shotsOut.push(out);
      }
      await ctx.close();
    }

    // 2. Full Interactive E2E on 1440x900
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
    await ctx.addInitScript(() => {
      localStorage.setItem('zth-theme', 'light');
      localStorage.setItem('zth-lang', 'zh');
      window.__zthCopied = [];
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async (txt) => { window.__zthCopied.push(String(txt)); } },
        configurable: true,
      });
    });
    const page = await ctx.newPage();
    const e2eErrors = [];
    page.on('pageerror', (e) => e2eErrors.push(String(e)));
    await page.goto(serverInfo.baseUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('#catalog-list > *', { timeout: 6000 });

    // 2a. ZH <-> EN toggle
    await page.click('#lang-en');
    await page.waitForTimeout(80);
    const enSub = (await page.locator('#hero-subtitle').textContent())?.trim();
    await page.click('#lang-zh');
    await page.waitForTimeout(80);
    const zhSub = (await page.locator('#hero-subtitle').textContent())?.trim();
    record('e2e', 'i18n_toggle', enSub === LOCKED_SUBTITLE_EN && zhSub === LOCKED_SUBTITLE_ZH, { enSub, zhSub });

    // 2b. Theme toggle
    await page.click('#theme-toggle');
    await page.waitForTimeout(80);
    const darkTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    await page.click('#theme-toggle');
    await page.waitForTimeout(80);
    const lightTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    record('e2e', 'theme_toggle', darkTheme === 'dark' && lightTheme === 'light', { darkTheme, lightTheme });

    // 2c. '/' Search shortcut + empty state + reset + Runnable preset (5) + 2026 preset (9)
    await page.locator('#app-topbar').click();
    await page.keyboard.press('/');
    await page.waitForTimeout(60);
    const focusedSearch = await page.evaluate(() => document.activeElement?.id === 'catalog-search');
    await page.fill('#catalog-search', 'pybot');
    await page.waitForTimeout(80);
    const pybotCount = await page.locator('#catalog-list > *').count();
    await page.fill('#catalog-search', 'zzz_nonexistent_999');
    await page.waitForTimeout(80);
    const emptyCount = await page.locator('#catalog-list > *').count();
    await page.click('#filters-reset');
    await page.waitForTimeout(80);
    const resetCount = await page.locator('#catalog-list > *').count();
    await page.goto(`${serverInfo.baseUrl}#catalog?runnable=1`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(150);
    const runnableCount = await page.locator('#catalog-list > *').count();
    await page.goto(`${serverInfo.baseUrl}#catalog?gen=gen3_2026`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(150);
    const gen3Count = await page.locator('#catalog-list > *').count();
    await page.goto(`${serverInfo.baseUrl}#catalog?pillar=code-asset`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(150);
    const assetCount = await page.locator('#catalog-list > *').count();
    await page.goto(`${serverInfo.baseUrl}#catalog?pillar=memory-code`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(150);
    const memoryCount = await page.locator('#catalog-list > *').count();
    record('e2e', 'search_and_presets', focusedSearch && pybotCount >= 1 && emptyCount === 0 && resetCount === 43 && runnableCount === 7 && gen3Count === 14 && assetCount >= 4 && memoryCount >= 5, { focusedSearch, pybotCount, emptyCount, resetCount, runnableCount, gen3Count, assetCount, memoryCount });

    // 2d. All 7 Playgrounds via Model Card Drawer (#model/<id>/run) + non-runnable 2-tab check
    const pgResults = {};
    for (const mid of ['funsearch', 'pi-prl', 'pysr', 'alphadev', 'dlib-face-trees', 'nobody-webgpu', 'worldcoder']) {
      await page.goto(`${serverInfo.baseUrl}#model/${mid}/run`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(250);
      pgResults[mid] = await page.evaluate(() => {
        const dr = document.getElementById('model-card-drawer');
        const txt = dr ? dr.innerText : '';
        const tabs = dr ? dr.querySelectorAll('[role="tab"]').length : 0;
        return { open: !!dr && !dr.hidden, tabs, hasUs: /µs\/op|µs/.test(txt), canvases: dr ? dr.querySelectorAll('canvas, svg').length : 0 };
      });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(80);
    }
    // Verify non-runnable entry renders ONLY 2 tabs (zero disabled fake 3rd tab)
    await page.goto(`${serverInfo.baseUrl}#model/pybot`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(180);
    const pybotTabs = await page.evaluate(() => document.querySelectorAll('#model-card-drawer [role="tab"]').length);
    await page.keyboard.press('Escape');
    const allPgOk = Object.values(pgResults).every((r) => r.open && r.tabs === 3 && r.hasUs && r.canvases >= 1) && pybotTabs === 2;
    record('e2e', 'playgrounds_and_2plus1_drawer', allPgOk, { pgResults, pybotTabs });

    // 2e. Compare Tray + Compare Modal + Submit Modal
    await page.goto(`${serverInfo.baseUrl}#catalog`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(150);
    const cmpBtns = page.locator('#catalog-list .plaza-btn-compare');
    await cmpBtns.nth(0).click();
    await cmpBtns.nth(1).click();
    await page.waitForTimeout(100);
    const trayVisible = await page.locator('#compare-tray-root #compare-tray').isVisible();
    await page.locator('#compare-tray-root button').filter({ hasText: /展开对比|Compare/i }).first().click();
    await page.waitForTimeout(120);
    const cmpModalOpen = await page.locator('#compare-modal').isVisible();
    await page.keyboard.press('Escape');
    await page.click('#btn-open-submit');
    await page.waitForTimeout(120);
    const submitOpen = await page.locator('#submit-chk-no-weights').isVisible();
    await page.keyboard.press('Escape');
    record('e2e', 'compare_and_submit_overlays', trayVisible && cmpModalOpen && submitOpen, { trayVisible, cmpModalOpen, submitOpen });

    // 2f. Secondary views: #arena (+ PyBot tab + Leaderboard), #roi (+ live recalculation), #firewall (10 categories)
    await page.goto(`${serverInfo.baseUrl}#arena`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(180);
    const arenaInfo = await page.evaluate(() => {
      const el = document.getElementById('view-arena');
      const tabs = el ? el.querySelectorAll('[role="tab"]').length : 0;
      const rows = el ? el.querySelectorAll('table tbody tr').length : 0;
      return { visible: !!el && !el.hidden, tabs, rows, hasCamVid: /CamVid/i.test(el?.innerText || '') };
    });
    await page.goto(`${serverInfo.baseUrl}#roi`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(180);
    const roiBefore = await page.locator('#roi-breakeven-calls').textContent();
    await page.fill('#roi-compile', '12.50');
    await page.$eval('#roi-compile', (el) => el.dispatchEvent(new Event('input', { bubbles: true })));
    await page.waitForTimeout(80);
    const roiAfter = await page.locator('#roi-breakeven-calls').textContent();
    await page.goto(`${serverInfo.baseUrl}#firewall`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(180);
    const fwTextLen = await page.evaluate(() => document.getElementById('view-firewall')?.innerText?.trim().length || 0);
    record('e2e', 'secondary_views_arena_roi_firewall', arenaInfo.visible && arenaInfo.tabs >= 4 && arenaInfo.hasCamVid && roiBefore !== roiAfter && fwTextLen > 400, { arenaInfo, roiBefore, roiAfter, fwTextLen });
    record('e2e', 'e2e_zero_page_errors', e2eErrors.length === 0, e2eErrors);

    await ctx.close();
  } finally {
    await browser.close();
  }
}

async function main() {
  const serverInfo = await startStaticServer();
  if (serveOnly) {
    console.log(serverInfo.baseUrl);
    return;
  }
  const checks = [], screenshots = [];
  const record = (scope, id, passed, evidence) => checks.push({ scope, id, status: passed ? 'PASS' : 'FAIL', evidence });

  try {
    const liveState = inspectLiveDataState();
    if (strictLive) record('live', 'exported_data_present', liveState.hasLiveData && liveState.allReal, liveState);
    runStaticChecks(record);
    const pw = resolvePlaywright();
    await runBrowserChecks(pw, serverInfo, liveState, record, screenshots);
  } finally {
    await new Promise((r) => serverInfo.server.close(r));
  }

  const failures = checks.filter((c) => c.status === 'FAIL');
  const summary = { status: failures.length === 0 ? 'PASS' : 'FAIL', total: checks.length, passed: checks.length - failures.length, failed: failures.length, failures, screenshots };
  if (asJson) console.log(JSON.stringify(summary, null, 2));
  else {
    for (const f of failures) console.log(`FAIL [${f.scope}] ${f.id}:`, f.evidence);
    console.log(`${summary.status}: ${summary.passed}/${summary.total} checks passed (${summary.failed} failed)`);
  }
  process.exit(failures.length === 0 ? 0 : 1);
}

main().catch((err) => { console.error(err); process.exit(2); });
