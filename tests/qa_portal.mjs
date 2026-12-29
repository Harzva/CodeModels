#!/usr/bin/env node
/**
 * CodeModels portal QA runner.
 *
 * Self-contained Node ESM script that:
 * 1. Serves ../docs under /CodeModels/ and ../contracts under /contracts/
 *    on an ephemeral 127.0.0.1 port (strict 404 for missing files).
 * 2. Runs static privacy, subpath, CDN, and forbidden-color gates on ../docs.
 * 3. Launches headless Chromium via Playwright (resolved portably from env/NODE_PATH)
 *    and verifies 5 viewports x light/dark themes, interactive E2E flows, accessibility
 *    basics, canvas/status colors, single search box rule, and zero external requests.
 *
 * Flags:
 *   --screenshots-dir <dir>  Write viewport PNG screenshots to <dir>.
 *   --serve                  Start the subpath HTTP server, print its URL, and stay open.
 *   --json                   Print machine-readable JSON summary to stdout.
 *   --strict-live            Fail if docs/data/*.json live exports are missing or mock.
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
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

const DATA_FILES = ['catalog.json', 'disqualified.json', 'm1max_receipt.json'];

const VIEWPORT_MATRIX = [
  { width: 1440, height: 900, theme: 'light', shot: 'portal-1440-light.png', fullShot: 'portal-1440-light-full.png' },
  { width: 1440, height: 900, theme: 'dark', shot: 'portal-1440-dark.png' },
  { width: 1024, height: 900, theme: 'light', shot: 'portal-1024-light.png' },
  { width: 768, height: 900, theme: 'light', shot: 'portal-768-light.png' },
  { width: 768, height: 900, theme: 'dark' },
  { width: 390, height: 844, theme: 'light', shot: 'portal-390-light.png', arenaShot: 'portal-390-arena.png' },
  { width: 390, height: 844, theme: 'dark', shot: 'portal-390-dark.png' },
  { width: 320, height: 568, theme: 'light', shot: 'portal-320-light.png', arenaShot: 'portal-320-arena.png' },
];

const argv = process.argv.slice(2);
const hasFlag = (name) => argv.includes(name);
const getOpt = (name) => {
  const idx = argv.indexOf(name);
  if (idx >= 0 && idx + 1 < argv.length && !argv[idx + 1].startsWith('--')) {
    return argv[idx + 1];
  }
  return null;
};

const serveOnly = hasFlag('--serve') || hasFlag('--keep-open');
const asJson = hasFlag('--json');
const strictLive = hasFlag('--strict-live');
const screenshotsDir = getOpt('--screenshots-dir');

function resolvePlaywright() {
  const localReq = createRequire(import.meta.url);
  const attempts = [];
  const envPw = process.env.PLAYWRIGHT_PATH;
  if (envPw) {
    attempts.push(() => localReq(envPw));
    attempts.push(() => createRequire(path.join(envPw, 'package.json'))('playwright'));
    attempts.push(() => createRequire(path.join(envPw, 'package.json'))('playwright-core'));
  }
  attempts.push(() => localReq('playwright'));
  attempts.push(() => localReq('playwright-core'));
  for (const base of (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean)) {
    attempts.push(() => createRequire(path.join(base, 'package.json'))('playwright'));
    attempts.push(() => createRequire(path.join(base, 'package.json'))('playwright-core'));
  }
  for (const tryLoad of attempts) {
    try {
      const mod = tryLoad();
      if (mod && mod.chromium) return mod;
      if (mod && mod.default && mod.default.chromium) return mod.default;
    } catch {
      // Try next resolution candidate.
    }
  }
  throw new Error(
    'Playwright not found. Install playwright/playwright-core or set PLAYWRIGHT_PATH / NODE_PATH.'
  );
}

function safeJoin(rootDir, relPath) {
  const decoded = decodeURIComponent(relPath.replace(/\0/g, ''));
  const normalized = path.normalize(decoded).replace(/^([/\\])+/, '');
  const resolved = path.resolve(rootDir, normalized);
  if (resolved !== rootDir && !resolved.startsWith(rootDir + path.sep)) {
    return null;
  }
  return resolved;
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

    let mountRoot = null;
    let relPath = null;
    if (pathname.startsWith(SUBPATH)) {
      mountRoot = DOCS_DIR;
      relPath = pathname.slice(SUBPATH.length);
      if (!relPath || relPath.endsWith('/')) relPath += 'index.html';
    } else if (pathname.startsWith('/contracts/')) {
      mountRoot = CONTRACTS_DIR;
      relPath = pathname.slice('/contracts/'.length);
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    const filePath = safeJoin(mountRoot, relPath);
    if (!filePath || !fs.existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    let stat;
    try {
      stat = fs.statSync(filePath);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    if (stat.isDirectory()) {
      const idx = path.join(filePath, 'index.html');
      if (!fs.existsSync(idx)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const data = fs.readFileSync(idx);
      res.writeHead(200, { 'Content-Type': MIME_TYPES['.html'], 'Cache-Control': 'no-store' });
      res.end(data);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        server,
        port: addr.port,
        baseUrl: `http://127.0.0.1:${addr.port}${SUBPATH}`,
        origin: `http://127.0.0.1:${addr.port}`,
      });
    });
  });
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;
  return { h: h * 360, s, l };
}

function hexToRgb(hex) {
  let clean = hex.slice(1).toLowerCase();
  if (clean.length === 3 || clean.length === 4) {
    clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
  }
  if (clean.length !== 6 && clean.length !== 8) return null;
  if (clean.length === 8 && parseInt(clean.slice(6, 8), 16) === 0) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function parseColorLiteral(token) {
  const t = token.trim().toLowerCase();
  if (!t || t === 'transparent' || t === 'none' || t === 'currentcolor' || t === 'inherit') return null;
  if (t.startsWith('#')) {
    const rgb = hexToRgb(t);
    if (!rgb) return null;
    const hex = '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
    return { hex, rgb, raw: token };
  }
  const rgbMatch = t.match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (rgbMatch) {
    const alphaRaw = rgbMatch[4];
    if (alphaRaw !== undefined) {
      const alpha = alphaRaw.endsWith('%') ? parseFloat(alphaRaw) / 100 : parseFloat(alphaRaw);
      if (alpha <= 0.01) return null;
    }
    const r = Math.round(Number(rgbMatch[1]));
    const g = Math.round(Number(rgbMatch[2]));
    const b = Math.round(Number(rgbMatch[3]));
    const hex = '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
    return { hex, rgb: [r, g, b], raw: token };
  }
  const hslMatch = t.match(/^hsla?\(\s*([\d.]+)(?:deg)?\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (hslMatch) {
    const alphaRaw = hslMatch[4];
    if (alphaRaw !== undefined) {
      const alpha = alphaRaw.endsWith('%') ? parseFloat(alphaRaw) / 100 : parseFloat(alphaRaw);
      if (alpha <= 0.01) return null;
    }
    return {
      hex: null,
      hsl: {
        h: ((Number(hslMatch[1]) % 360) + 360) % 360,
        s: Number(hslMatch[2]) / 100,
        l: Number(hslMatch[3]) / 100,
      },
      raw: token,
    };
  }
  return null;
}

function checkColorForbidden(token) {
  const parsed = parseColorLiteral(token);
  if (!parsed) return null;
  if (parsed.hex && BANNED_HEXES.has(parsed.hex)) {
    return `banned exact color ${parsed.hex} (${parsed.raw})`;
  }
  const hsl = parsed.hsl || rgbToHsl(parsed.rgb[0], parsed.rgb[1], parsed.rgb[2]);
  if (hsl.s > 0.12 && hsl.l > 0.08 && hsl.l < 0.92 && hsl.h >= 80 && hsl.h <= 170) {
    return `banned green hue ${hsl.h.toFixed(1)}deg sat=${hsl.s.toFixed(2)} light=${hsl.l.toFixed(2)} (${parsed.raw})`;
  }
  return null;
}

function stripComments(text, ext) {
  if (ext === '.css') return text.replace(/\/\*[\s\S]*?\*\//g, '');
  if (ext === '.html' || ext === '.svg') return text.replace(/<!--[\s\S]*?-->/g, '');
  return text;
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
  const allDocsFiles = walkFiles(DOCS_DIR);
  const textExts = new Set(['.html', '.css', '.js', '.mjs', '.svg', '.json', '.md', '.txt']);
  const privatePathHits = [];
  const subpathHits = [];
  const cdnHits = [];
  const colorHits = [];

  for (const file of allDocsFiles) {
    const ext = path.extname(file).toLowerCase();
    if (!textExts.has(ext)) continue;
    const rel = path.relative(REPO_ROOT, file);
    const content = fs.readFileSync(file, 'utf8');

    // Privacy gate: zero local macOS/mounted volume absolute paths in docs/.
    const privateRe = /(?:\/Users\/|\/Volumes\/)/g;
    if (privateRe.test(content)) {
      privatePathHits.push(rel);
    }

    // Subpath safety and CDN gate on runtime portal files.
    if (ext === '.html' || ext === '.css' || ext === '.js' || ext === '.svg') {
      const stripped = stripComments(content, ext);

      if (ext === '.html' || ext === '.css' || ext === '.js') {
        const rootAbsRe = /(?:href|src|fetch|url)\s*(?:=|\()\s*["'`]?(\/(?:data|styles\.css|app\.js|favicon\.svg|assets)(?:[/"'`?)\s]|$))/gi;
        for (const m of stripped.matchAll(rootAbsRe)) {
          subpathHits.push(`${rel}: ${m[1].trim()}`);
        }
      }

      if (ext === '.html') {
        const extAssetRe = /<(?:script|img|iframe)\b[^>]*\bsrc\s*=\s*["'](https?:\/\/[^"']+)["']|<link\b[^>]*\bhref\s*=\s*["'](https?:\/\/[^"']+)["']/gi;
        for (const m of stripped.matchAll(extAssetRe)) {
          const url = m[1] || m[2];
          // Canonical/alternate links are not fetched assets; block stylesheets, preloads, scripts, icons, imgs.
          if (/rel\s*=\s*["'](?:canonical|alternate|license|author)["']/i.test(m[0])) continue;
          cdnHits.push(`${rel}: ${url}`);
        }
      }
      if (ext === '.css') {
        for (const m of stripped.matchAll(/@import\s+(?:url\()?["']?(https?:\/\/[^"')]+)|url\(\s*["']?(https?:\/\/[^"')]+)/gi)) {
          cdnHits.push(`${rel}: ${m[1] || m[2]}`);
        }
      }

      // Forbidden color sweep in stylesheet/markup/SVG/JS literals.
      if (ext === '.css' || ext === '.svg' || ext === '.html') {
        const colorRe = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b|rgba?\([^)]+\)|hsla?\([^)]+\)/gi;
        for (const m of stripped.matchAll(colorRe)) {
          // Skip HTML fragment links like href="#overview" or id references unless hex length matches.
          const token = m[0];
          const prevChar = m.index > 0 ? stripped[m.index - 1] : '';
          if (token.startsWith('#') && (prevChar === '"' || prevChar === "'" || prevChar === '/')) {
            // Allow CSS attribute or href/url('#id') only if it's clearly a fragment or CSS hex.
            const before = stripped.slice(Math.max(0, m.index - 20), m.index);
            if (/(?:href|xlink:href|url\()\s*=?["']?$/i.test(before)) continue;
          }
          const issue = checkColorForbidden(token);
          if (issue) colorHits.push(`${rel}: ${issue}`);
        }
      } else if (ext === '.js') {
        for (const m of stripped.matchAll(/#(?:2d6b50|090d16|0d1117|0f172a)\b/gi)) {
          colorHits.push(`${rel}: banned exact color ${m[0].toLowerCase()}`);
        }
      }
    }
  }

  record('static', 'privacy_paths', privatePathHits.length === 0, privatePathHits.length ? privatePathHits : `${allDocsFiles.length} files scanned, 0 private paths`);
  record('static', 'subpath_safety', subpathHits.length === 0, subpathHits.length ? subpathHits : '0 root-absolute asset/data paths');
  record('static', 'no_external_cdn', cdnHits.length === 0, cdnHits.length ? cdnHits : '0 external CDN asset refs');
  record('static', 'forbidden_colors_source', colorHits.length === 0, colorHits.length ? colorHits.slice(0, 12) : '0 banned colors in docs source');
}

function inspectLiveDataState() {
  const dataDir = path.join(DOCS_DIR, 'data');
  const existingFiles = new Set(DATA_FILES.filter((f) => fs.existsSync(path.join(dataDir, f))));
  const present = existingFiles.size === DATA_FILES.length;
  let allReal = false;
  if (present) {
    try {
      const flags = DATA_FILES.map((f) => {
        const parsed = JSON.parse(fs.readFileSync(path.join(dataDir, f), 'utf8'));
        return parsed.is_mock === false;
      });
      allReal = flags.every(Boolean);
    } catch {
      allReal = false;
    }
  }
  return { hasLiveData: present, allReal, existingFiles };
}

function isExpectedMockFallbackUrl(url, liveState) {
  const m = String(url || '').match(/\/CodeModels\/data\/(catalog|disqualified|m1max_receipt)\.json(?:\?|$)/);
  if (!m) return false;
  return !liveState.existingFiles.has(`${m[1]}.json`);
}

function isExpectedMockFallbackConsole(msg, liveState) {
  const text = msg.text();
  if (!/404/.test(text)) return false;
  const locUrl = msg.location ? msg.location().url : '';
  if (locUrl && isExpectedMockFallbackUrl(locUrl, liveState)) return true;
  const m = text.match(/\/data\/(catalog|disqualified|m1max_receipt)\.json/);
  return !!(m && !liveState.existingFiles.has(`${m[1]}.json`));
}

async function runBrowserChecks(pw, serverInfo, liveState, record, shotsOut) {
  const executablePath = process.env.CHROME_BIN || undefined;
  const browser = await pw.chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });

  const savedShots = [];
  if (screenshotsDir) fs.mkdirSync(screenshotsDir, { recursive: true });

  try {
    // 1. Viewport x Theme matrix
    for (const vp of VIEWPORT_MATRIX) {
      const scope = `${vp.width}x${vp.height}:${vp.theme}`;
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        colorScheme: vp.theme,
        hasTouch: vp.width < 768,
        isMobile: vp.width < 768,
      });
      await context.addInitScript((theme) => {
        try {
          localStorage.setItem('zth-theme', theme);
          localStorage.setItem('zth-lang', 'zh');
        } catch {
          // Ignore storage restrictions.
        }
      }, vp.theme);

      const page = await context.newPage();
      const pageErrors = [];
      const badConsoleErrors = [];
      const data404s = [];
      const externalRequests = [];

      page.on('pageerror', (e) => pageErrors.push(String(e.message || e)));
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          if (isExpectedMockFallbackConsole(msg, liveState)) return;
          badConsoleErrors.push(`${msg.text().slice(0, 180)}${msg.location()?.url ? ` (${msg.location().url})` : ''}`);
        }
      });
      page.on('response', (res) => {
        const url = res.url();
        if (res.status() === 404 && /\/data\/[^/?]+\.json/.test(url)) {
          data404s.push(url);
        }
      });
      await page.route('**/*', (route) => {
        const reqUrl = route.request().url();
        if (/^(?:data:|blob:|about:)/.test(reqUrl) || reqUrl.startsWith(serverInfo.origin)) {
          return route.continue();
        }
        externalRequests.push(reqUrl);
        return route.abort();
      });

      await page.goto(serverInfo.baseUrl, { waitUntil: 'networkidle' });
      await page.waitForTimeout(350);

      // Wait briefly for dynamic rendering of catalog/arena.
      await page.waitForFunction(() => {
        const list = document.querySelector('#catalog-list');
        const err = document.querySelector('#catalog-error');
        const empty = document.querySelector('#catalog-empty');
        const hasItems = list && list.children.length > 0;
        const hasErr = err && !err.hidden && getComputedStyle(err).display !== 'none';
        const hasEmpty = empty && !empty.hidden && getComputedStyle(empty).display !== 'none';
        return hasItems || hasErr || hasEmpty;
      }, { timeout: 6000 });

      const probe = await page.evaluate(({ bannedList }) => {
        const banned = new Set(bannedList);
        const vis = (el) => {
          const s = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility === 'visible' && Number(s.opacity) > 0;
        };
        const parseRgb = (str) => {
          const m = (str || '').match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/);
          if (!m) return null;
          const a = m[4] === undefined ? 1 : Number(m[4]);
          if (a <= 0.01) return null;
          return [Math.round(Number(m[1])), Math.round(Number(m[2])), Math.round(Number(m[3]))];
        };
        const toHex = ([r, g, b]) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
        const toHsl = ([r, g, b]) => {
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
        };
        const checkColor = (val, label, hits) => {
          const rgb = parseRgb(val);
          if (!rgb) return;
          const hex = toHex(rgb);
          if (banned.has(hex)) {
            hits.push(`${label}: banned ${hex}`);
            return;
          }
          const hsl = toHsl(rgb);
          if (hsl.s > 0.12 && hsl.l > 0.08 && hsl.l < 0.92 && hsl.h >= 80 && hsl.h <= 170) {
            hits.push(`${label}: green hue ${hsl.h.toFixed(1)}deg (${hex})`);
          }
        };

        const bodyBg = getComputedStyle(document.body).backgroundColor;
        const bodyRgb = parseRgb(bodyBg);
        const overflow = {
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        };

        const colorHits = [];
        const colorProps = ['color', 'backgroundColor', 'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor', 'outlineColor', 'fill', 'stroke'];
        for (const el of document.querySelectorAll('*')) {
          if (!vis(el)) continue;
          const cs = getComputedStyle(el);
          const id = el.localName + (el.id ? '#' + el.id : '');
          for (const prop of colorProps) {
            const v = cs[prop];
            if (v && v.startsWith('rgb')) checkColor(v, `${id}.${prop}`, colorHits);
          }
          if (el instanceof SVGElement) {
            for (const attr of ['fill', 'stroke', 'stop-color']) {
              const av = el.getAttribute(attr);
              if (av && /^#/.test(av)) {
                let c = av.toLowerCase();
                if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
                if (banned.has(c)) colorHits.push(`${id}[${attr}]: banned ${c}`);
                else if (c.length === 7) {
                  const rgb = [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
                  const hsl = toHsl(rgb);
                  if (hsl.s > 0.12 && hsl.l > 0.08 && hsl.l < 0.92 && hsl.h >= 80 && hsl.h <= 170) {
                    colorHits.push(`${id}[${attr}]: green hue ${hsl.h.toFixed(1)}deg (${c})`);
                  }
                }
              }
            }
          }
        }

        const searchBoxes = [...document.querySelectorAll('input[type="search"], [role="searchbox"]')].filter(vis).length;
        const unlabeledControls = [];
        for (const el of document.querySelectorAll('input, select, textarea')) {
          if (!vis(el)) continue;
          const type = el.localName === 'input' ? (el.type || 'text').toLowerCase() : el.localName;
          if (['hidden', 'submit', 'button', 'reset', 'image'].includes(type)) continue;
          const hasLabel = el.labels && el.labels.length > 0;
          const hasAria = (el.getAttribute('aria-label') || '').trim().length > 0;
          const hasLabelledBy = (el.getAttribute('aria-labelledby') || '').trim().split(/\s+/).some((refId) => {
            const ref = refId && document.getElementById(refId);
            return ref && (ref.textContent || '').trim().length > 0;
          });
          if (!hasLabel && !hasAria && !hasLabelledBy) {
            unlabeledControls.push(el.localName + (el.id ? '#' + el.id : `[type=${type}]`));
          }
        }

        const prehiddenSections = [];
        for (const secId of ['overview', 'arena', 'roi', 'catalog', 'firewall']) {
          const el = document.getElementById(secId);
          if (!el) {
            prehiddenSections.push(`missing #${secId}`);
            continue;
          }
          const cs = getComputedStyle(el);
          if (Number(cs.opacity) === 0 || cs.visibility === 'hidden' || cs.display === 'none') {
            prehiddenSections.push(`#${secId} hidden (opacity=${cs.opacity}, vis=${cs.visibility})`);
          }
        }

        const banner = document.getElementById('data-source-banner');
        const bannerVisible = banner ? vis(banner) : false;

        const containerOverflows = [];
        for (const sel of ['.sidebar-nav', '#arena-tabs']) {
          const el = document.querySelector(sel);
          if (el && vis(el) && el.scrollWidth > el.clientWidth + 1) {
            containerOverflows.push(`${sel}: ${el.scrollWidth}px > ${el.clientWidth}px`);
          }
        }

        const dupCatalogBadges = [];
        for (const item of document.querySelectorAll('#catalog-list .catalog-item')) {
          const labels = [...item.querySelectorAll('.catalog-badges .badge')].map((b) => b.textContent.trim().toLowerCase()).filter(Boolean);
          const seen = new Set();
          for (const lbl of labels) {
            if (seen.has(lbl)) {
              dupCatalogBadges.push(`${item.querySelector('.catalog-name')?.textContent?.trim() || 'item'}: ${lbl}`);
              break;
            }
            seen.add(lbl);
          }
        }

        return {
          bodyBg,
          bodyRgb,
          dataTheme: document.documentElement.getAttribute('data-theme'),
          lang: document.documentElement.lang,
          subtitle: (document.getElementById('hero-subtitle')?.textContent || '').trim(),
          overflow,
          containerOverflows,
          dupCatalogBadges,
          colorHits: [...new Set(colorHits)].slice(0, 10),
          searchBoxes,
          unlabeledControls,
          prehiddenSections,
          bannerVisible,
          hasBannerEl: !!banner,
        };
      }, { bannedList: [...BANNED_HEXES] });

      record(scope, 'page_errors', pageErrors.length === 0, pageErrors.length ? pageErrors : '0 pageerrors');
      record(scope, 'console_errors', badConsoleErrors.length === 0, badConsoleErrors.length ? badConsoleErrors : '0 unexpected console errors');
      if (liveState.hasLiveData) {
        record(scope, 'live_data_no_404', data404s.length === 0, data404s.length ? data404s : '0 404s on ./data/');
      } else {
        const unexpected404s = data404s.filter((u) => !isExpectedMockFallbackUrl(u, liveState));
        record(scope, 'mock_fallback_banner', probe.bannerVisible, `bannerVisible=${probe.bannerVisible}`);
        record(scope, 'unexpected_data_404', unexpected404s.length === 0, unexpected404s.length ? unexpected404s : `${data404s.length} expected Wave-1 404 fallback(s)`);
      }
      if (liveState.hasLiveData && !liveState.allReal) {
        record(scope, 'mock_data_banner_visible', probe.bannerVisible, `bannerVisible=${probe.bannerVisible}`);
      }
      if (liveState.allReal) {
        record(scope, 'live_banner_hidden', !probe.bannerVisible, `bannerVisible=${probe.bannerVisible}`);
      }
      record(scope, 'no_external_requests', externalRequests.length === 0, externalRequests.length ? externalRequests : '0 external requests');
      record(scope, 'overflow', probe.overflow.scrollWidth <= probe.overflow.innerWidth + 1, `${probe.overflow.scrollWidth}px <= ${probe.overflow.innerWidth}px`);
      record(scope, 'group_no_overflow', probe.containerOverflows.length === 0, probe.containerOverflows.length ? probe.containerOverflows : '.sidebar-nav & #arena-tabs fit container');
      if (vp.width === 1440 && vp.theme === 'light') {
        record(scope, 'catalog_no_dup_badges', probe.dupCatalogBadges.length === 0, probe.dupCatalogBadges.length ? probe.dupCatalogBadges : '0 duplicate badges per catalog row');
      }

      if (vp.theme === 'light') {
        record(scope, 'canvas_bg_light', probe.bodyBg === 'rgb(255, 255, 255)', probe.bodyBg);
      } else {
        const [r, g, b] = probe.bodyRgb || [255, 255, 255];
        const isDark = r <= 40 && g <= 40 && b <= 40;
        const isNeutral = Math.max(r, g, b) - Math.min(r, g, b) <= 10 && (b - r) <= 8;
        record(scope, 'canvas_bg_dark_neutral', isDark && isNeutral, `${probe.bodyBg} (expected neutral charcoal #111315)`);
      }

      record(scope, 'forbidden_colors_computed', probe.colorHits.length === 0, probe.colorHits.length ? probe.colorHits : '0 banned computed/SVG colors');
      record(scope, 'single_search_box', probe.searchBoxes === 1, `${probe.searchBoxes} visible search input(s)`);
      record(scope, 'explicit_labels', probe.unlabeledControls.length === 0, probe.unlabeledControls.length ? probe.unlabeledControls : 'all visible inputs/selects labeled');
      record(scope, 'sections_not_prehidden', probe.prehiddenSections.length === 0, probe.prehiddenSections.length ? probe.prehiddenSections : 'all 5 main sections visible');
      record(scope, 'locked_subtitle_zh', probe.subtitle === LOCKED_SUBTITLE_ZH, probe.subtitle);

      if (screenshotsDir && vp.shot) {
        const out = path.join(screenshotsDir, vp.shot);
        await page.screenshot({ path: out, fullPage: false });
        savedShots.push(out);
      }
      if (screenshotsDir && (vp.width === 1440 || (vp.width === 390 && vp.theme === 'light'))) {
        await page.evaluate(() => {
          const el = document.getElementById('catalog');
          if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
        });
        await page.waitForTimeout(160);
        const catShot = path.join(screenshotsDir, `catalog-matrix-${vp.width}-${vp.theme}.png`);
        await page.screenshot({ path: catShot, fullPage: false });
        savedShots.push(catShot);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(80);
      }
      if (screenshotsDir && vp.fullShot) {
        const out = path.join(screenshotsDir, vp.fullShot);
        await page.screenshot({ path: out, fullPage: true });
        savedShots.push(out);
      }
      if (screenshotsDir && vp.arenaShot) {
        await page.locator('#arena').scrollIntoViewIfNeeded();
        await page.waitForTimeout(120);
        const out = path.join(screenshotsDir, vp.arenaShot);
        await page.screenshot({ path: out, fullPage: false });
        savedShots.push(out);
      }

      await context.close();
    }

    // 2. Auto dark mode via prefers-color-scheme when localStorage is empty
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' });
      const page = await ctx.newPage();
      await page.route('**/*', (route) => {
        const u = route.request().url();
        if (/^(?:data:|blob:|about:)/.test(u) || u.startsWith(serverInfo.origin)) return route.continue();
        return route.abort();
      });
      await page.goto(serverInfo.baseUrl, { waitUntil: 'networkidle' });
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      const ok = !!m && Number(m[1]) <= 40 && Number(m[2]) <= 40 && Number(m[3]) <= 40 && (Math.max(+m[1], +m[2], +m[3]) - Math.min(+m[1], +m[2], +m[3]) <= 10);
      record('auto-dark', 'prefers_color_scheme_dark', ok, bg);
      await ctx.close();
    }

    // 3. Interactive end-to-end checks on 1440x900 light
    {
      const ctx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        colorScheme: 'light',
        permissions: ['clipboard-read', 'clipboard-write'],
      });
      await ctx.addInitScript(() => {
        try {
          localStorage.setItem('zth-theme', 'light');
          localStorage.setItem('zth-lang', 'zh');
        } catch {
          // Ignore.
        }
        window.__zthCopied = [];
        const stub = {
          writeText: async (txt) => {
            window.__zthCopied.push(String(txt));
          },
          readText: async () => window.__zthCopied[window.__zthCopied.length - 1] || '',
        };
        try {
          Object.defineProperty(navigator, 'clipboard', { value: stub, configurable: true });
        } catch {
          // Ignore if non-configurable.
        }
      });
      const page = await ctx.newPage();
      const e2eErrors = [];
      const e2eExternal = [];
      page.on('pageerror', (e) => e2eErrors.push(String(e.message || e)));
      await page.route('**/*', (route) => {
        const u = route.request().url();
        if (/^(?:data:|blob:|about:)/.test(u) || u.startsWith(serverInfo.origin)) return route.continue();
        e2eExternal.push(u);
        return route.abort();
      });
      await page.goto(serverInfo.baseUrl, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => (document.querySelector('#catalog-list')?.children.length || 0) > 0, { timeout: 6000 });

      // 3a. ZH <-> EN toggle
      const beforeLang = await page.evaluate(() => ({
        lang: document.documentElement.lang,
        sub: (document.getElementById('hero-subtitle')?.textContent || '').trim(),
      }));
      const langEnBtn = await page.$('#lang-en');
      const langToggleBtn = await page.$('#lang-toggle');
      if (langEnBtn) await langEnBtn.click();
      else if (langToggleBtn) await langToggleBtn.click();
      await page.waitForTimeout(100);
      const enState = await page.evaluate(() => ({
        lang: document.documentElement.lang,
        sub: (document.getElementById('hero-subtitle')?.textContent || '').trim(),
      }));
      const langZhBtn = await page.$('#lang-zh');
      if (langZhBtn) await langZhBtn.click();
      else if (langToggleBtn) await langToggleBtn.click();
      await page.waitForTimeout(100);
      const zhAgain = await page.evaluate(() => ({
        lang: document.documentElement.lang,
        sub: (document.getElementById('hero-subtitle')?.textContent || '').trim(),
      }));
      record(
        'e2e',
        'i18n_toggle',
        /^zh/i.test(beforeLang.lang) &&
          beforeLang.sub === LOCKED_SUBTITLE_ZH &&
          /^en/i.test(enState.lang) &&
          enState.sub === LOCKED_SUBTITLE_EN &&
          /^zh/i.test(zhAgain.lang) &&
          zhAgain.sub === LOCKED_SUBTITLE_ZH,
        { beforeLang: beforeLang.lang, en: enState.lang, enSubOk: enState.sub === LOCKED_SUBTITLE_EN, zhAgain: zhAgain.lang }
      );

      // 3b. Theme toggle
      await page.click('#theme-toggle');
      await page.waitForTimeout(100);
      const darkAfterToggle = await page.evaluate(() => ({
        theme: document.documentElement.getAttribute('data-theme'),
        bg: getComputedStyle(document.body).backgroundColor,
      }));
      await page.click('#theme-toggle');
      await page.waitForTimeout(100);
      const lightAfterToggle = await page.evaluate(() => ({
        theme: document.documentElement.getAttribute('data-theme'),
        bg: getComputedStyle(document.body).backgroundColor,
      }));
      record(
        'e2e',
        'theme_toggle',
        darkAfterToggle.theme === 'dark' &&
          darkAfterToggle.bg !== 'rgb(255, 255, 255)' &&
          lightAfterToggle.theme === 'light' &&
          lightAfterToggle.bg === 'rgb(255, 255, 255)',
        { darkAfterToggle, lightAfterToggle }
      );

      // 3c. Arena tab switching + PyBot probe
      const tabCount = await page.locator('#arena-tabs [role="tab"]').count();
      const arenaTexts = [];
      for (let i = 0; i < tabCount; i++) {
        await page.locator('#arena-tabs [role="tab"]').nth(i).click();
        await page.waitForTimeout(80);
        const snap = await page.evaluate(() => {
          const panel = document.getElementById('arena-panel');
          const pybot = document.getElementById('arena-pybot-panel');
          const active = [...document.querySelectorAll('#arena-tabs [role="tab"]')].find((t) => t.getAttribute('aria-selected') === 'true');
          return {
            tab: active ? active.textContent.trim() : '',
            panelText: panel && !panel.hidden ? panel.textContent.trim().slice(0, 120) : '',
            pybotText: pybot && !pybot.hidden ? pybot.textContent.trim().slice(0, 120) : '',
          };
        });
        arenaTexts.push(snap);
      }
      const uniqueViews = new Set(arenaTexts.map((x) => `${x.panelText}|${x.pybotText}`)).size;
      const sawPybot = arenaTexts.some((x) => /pybot/i.test(x.tab + ' ' + x.panelText + ' ' + x.pybotText));
      record('e2e', 'arena_tabs_and_pybot', tabCount >= 2 && uniqueViews >= 2 && sawPybot, { tabCount, uniqueViews, sawPybot });
      if (tabCount > 0) await page.locator('#arena-tabs [role="tab"]').first().click();

      // 3d. ROI Calculator deterministic updates + presets + sync from arena
      const roiBefore = await page.evaluate(() => {
        const t = Number(document.getElementById('roi-tokens')?.value || 0);
        const p = Number(document.getElementById('roi-price')?.value || 0);
        const expectedPerCall = ((t / 1_000_000) * p).toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
        return {
          calls: document.getElementById('roi-breakeven-calls')?.textContent.trim(),
          savings: document.getElementById('roi-annual-savings')?.textContent.trim(),
          tokens: document.getElementById('roi-annual-tokens')?.textContent.trim(),
          formula: document.getElementById('roi-formula-note')?.textContent.trim() || '',
          expectedPerCall,
        };
      });
      await page.fill('#roi-daily-calls', '250000');
      await page.$eval('#roi-daily-calls', (el) => {
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      });
      await page.fill('#roi-compile', '12.50');
      await page.$eval('#roi-compile', (el) => {
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      });
      await page.waitForTimeout(80);
      const roiAfter = await page.evaluate(() => ({
        calls: document.getElementById('roi-breakeven-calls')?.textContent.trim(),
        savings: document.getElementById('roi-annual-savings')?.textContent.trim(),
        tokens: document.getElementById('roi-annual-tokens')?.textContent.trim(),
      }));
      // Payback > 1 yr warning state (tiny cloud spend vs $50 compile cost)
      await page.fill('#roi-daily-calls', '1000');
      await page.$eval('#roi-daily-calls', (el) => el.dispatchEvent(new Event('input', { bubbles: true })));
      await page.fill('#roi-tokens', '100');
      await page.$eval('#roi-tokens', (el) => el.dispatchEvent(new Event('input', { bubbles: true })));
      await page.fill('#roi-price', '0.05');
      await page.$eval('#roi-price', (el) => el.dispatchEvent(new Event('input', { bubbles: true })));
      await page.fill('#roi-compile', '50');
      await page.$eval('#roi-compile', (el) => el.dispatchEvent(new Event('input', { bubbles: true })));
      await page.waitForTimeout(80);
      const warningState = await page.evaluate(() => {
        const el = document.getElementById('roi-annual-savings');
        const note = document.getElementById('roi-breakeven-time');
        return {
          hasWarnClass: !!(el && el.classList.contains('is-warning')),
          savingsText: el ? el.textContent.trim() : '',
          timeText: note ? note.textContent.trim() : '',
        };
      });
      const sidePreset = await page.$('#roi-presets [data-preset="side"]');
      let sideCallsVal = null;
      if (sidePreset) {
        await sidePreset.click();
        await page.waitForTimeout(60);
        sideCallsVal = await page.$eval('#roi-daily-calls', (el) => el.value);
      }
      const arenaPreset = (await page.$('#roi-presets [data-preset="arena"]')) || (await page.$('[data-action="sync-roi"]'));
      let arenaSyncOk = false;
      if (arenaPreset) {
        await arenaPreset.click();
        await page.waitForTimeout(60);
        const syncedVal = await page.$eval('#roi-compile', (el) => Number(el.value));
        arenaSyncOk = Number.isFinite(syncedVal) && syncedVal > 0;
      }
      record(
        'e2e',
        'roi_calculator',
        roiBefore.calls !== roiAfter.calls &&
          roiBefore.savings !== roiAfter.savings &&
          roiBefore.tokens !== roiAfter.tokens &&
          roiBefore.formula.includes(`$${roiBefore.expectedPerCall}`) &&
          (warningState.hasWarnClass || /-/.test(warningState.savingsText)) &&
          (!sidePreset || Number(sideCallsVal) === 1000) &&
          (!arenaPreset || arenaSyncOk),
        { roiBefore, roiAfter, warningState, sideCallsVal, hasArenaSync: !!arenaPreset, arenaSyncOk }
      );

      // 3e. Search shortcut '/', clear, empty state, reset, tier/format/verify filters
      await page.locator('h1').click();
      await page.keyboard.press('/');
      await page.waitForTimeout(60);
      const focusedId = await page.evaluate(() => document.activeElement?.id || '');
      const totalRows = await page.locator('#catalog-list > *').count();

      await page.fill('#catalog-search', 'pybot');
      await page.waitForTimeout(80);
      const pybotRows = await page.locator('#catalog-list > *').count();
      const clearVisibleAfterType = await page.locator('#search-clear').isVisible();

      await page.press('#catalog-search', 'Escape');
      await page.waitForTimeout(80);
      const escCleared = (await page.$eval('#catalog-search', (el) => el.value)) === '';

      await page.fill('#catalog-search', 'pybot');
      await page.waitForTimeout(80);
      await page.click('#search-clear');
      await page.waitForTimeout(80);
      const restoredRows = await page.locator('#catalog-list > *').count();
      const clearHiddenAfterClick = !(await page.locator('#search-clear').isVisible());

      await page.fill('#catalog-search', 'zzz_nonexistent_token_9876');
      await page.waitForTimeout(80);
      const emptyVisible = await page.locator('#catalog-empty').isVisible();
      const emptyRowCount = await page.locator('#catalog-list > *').count();

      await page.click('#filters-reset');
      await page.waitForTimeout(80);
      const afterResetRows = await page.locator('#catalog-list > *').count();
      const emptyHiddenAfterReset = !(await page.locator('#catalog-empty').isVisible());

      record(
        'e2e',
        'search_shortcut_and_reset',
        focusedId === 'catalog-search' &&
          pybotRows >= 1 &&
          pybotRows <= totalRows &&
          clearVisibleAfterType &&
          escCleared &&
          restoredRows === totalRows &&
          clearHiddenAfterClick &&
          emptyVisible &&
          emptyRowCount === 0 &&
          afterResetRows === totalRows &&
          emptyHiddenAfterReset,
        { focusedId, totalRows, pybotRows, clearVisibleAfterType, escCleared, restoredRows, clearHiddenAfterClick, emptyVisible, emptyRowCount, afterResetRows }
      );

      // Tier filter + verify filter + format select + sort select
      const l1Btn = page.locator('#filter-tier [data-tier="L1_artifact"]');
      const allTierBtn = page.locator('#filter-tier [data-tier="all"]');
      let tierOk = true;
      let l1Count = null;
      if ((await l1Btn.count()) > 0) {
        await l1Btn.click();
        await page.waitForTimeout(60);
        l1Count = await page.locator('#catalog-list > *').count();
        const statusText = (await page.locator('#catalog-status').textContent()) || '';
        tierOk = l1Count > 0 && l1Count <= totalRows && statusText.length > 0;
        if ((await allTierBtn.count()) > 0) await allTierBtn.click();
        await page.waitForTimeout(60);
      }
      const verifyBtn = page.locator('#filter-verify [data-verify="benchmarked_m1max"]');
      const allVerifyBtn = page.locator('#filter-verify [data-verify="all"]');
      let verifyOk = true;
      let verifyCount = null;
      if ((await verifyBtn.count()) > 0) {
        await verifyBtn.click();
        await page.waitForTimeout(60);
        verifyCount = await page.locator('#catalog-list > *').count();
        verifyOk = verifyCount > 0 && verifyCount <= totalRows;
        if ((await allVerifyBtn.count()) > 0) await allVerifyBtn.click();
        await page.waitForTimeout(60);
      }
      let fmtOk = true;
      const fmtOptions = await page.locator('#filter-format option').evaluateAll((opts) => opts.map((o) => o.value));
      if (fmtOptions.length > 1) {
        await page.selectOption('#filter-format', fmtOptions[1]);
        await page.waitForTimeout(60);
        const fmtCount = await page.locator('#catalog-list > *').count();
        fmtOk = fmtCount > 0 && fmtCount <= totalRows;
        await page.selectOption('#filter-format', fmtOptions[0]);
        await page.waitForTimeout(60);
      }
      let sortOk = true;
      const sortOptions = await page.locator('#filter-sort option').evaluateAll((opts) => opts.map((o) => o.value));
      let sortChanged = false;
      if (sortOptions.length > 1) {
        const orderBefore = await page.locator('#catalog-list .catalog-name').allTextContents();
        for (const optVal of sortOptions.slice(1)) {
          await page.selectOption('#filter-sort', optVal);
          await page.waitForTimeout(60);
          const orderAfter = await page.locator('#catalog-list .catalog-name').allTextContents();
          if (JSON.stringify(orderAfter) !== JSON.stringify(orderBefore)) {
            sortChanged = true;
            break;
          }
        }
        await page.selectOption('#filter-sort', sortOptions[0]);
        await page.waitForTimeout(60);
        sortOk = totalRows < 2 || sortChanged;
      }
      record('e2e', 'tier_verify_format_sort_filters', tierOk && verifyOk && fmtOk && sortOk, { totalRows, l1Count, verifyCount, fmtOptions, sortOptions, sortChanged });

      // 3f. 1-click Copy
      const copyBtn = page.locator('#copy-quickstart');
      let copyOk = false;
      let copiedTxt = '';
      if ((await copyBtn.count()) > 0) {
        await copyBtn.click();
        await page.waitForTimeout(120);
        const res = await page.evaluate(() => {
          const toast = document.getElementById('toast');
          const btn = document.getElementById('copy-quickstart');
          return {
            copied: window.__zthCopied || [],
            toastText: toast ? toast.textContent.trim() : '',
            btnText: btn ? btn.textContent.trim() : '',
          };
        });
        copiedTxt = res.copied[res.copied.length - 1] || '';
        copyOk = copiedTxt.length > 0 && (res.toastText.length > 0 || /已复制|Copied|✓/.test(res.btnText));
      }
      record('e2e', 'copy_quickstart', copyOk, { copiedLength: copiedTxt.length, hasCli: /codemodels|zth/.test(copiedTxt) });

      // 3g. Firewall <dialog> open + Escape close
      const openDrawer = page.locator('#open-firewall-drawer');
      if ((await openDrawer.count()) > 0 && (await openDrawer.first().isVisible())) {
        await openDrawer.first().click();
        await page.waitForTimeout(80);
        const isOpen = await page.$eval('#firewall-drawer', (d) => d.open === true);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(80);
        const isClosed = await page.$eval('#firewall-drawer', (d) => d.open === false);
        record('e2e', 'firewall_dialog', isOpen && isClosed, { isOpen, isClosed });
      } else {
        record('e2e', 'firewall_dialog', true, 'no #open-firewall-drawer trigger present (skipped)');
      }

      // 3g-2. Matrix vs List view toggle, Domain Matrix facets, Collection bookmarks & Model Card Inspector
      const matrixDefault = await page.$eval('#catalog-list', (el) => el.classList.contains('is-matrix'));
      await page.click('#view-list');
      await page.waitForTimeout(60);
      const listSwitched = await page.$eval('#catalog-list', (el) => !el.classList.contains('is-matrix'));
      await page.click('#view-matrix');
      await page.waitForTimeout(60);
      const matrixRestored = await page.$eval('#catalog-list', (el) => el.classList.contains('is-matrix'));
      record('e2e', 'catalog_matrix_view_toggle', matrixDefault && listSwitched && matrixRestored, { matrixDefault, listSwitched, matrixRestored });

      const facePill = page.locator('#domain-matrix [data-domain="face_visual"]');
      let domainOk = false;
      let faceCount = 0;
      if ((await facePill.count()) > 0) {
        await facePill.click();
        await page.waitForTimeout(80);
        faceCount = await page.locator('#catalog-list > .catalog-item').count();
        domainOk = faceCount > 0 && faceCount < totalRows;
        await page.click('#domain-matrix [data-domain="all"]');
        await page.waitForTimeout(80);
      }
      record('e2e', 'catalog_domain_matrix_facets', domainOk, { faceCount, totalRows });

      const benchPill = page.locator('#benchmark-bar [data-benchmark="imagenet_cifar"]');
      let benchOk = false;
      let benchCount = 0;
      if ((await benchPill.count()) > 0) {
        await benchPill.click();
        await page.waitForTimeout(80);
        benchCount = await page.locator('#catalog-list > .catalog-item').count();
        benchOk = benchCount > 0 && benchCount < totalRows;
        await page.click('#benchmark-bar [data-benchmark="all"]');
        await page.waitForTimeout(80);
      }
      record('e2e', 'catalog_benchmark_leaderboard_facets', benchOk, { benchCount, totalRows });

      const eraBtn = page.locator('#filter-era [data-era="gen3_2026"]');
      let eraOk = false;
      let gen3Count = 0;
      if ((await eraBtn.count()) > 0) {
        await eraBtn.click();
        await page.waitForTimeout(80);
        gen3Count = await page.locator('#catalog-list > .catalog-item').count();
        eraOk = gen3Count > 0 && gen3Count < totalRows;
        await page.click('#filter-era [data-era="all"]');
        await page.waitForTimeout(80);
      }
      record('e2e', 'catalog_era_timeline_filter', eraOk, { gen3Count, totalRows });

      // Bookmark single card + starter pack + saved filter + batch script copy + clear
      await page.locator('#catalog-list .bookmark-btn').first().click();
      await page.waitForTimeout(80);
      const savedAfterOne = Number((await page.locator('#saved-count-badge').textContent()) || '0');
      const facePackBtn = page.locator('#collection-packs [data-pack="face_visual"]');
      if ((await facePackBtn.count()) > 0) {
        await facePackBtn.click();
        await page.waitForTimeout(80);
      }
      const savedAfterPack = Number((await page.locator('#saved-count-badge').textContent()) || '0');
      await page.click('#filter-saved-toggle');
      await page.waitForTimeout(80);
      const savedFilteredRows = await page.locator('#catalog-list > .catalog-item').count();
      await page.click('#copy-collection-script');
      await page.waitForTimeout(80);
      const batchScript = await page.evaluate(() => (window.__zthCopied || [])[window.__zthCopied.length - 1] || '');
      await page.click('#clear-collection');
      await page.waitForTimeout(80);
      const savedAfterClear = Number((await page.locator('#saved-count-badge').textContent()) || '0');
      record(
        'e2e',
        'catalog_collection_shelf',
        savedAfterOne === 1 &&
          savedAfterPack >= savedAfterOne &&
          savedFilteredRows === savedAfterPack &&
          /CodeModels Saved Collection/.test(batchScript) &&
          savedAfterClear === 0,
        { savedAfterOne, savedAfterPack, savedFilteredRows, scriptLen: batchScript.length, savedAfterClear }
      );

      // Model Card <dialog> inspector open + screenshot + Escape close
      await page.locator('#catalog').scrollIntoViewIfNeeded();
      await page.waitForTimeout(80);
      await page.locator('#catalog-list .catalog-detail-btn').first().click();
      await page.waitForTimeout(100);
      const modelDrawerOpen = await page.$eval('#model-card-drawer', (d) => d.open === true);
      const modelDrawerTitle = (await page.locator('#model-drawer-title').textContent()) || '';
      if (screenshotsDir) {
        const drawerShot = path.join(screenshotsDir, 'catalog-model-card-1440.png');
        await page.screenshot({ path: drawerShot, fullPage: false });
        savedShots.push(drawerShot);
      }
      await page.keyboard.press('Escape');
      await page.waitForTimeout(80);
      const modelDrawerClosed = await page.$eval('#model-card-drawer', (d) => d.open === false);
      record('e2e', 'model_card_inspector_dialog', modelDrawerOpen && modelDrawerTitle.trim().length > 0 && modelDrawerClosed, { modelDrawerOpen, modelDrawerTitle: modelDrawerTitle.trim(), modelDrawerClosed });

      // 3h. Keyboard focus ring check on first tab stops
      await page.evaluate(() => {
        document.activeElement?.blur?.();
        window.scrollTo(0, 0);
      });
      const missingRing = [];
      let checkedStops = 0;
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press('Tab');
        const info = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return null;
          const s = getComputedStyle(el);
          const hasRing = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none';
          return { hasRing, id: el.localName + (el.id ? '#' + el.id : '') };
        });
        if (!info) continue;
        checkedStops++;
        if (!info.hasRing) missingRing.push(info.id);
      }
      record('e2e', 'focus_visible_rings', checkedStops > 0 && missingRing.length === 0, missingRing.length ? { missingRing } : `${checkedStops} tab stops have focus rings`);

      record('e2e', 'zero_errors_and_external', e2eErrors.length === 0 && e2eExternal.length === 0, { e2eErrors, e2eExternal });
      await ctx.close();
    }
  } finally {
    await browser.close();
  }

  for (const s of savedShots) shotsOut.push(s);
}

async function main() {
  if (!fs.existsSync(DOCS_DIR)) {
    console.error(`Missing docs directory: ${DOCS_DIR}`);
    process.exit(2);
  }

  const serverInfo = await startStaticServer();
  if (serveOnly) {
    console.log(serverInfo.baseUrl);
    const stop = () => {
      serverInfo.server.close(() => process.exit(0));
    };
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
    return;
  }

  const checks = [];
  const screenshots = [];
  const record = (scope, id, passed, evidence) => {
    checks.push({ scope, id, status: passed ? 'PASS' : 'FAIL', evidence });
  };

  try {
    const liveState = inspectLiveDataState();
    if (strictLive) {
      record('live', 'exported_data_present', liveState.hasLiveData && liveState.allReal, liveState);
    }
    runStaticChecks(record);
    const pw = resolvePlaywright();
    await runBrowserChecks(pw, serverInfo, liveState, record, screenshots);
  } finally {
    await new Promise((resolve) => serverInfo.server.close(resolve));
  }

  const failures = checks.filter((c) => c.status === 'FAIL');
  const summary = {
    status: failures.length === 0 ? 'PASS' : 'FAIL',
    total: checks.length,
    passed: checks.length - failures.length,
    failed: failures.length,
    failures,
    screenshots,
    checks,
  };

  if (asJson) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    for (const c of failures) {
      console.log(`FAIL [${c.scope}] ${c.id}: ${typeof c.evidence === 'string' ? c.evidence : JSON.stringify(c.evidence)}`);
    }
    for (const s of screenshots) {
      console.log(`SHOT ${s}`);
    }
    console.log(`${summary.status}: ${summary.passed}/${summary.total} checks passed (${summary.failed} failed)`);
  }

  process.exit(failures.length === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('qa_portal error:', err && err.message ? err.message : err);
  process.exit(2);
});
