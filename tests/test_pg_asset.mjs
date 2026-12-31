#!/usr/bin/env node
/**
 * CodeModels v4 — Slice S5 Parametric Asset Playground QA Suite
 * Standalone Node ESM script (zero external npm dependencies).
 *
 * Usage:
 *   node tests/test_pg_asset.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const ASSET_JS_PATH = path.join(REPO_ROOT, 'docs', 'js', 'playground', 'parametric-asset.js');
const ASSET_CSS_PATH = path.join(REPO_ROOT, 'docs', 'css', 'pg-asset.css');

const EXPECTED_AXES = [
  'age',
  'faceRatio',
  'eyeSpacing',
  'cheekPull',
  'sssWarmth',
  'lightAzimuth',
  'poreGrain',
  'wireOpacity',
];

const SENSITIVE_DIGEST_AXES = ['age', 'cheekPull', 'lightAzimuth', 'poreGrain'];

const FORBIDDEN_HEX = ['#2d6b50', '#090d16', '#0d1117', '#0f172a'];

const EXTREME_VALUES = [
  NaN,
  Infinity,
  -Infinity,
  null,
  undefined,
  '',
  '   ',
  true,
  false,
  -99999,
  99999,
  -0,
  {},
];

const MAX_HTML_BYTES = 6144;
const MAX_JS_LOC = 600;
const MAX_CODE_CHARS = 24000;

const results = [];

function runTest(section, name, fn) {
  const t0 = performance.now();
  try {
    const detail = fn();
    const ms = performance.now() - t0;
    results.push({ section, name, status: 'PASS', ms, detail: detail || '' });
  } catch (err) {
    const ms = performance.now() - t0;
    const message = err && err.message ? err.message : String(err);
    results.push({ section, name, status: 'FAIL', ms, detail: message });
  }
}

async function runAsyncTest(section, name, fn) {
  const t0 = performance.now();
  try {
    const detail = await fn();
    const ms = performance.now() - t0;
    results.push({ section, name, status: 'PASS', ms, detail: detail || '' });
  } catch (err) {
    const ms = performance.now() - t0;
    const message = err && err.message ? err.message : String(err);
    results.push({ section, name, status: 'FAIL', ms, detail: message });
  }
}

// =========================================================================
// Helpers: Line mapping, Color parsing (Hex / RGB / HSL), CSS & JS scanners
// =========================================================================

function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i += 1) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function rgbToHsl(r255, g255, b255) {
  const r = Math.max(0, Math.min(255, r255)) / 255;
  const g = Math.max(0, Math.min(255, g255)) / 255;
  const b = Math.max(0, Math.min(255, b255)) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }
  return { h, s, l };
}

function parseHexToRgb(hex) {
  const raw = hex.slice(1);
  if (raw.length === 3 || raw.length === 4) {
    const r = parseInt(raw[0] + raw[0], 16);
    const g = parseInt(raw[1] + raw[1], 16);
    const b = parseInt(raw[2] + raw[2], 16);
    return { r, g, b };
  }
  if (raw.length === 6 || raw.length === 8) {
    const r = parseInt(raw.slice(0, 2), 16);
    const g = parseInt(raw.slice(2, 4), 16);
    const b = parseInt(raw.slice(4, 6), 16);
    return { r, g, b };
  }
  return null;
}

function isBannedGreenHsl(h, s, l) {
  const hue = ((h % 360) + 360) % 360;
  return hue >= 80 && hue <= 170 && s > 0.12 && l > 0.08 && l < 0.92;
}

function scanColors(source, label, options = {}) {
  const { stripComments = false } = options;
  const text = stripComments ? stripJsOrCssCommentsPreserveLines(source) : source;
  const violations = [];
  let parsedCount = 0;

  // 1. Forbidden exact hex literals (scan raw source case-insensitively)
  const lowerRaw = source.toLowerCase();
  for (const hex of FORBIDDEN_HEX) {
    let idx = lowerRaw.indexOf(hex);
    while (idx !== -1) {
      violations.push(`${label}:${lineNumberAt(source, idx)} forbidden hex ${hex}`);
      idx = lowerRaw.indexOf(hex, idx + hex.length);
    }
  }

  // 2. Hex literals (#rgb, #rgba, #rrggbb, #rrggbbaa)
  const hexRe = /#([0-9a-fA-F]{3,8})\b/g;
  let m;
  while ((m = hexRe.exec(text)) !== null) {
    const len = m[1].length;
    if (len !== 3 && len !== 4 && len !== 6 && len !== 8) continue;
    // Skip potential HTML entity references like &#123;
    if (m.index > 0 && text[m.index - 1] === '&') continue;
    const rgb = parseHexToRgb(m[0]);
    if (!rgb) continue;
    parsedCount += 1;
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    if (isBannedGreenHsl(hsl.h, hsl.s, hsl.l)) {
      violations.push(
        `${label}:${lineNumberAt(text, m.index)} green hex ${m[0]} (H=${hsl.h.toFixed(1)}, S=${hsl.s.toFixed(2)}, L=${hsl.l.toFixed(2)})`
      );
    }
  }

  // 3. rgb(...) / rgba(...) literals
  const rgbRe = /\brgba?\(\s*([0-9.]+%?)\s*[,\s]\s*([0-9.]+%?)\s*[,\s]\s*([0-9.]+%?)(?:\s*[,/]\s*[0-9.]+%?)?\s*\)/gi;
  while ((m = rgbRe.exec(text)) !== null) {
    const to255 = (tok) => (tok.endsWith('%') ? (parseFloat(tok) / 100) * 255 : parseFloat(tok));
    const r = to255(m[1]);
    const g = to255(m[2]);
    const b = to255(m[3]);
    if (![r, g, b].every(Number.isFinite)) continue;
    parsedCount += 1;
    const hsl = rgbToHsl(r, g, b);
    if (isBannedGreenHsl(hsl.h, hsl.s, hsl.l)) {
      violations.push(
        `${label}:${lineNumberAt(text, m.index)} green rgb ${m[0]} (H=${hsl.h.toFixed(1)}, S=${hsl.s.toFixed(2)}, L=${hsl.l.toFixed(2)})`
      );
    }
  }

  // 4. hsl(...) / hsla(...) literals
  const hslRe = /\bhsla?\(\s*(-?[0-9.]+)(?:deg)?\s*[,\s]\s*([0-9.]+)%\s*[,\s]\s*([0-9.]+)%(?:\s*[,/]\s*[0-9.]+%?)?\s*\)/gi;
  while ((m = hslRe.exec(text)) !== null) {
    const h = parseFloat(m[1]);
    const s = parseFloat(m[2]) / 100;
    const l = parseFloat(m[3]) / 100;
    if (![h, s, l].every(Number.isFinite)) continue;
    parsedCount += 1;
    if (isBannedGreenHsl(h, s, l)) {
      violations.push(
        `${label}:${lineNumberAt(text, m.index)} green hsl ${m[0]} (H=${h.toFixed(1)}, S=${s.toFixed(2)}, L=${l.toFixed(2)})`
      );
    }
  }

  return { parsedCount, violations };
}

function stripJsOrCssCommentsPreserveLines(source) {
  let out = '';
  let i = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let inLineComment = false;
  let inBlockComment = false;
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (inLineComment) {
      if (ch === '\n') {
        inLineComment = false;
        out += '\n';
      } else {
        out += ' ';
      }
      i += 1;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        out += '  ';
        i += 2;
      } else {
        out += ch === '\n' ? '\n' : ' ';
        i += 1;
      }
      continue;
    }
    if (inSingle) {
      out += ch;
      if (ch === '\\' && next !== undefined) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === "'") inSingle = false;
      i += 1;
      continue;
    }
    if (inDouble) {
      out += ch;
      if (ch === '\\' && next !== undefined) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === '"') inDouble = false;
      i += 1;
      continue;
    }
    if (inTemplate) {
      out += ch;
      if (ch === '\\' && next !== undefined) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === '`') inTemplate = false;
      i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      out += '  ';
      i += 2;
      continue;
    }
    if (ch === '/' && next === '/') {
      inLineComment = true;
      out += '  ';
      i += 2;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '`') inTemplate = true;
    out += ch;
    i += 1;
  }
  return out;
}

function stripCssCommentsPreserveLines(source) {
  let out = '';
  let i = 0;
  let inBlock = false;
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (inBlock) {
      if (ch === '*' && next === '/') {
        inBlock = false;
        out += '  ';
        i += 2;
      } else {
        out += ch === '\n' ? '\n' : ' ';
        i += 1;
      }
    } else if (ch === '/' && next === '*') {
      inBlock = true;
      out += '  ';
      i += 2;
    } else {
      out += ch;
      i += 1;
    }
  }
  return out;
}

function splitTopLevelSelectors(selectorText) {
  const parts = [];
  let buf = '';
  let parenDepth = 0;
  let bracketDepth = 0;
  for (let i = 0; i < selectorText.length; i += 1) {
    const ch = selectorText[i];
    if (ch === '(') parenDepth += 1;
    else if (ch === ')' && parenDepth > 0) parenDepth -= 1;
    else if (ch === '[') bracketDepth += 1;
    else if (ch === ']' && bracketDepth > 0) bracketDepth -= 1;
    if (ch === ',' && parenDepth === 0 && bracketDepth === 0) {
      if (buf.trim()) parts.push(buf.trim());
      buf = '';
    } else {
      buf += ch;
    }
  }
  if (buf.trim()) parts.push(buf.trim());
  return parts;
}

function checkCssScoping(cssRaw, label) {
  const css = stripCssCommentsPreserveLines(cssRaw);
  const violations = [];
  const stack = [];
  let buf = '';
  let selectorStart = 0;

  for (let i = 0; i < css.length; i += 1) {
    const ch = css[i];
    if (ch === '{') {
      const header = buf.trim();
      const ln = lineNumberAt(css, selectorStart);
      if (header.startsWith('@')) {
        if (/^@keyframes\b/i.test(header)) {
          stack.push('keyframes');
        } else {
          stack.push('atrule');
        }
      } else {
        const parentMode = stack[stack.length - 1];
        if (parentMode === 'keyframes') {
          stack.push('keyframe-step');
        } else {
          stack.push('rule');
          const selectors = splitTopLevelSelectors(header);
          for (const sel of selectors) {
            // Every selector must be scoped to .pga-* (allow prefix matching .pga-root, .pga-btn:hover, etc.)
            const startsScoped = /^\.pga-[a-z0-9_-]+/i.test(sel);
            // Also allow compound like [data-theme="dark"] .pga-foo
            const themeScoped = /^\[data-theme=(?:"[^"]*"|'[^']*'|[^\]]+)\]\s+\.pga-[a-z0-9_-]+/i.test(sel);
            if (!startsScoped && !themeScoped) {
              violations.push(`${label}:${ln} unscoped selector "${sel}"`);
            }
          }
        }
      }
      buf = '';
      selectorStart = i + 1;
    } else if (ch === '}') {
      stack.pop();
      buf = '';
      selectorStart = i + 1;
    } else if (ch === ';' && (stack.length === 0 || stack[stack.length - 1] === 'atrule')) {
      buf = '';
      selectorStart = i + 1;
    } else {
      if (buf.length === 0 && !/\s/.test(ch)) selectorStart = i;
      buf += ch;
    }
  }
  return violations;
}

function assertAllNumbersFiniteNoNegZero(value, label, seen = new WeakSet()) {
  if (typeof value === 'number') {
    assert.ok(Number.isFinite(value), `${label}: non-finite number ${value}`);
    assert.ok(!Object.is(value, -0), `${label}: encountered -0`);
    return;
  }
  if (value === null || value === undefined || typeof value === 'string' || typeof value === 'boolean') {
    return;
  }
  if (typeof value === 'object') {
    if (seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i += 1) {
        assertAllNumbersFiniteNoNegZero(value[i], `${label}[${i}]`, seen);
      }
      return;
    }
    for (const [k, v] of Object.entries(value)) {
      assertAllNumbersFiniteNoNegZero(v, `${label}.${k}`, seen);
    }
  }
}

function assertParamsInBounds(params, specs, label) {
  assert.equal(typeof params, 'object', `${label}: params must be object`);
  assert.ok(params !== null, `${label}: params must not be null`);
  for (const spec of specs) {
    const val = params[spec.key];
    assert.equal(typeof val, 'number', `${label}.${spec.key}: expected number, got ${typeof val}`);
    assert.ok(Number.isFinite(val), `${label}.${spec.key}: non-finite value ${val}`);
    assert.ok(!Object.is(val, -0), `${label}.${spec.key}: encountered -0`);
    assert.ok(
      val >= spec.min && val <= spec.max,
      `${label}.${spec.key}: ${val} outside [${spec.min}, ${spec.max}]`
    );
  }
}

function makeSpecMap(specs) {
  const m = new Map();
  for (const s of specs) m.set(s.key, s);
  return m;
}

// =========================================================================
// Minimal DOM Mock for mount() / ResizeObserver / cleanup() smoke test
// =========================================================================

function createDomStub(initialWidth = 480) {
  const rafs = new Map();
  const resizeObservers = [];
  const mutationObservers = [];
  const timers = new Set();
  let nextRafId = 1;

  class StubNode {
    constructor(nodeType, tagName = '') {
      this.nodeType = nodeType;
      this.tagName = tagName;
      this.childNodes = [];
      this.parentNode = null;
      this.attributes = new Map();
      this.listeners = new Map();
      this.style = {
        setProperty() {},
        removeProperty() {},
        getPropertyValue() { return ''; },
      };
      this.dataset = {};
      this.className = '';
      this.id = '';
      this.type = '';
      this.min = '';
      this.max = '';
      this.step = '';
      this._textContent = '';
      this.hidden = false;
      this.disabled = false;
      this.checked = false;
      this.readOnly = false;
      this.spellcheck = false;
      this.value = '';
      this.width = initialWidth;
      this.height = 320;
      this.clientWidth = initialWidth;
      this.clientHeight = 320;
      this.classList = {
        add: (...cls) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean));
          cls.forEach((c) => { if (c) set.add(c); });
          this.className = [...set].join(' ');
        },
        remove: (...cls) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean));
          cls.forEach((c) => set.delete(c));
          this.className = [...set].join(' ');
        },
        toggle: (c, force) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean));
          const shouldAdd = force === undefined ? !set.has(c) : Boolean(force);
          if (shouldAdd) set.add(c);
          else set.delete(c);
          this.className = [...set].join(' ');
          return shouldAdd;
        },
        contains: (c) => this.className.split(/\s+/).filter(Boolean).includes(c),
      };
    }
    get firstChild() { return this.childNodes[0] || null; }
    get children() { return this.childNodes.filter((n) => n.nodeType === 1); }
    get textContent() {
      if (this.nodeType === 3) return this._textContent;
      if (this.childNodes.length === 0) return this._textContent;
      return this.childNodes.map((c) => c.textContent).join('');
    }
    set textContent(v) {
      this.childNodes = [];
      this._textContent = String(v ?? '');
    }
    appendChild(child) {
      if (!child) return child;
      child.parentNode = this;
      this.childNodes.push(child);
      return child;
    }
    append(...items) {
      for (const item of items) {
        if (typeof item === 'string') {
          const t = new StubNode(3, '#text');
          t._textContent = item;
          this.appendChild(t);
        } else if (item) {
          this.appendChild(item);
        }
      }
    }
    removeChild(child) {
      const idx = this.childNodes.indexOf(child);
      if (idx >= 0) {
        this.childNodes.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }
    remove() {
      if (this.parentNode) this.parentNode.removeChild(this);
    }
    replaceChildren(...children) {
      this.childNodes = [];
      this._textContent = '';
      for (const c of children) {
        if (c && typeof c === 'object') this.appendChild(c);
      }
    }
    setAttribute(k, v) {
      this.attributes.set(k, String(v));
      if (k === 'class') this.className = String(v);
      if (k === 'id') this.id = String(v);
      if (k === 'value') this.value = String(v);
      if (k === 'type') this.type = String(v);
    }
    getAttribute(k) {
      return this.attributes.has(k) ? this.attributes.get(k) : null;
    }
    removeAttribute(k) {
      this.attributes.delete(k);
    }
    hasAttribute(k) {
      return this.attributes.has(k);
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(fn);
    }
    removeEventListener(type, fn) {
      const list = this.listeners.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    }
    dispatchEvent(evt) {
      const list = this.listeners.get(evt.type) || [];
      for (const fn of [...list]) fn.call(this, evt);
      return true;
    }
    getBoundingClientRect() {
      return {
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        right: this.clientWidth,
        bottom: this.clientHeight,
        width: this.clientWidth,
        height: this.clientHeight,
      };
    }
    querySelectorAll() { return []; }
    querySelector() { return null; }
    click() { this.dispatchEvent({ type: 'click', target: this, preventDefault() {} }); }
    focus() {}
    select() {}
    getContext(kind) {
      if (kind !== '2d') return null;
      const makeGrad = () => ({ addColorStop() {} });
      return {
        fillStyle: '#000',
        strokeStyle: '#000',
        lineWidth: 1,
        lineCap: 'butt',
        lineJoin: 'miter',
        font: '12px sans-serif',
        textAlign: 'left',
        textBaseline: 'alphabetic',
        globalAlpha: 1,
        globalCompositeOperation: 'source-over',
        save() {},
        restore() {},
        scale() {},
        translate() {},
        rotate() {},
        setTransform() {},
        resetTransform() {},
        clearRect() {},
        fillRect() {},
        strokeRect() {},
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        arc() {},
        ellipse() {},
        quadraticCurveTo() {},
        bezierCurveTo() {},
        roundRect() {},
        rect() {},
        fill() {},
        stroke() {},
        clip() {},
        setLineDash() {},
        measureText(str) { return { width: String(str ?? '').length * 6.5 }; },
        fillText() {},
        strokeText() {},
        createLinearGradient: makeGrad,
        createRadialGradient: makeGrad,
        createPattern: () => null,
      };
    }
  }

  class StubResizeObserver {
    constructor(cb) {
      this.cb = cb;
      this.connected = true;
      this.targets = [];
      resizeObservers.push(this);
    }
    observe(target) {
      if (this.connected) this.targets.push(target);
    }
    unobserve(target) {
      this.targets = this.targets.filter((t) => t !== target);
    }
    disconnect() {
      this.connected = false;
      this.targets = [];
    }
    trigger(width, height = 320) {
      if (!this.connected) return;
      const syncSize = (node) => {
        node.clientWidth = width;
        node.clientHeight = height;
        if (Array.isArray(node.childNodes)) node.childNodes.forEach(syncSize);
      };
      for (const target of this.targets) {
        syncSize(target);
        this.cb([{ target, contentRect: { width, height } }]);
      }
    }
  }

  class StubMutationObserver {
    constructor(cb) {
      this.cb = cb;
      this.connected = true;
      mutationObservers.push(this);
    }
    observe() {}
    disconnect() {
      this.connected = false;
    }
  }

  const docEl = new StubNode(1, 'HTML');
  docEl.setAttribute('data-theme', 'light');
  const stubDocument = {
    documentElement: docEl,
    body: new StubNode(1, 'BODY'),
    activeElement: null,
    createElement: (tag) => new StubNode(1, String(tag).toUpperCase()),
    createElementNS: (_ns, tag) => new StubNode(1, String(tag)),
    createTextNode: (text) => {
      const n = new StubNode(3, '#text');
      n._textContent = String(text ?? '');
      return n;
    },
    getElementById: () => null,
  };
  const stubWindow = {
    devicePixelRatio: 2,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    requestAnimationFrame(fn) {
      const id = nextRafId++;
      rafs.set(id, fn);
      return id;
    },
    cancelAnimationFrame(id) {
      rafs.delete(id);
    },
    setTimeout,
    clearTimeout,
  };

  return {
    StubNode,
    stubDocument,
    stubWindow,
    StubResizeObserver,
    StubMutationObserver,
    rafs,
    resizeObservers,
    mutationObservers,
    timers,
  };
}

function withDomStub(fn, initialWidth = 480) {
  const stub = createDomStub(initialWidth);
  const keys = ['Node', 'document', 'window', 'getComputedStyle', 'ResizeObserver', 'MutationObserver'];
  const saved = new Map();
  for (const k of keys) {
    saved.set(k, Object.getOwnPropertyDescriptor(globalThis, k));
  }
  try {
    Object.defineProperty(globalThis, 'Node', { value: stub.StubNode, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'document', { value: stub.stubDocument, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'window', { value: stub.stubWindow, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'getComputedStyle', { value: stub.stubWindow.getComputedStyle, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'ResizeObserver', { value: stub.StubResizeObserver, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'MutationObserver', { value: stub.StubMutationObserver, configurable: true, writable: true });
    return fn(stub);
  } finally {
    for (const k of keys) {
      const desc = saved.get(k);
      if (desc) Object.defineProperty(globalThis, k, desc);
      else delete globalThis[k];
    }
  }
}

function makeMockHelpers(stubDocument) {
  return {
    createHeader(meta, lang) {
      const hdr = stubDocument.createElement('div');
      hdr.className = 'pg-header';
      const noteText = lang === 'en' ? meta.honestNoteEn : meta.honestNoteZh;
      if (noteText) {
        const note = stubDocument.createElement('p');
        note.className = 'pg-honest-note';
        note.textContent = noteText;
        hdr.appendChild(note);
      }
      return hdr;
    },
    measureBatchUs(fn) {
      const t0 = performance.now();
      let sink = 0;
      for (let i = 0; i < 8; i += 1) sink += Number(fn(i)) || 0;
      const elapsedMs = Math.max(0.01, performance.now() - t0);
      return {
        meanUs: (elapsedMs * 1000) / 8,
        iters: 8,
        elapsedMs,
        textZh: '均值 0.50 µs/op（8× 模拟实测）',
        textEn: 'Avg 0.50 µs/op (8× mocked)',
        sink,
      };
    },
    createBenchStrip(bench) {
      const el = stubDocument.createElement('div');
      el.className = 'pg-bench-strip';
      el.textContent = bench ? bench.textZh : '';
      return el;
    },
    updateBenchStrip(stripEl, bench) {
      if (stripEl && bench) stripEl.textContent = bench.textZh;
    },
    getPalette() {
      return {
        isDark: false,
        bgPage: '#FFFFFF',
        bgSurface: '#F9F9F9',
        bgElevated: '#FFFFFF',
        bgHover: '#F3F3F3',
        bgSelected: '#EEEFEF',
        bgCode: '#F6F7F8',
        bgAmberSoft: '#FBF3E7',
        bgDangerSoft: '#FDF2F2',
        lineHairline: '#E5E7EB',
        lineSubtle: 'rgba(17, 19, 21, 0.08)',
        lineStrong: '#C9CBCD',
        textHeading: '#111315',
        textBody: '#3A3D42',
        textMuted: '#525866',
        ctaBg: '#111315',
        ctaInk: '#FFFFFF',
        accentAmber: '#9A4306',
        accentAmberBar: '#B45309',
        accentDanger: '#A33131',
        barPure: '#111315',
        barCpu: '#646669',
        barMps: '#7D8085',
        barCloud: '#B45309',
        barTrack: '#EFEFEF',
      };
    },
    sanitizeNumber(value, fallback = 0, min = -1e9, max = 1e9) {
      if (
        value === null ||
        value === undefined ||
        typeof value === 'boolean' ||
        (typeof value === 'string' && value.trim() === '')
      ) {
        return fallback === 0 ? 0 : fallback;
      }
      const n = Number(value);
      if (!Number.isFinite(n)) return fallback === 0 ? 0 : fallback;
      const clamped = Math.min(max, Math.max(min, n));
      return clamped === 0 ? 0 : clamped;
    },
  };
}

// =========================================================================
// Main Execution
// =========================================================================

async function main() {
  const jsSource = fs.readFileSync(ASSET_JS_PATH, 'utf8');
  const cssSource = fs.readFileSync(ASSET_CSS_PATH, 'utf8');

  let mod = null;
  await runAsyncTest('import', 'Node ESM dynamic import (no top-level DOM crash)', async () => {
    mod = await import(`${pathToFileURL(ASSET_JS_PATH).href}?t=${Date.now()}`);
    assert.ok(mod && typeof mod === 'object', 'module did not load as object');
    return `exports=${Object.keys(mod).sort().join(', ')}`;
  });

  // (a) Metadata contract
  runTest('(a) meta', 'RUNNER_META contract & honest bilingual notes', () => {
    assert.ok(mod && mod.RUNNER_META, 'RUNNER_META export missing');
    const meta = mod.RUNNER_META;
    assert.equal(Object.isFrozen(meta), true, 'RUNNER_META must be frozen');
    assert.equal(meta.modelId, 'nobody-webgpu', `modelId mismatch: ${meta.modelId}`);
    assert.equal(meta.runnerId, 'parametric-asset', `runnerId mismatch: ${meta.runnerId}`);
    assert.equal(meta.goldenCount, 4, `goldenCount mismatch: ${meta.goldenCount}`);
    assert.equal(meta.isVerbatimPort, false, `isVerbatimPort mismatch: ${meta.isVerbatimPort}`);
    for (const k of ['titleZh', 'titleEn', 'portStatementZh', 'portStatementEn', 'honestNoteZh', 'honestNoteEn', 'originLang']) {
      assert.equal(typeof meta[k], 'string', `RUNNER_META.${k} must be string`);
      assert.ok(meta[k].trim().length > 0, `RUNNER_META.${k} must be non-empty`);
    }
    return `${meta.modelId}/${meta.runnerId}, golden=${meta.goldenCount}, noteZh=${meta.honestNoteZh.length}ch, noteEn=${meta.honestNoteEn.length}ch`;
  });

  runTest('(a) meta', 'PARAM_SPECS (8 axes) & DEFAULT_PARAMS frozen & valid', () => {
    assert.ok(mod && Array.isArray(mod.PARAM_SPECS), 'PARAM_SPECS must be an array');
    assert.equal(Object.isFrozen(mod.PARAM_SPECS), true, 'PARAM_SPECS must be frozen');
    assert.equal(mod.PARAM_SPECS.length, 8, `expected 8 PARAM_SPECS, got ${mod.PARAM_SPECS.length}`);
    const specMap = makeSpecMap(mod.PARAM_SPECS);
    for (const axis of EXPECTED_AXES) {
      assert.ok(specMap.has(axis), `PARAM_SPECS missing required axis "${axis}"`);
      const s = specMap.get(axis);
      assert.ok(Number.isFinite(s.min) && Number.isFinite(s.max) && s.min < s.max, `invalid bounds for ${axis}`);
      const defVal = Object.prototype.hasOwnProperty.call(s, 'default') ? s.default : s.def;
      assert.ok(Number.isFinite(defVal) && defVal >= s.min && defVal <= s.max, `invalid default/def for ${axis}`);
    }
    assert.ok(mod.DEFAULT_PARAMS && typeof mod.DEFAULT_PARAMS === 'object', 'DEFAULT_PARAMS missing');
    assert.equal(Object.isFrozen(mod.DEFAULT_PARAMS), true, 'DEFAULT_PARAMS must be frozen');
    assertParamsInBounds(mod.DEFAULT_PARAMS, mod.PARAM_SPECS, 'DEFAULT_PARAMS');
    return `axes=${EXPECTED_AXES.join(',')}`;
  });

  // (b) Determinism
  runTest('(b) determ', 'evaluateSurface & generateStandaloneHtml bit-identical across repeats', () => {
    assert.equal(typeof mod?.evaluateSurface, 'function', 'evaluateSurface export missing');
    assert.equal(typeof mod?.generateStandaloneHtml, 'function', 'generateStandaloneHtml export missing');
    const sets = [
      mod.DEFAULT_PARAMS,
      ...(Array.isArray(mod.GOLDEN_PRESETS) ? mod.GOLDEN_PRESETS.map((p) => p.params || p) : []),
    ];
    for (let i = 0; i < sets.length; i += 1) {
      const p = sets[i];
      const s1 = mod.evaluateSurface(p);
      const s2 = mod.evaluateSurface(p);
      assert.equal(typeof s1.digest, 'string', `surface[${i}].digest must be string`);
      assert.ok(s1.digest.length > 0, `surface[${i}].digest must be non-empty`);
      assert.equal(s1.digest, s2.digest, `surface[${i}].digest not deterministic`);
      assert.equal(JSON.stringify(s1), JSON.stringify(s2), `evaluateSurface[${i}] not bit-identical`);
      assertAllNumbersFiniteNoNegZero(s1, `evaluateSurface[${i}]`);

      const h1 = mod.generateStandaloneHtml(p);
      const h2 = mod.generateStandaloneHtml(p);
      assert.equal(h1, h2, `generateStandaloneHtml[${i}] not bit-identical`);
    }
    return `${sets.length} param sets x2 bit-identical`;
  });

  // (c) Semantic sensitivity
  runTest('(c) sensitivity', 'all 8 intrinsic axes alter evaluateSurface output', () => {
    assert.equal(typeof mod?.evaluateSurface, 'function', 'evaluateSurface export missing');
    assert.ok(Array.isArray(mod?.PARAM_SPECS), 'PARAM_SPECS missing');
    const specMap = makeSpecMap(mod.PARAM_SPECS);
    const base = { ...mod.DEFAULT_PARAMS };
    const baseEval = mod.evaluateSurface(base);
    const baseJson = JSON.stringify(baseEval);
    const changedDetails = [];

    for (const axis of EXPECTED_AXES) {
      const spec = specMap.get(axis);
      assert.ok(spec, `missing spec for ${axis}`);
      // Pick a test value meaningfully far from default within [min, max]
      const span = spec.max - spec.min;
      const altVal = base[axis] - spec.min > span * 0.5 ? spec.min + span * 0.15 : spec.max - span * 0.15;
      const alt = { ...base, [axis]: Number(altVal.toFixed(4)) };
      const altEval = mod.evaluateSurface(alt);
      const altJson = JSON.stringify(altEval);
      assert.notEqual(altJson, baseJson, `changing axis "${axis}" (${base[axis]} -> ${alt[axis]}) produced identical evaluateSurface output`);
      if (SENSITIVE_DIGEST_AXES.includes(axis)) {
        assert.notEqual(
          altEval.digest,
          baseEval.digest,
          `changing key axis "${axis}" (${base[axis]} -> ${alt[axis]}) produced identical digest ${altEval.digest}`
        );
      }
      changedDetails.push(`${axis}:${altEval.digest === baseEval.digest ? 'field-diff' : 'digest-diff'}`);
    }

    // Specific semantic field sanity checks
    const young = mod.evaluateSurface({ ...base, age: 12 });
    const old = mod.evaluateSurface({ ...base, age: 86 });
    assert.notEqual(JSON.stringify(young.creases), JSON.stringify(old.creases), 'age should change creases');
    const cNeg = mod.evaluateSurface({ ...base, cheekPull: -0.8 });
    const cPos = mod.evaluateSurface({ ...base, cheekPull: 0.8 });
    assert.notEqual(cNeg.anatomy?.cheekDx, cPos.anatomy?.cheekDx, 'cheekPull should change anatomy.cheekDx');
    const lLeft = mod.evaluateSurface({ ...base, lightAzimuth: -75 });
    const lRight = mod.evaluateSurface({ ...base, lightAzimuth: 75 });
    assert.notEqual(lLeft.light?.dirX, lRight.light?.dirX, 'lightAzimuth should change light.dirX');
    const pLow = mod.evaluateSurface({ ...base, poreGrain: 5 });
    const pHigh = mod.evaluateSurface({ ...base, poreGrain: 95 });
    assert.ok(
      Array.isArray(pLow.pores) && Array.isArray(pHigh.pores) && pHigh.pores.length > pLow.pores.length,
      `poreGrain should scale pore count (${pLow.pores?.length} -> ${pHigh.pores?.length})`
    );
    return changedDetails.join(', ');
  });

  runTest('(c) sensitivity', '4 GOLDEN_PRESETS are distinct & valid', () => {
    assert.ok(Array.isArray(mod?.GOLDEN_PRESETS), 'GOLDEN_PRESETS must be an array');
    assert.equal(mod.GOLDEN_PRESETS.length, 4, `expected 4 GOLDEN_PRESETS, got ${mod.GOLDEN_PRESETS.length}`);
    const digestSet = new Set();
    const paramSet = new Set();
    const labels = [];
    for (let i = 0; i < mod.GOLDEN_PRESETS.length; i += 1) {
      const preset = mod.GOLDEN_PRESETS[i];
      const p = preset.params || preset;
      assertParamsInBounds(p, mod.PARAM_SPECS, `GOLDEN_PRESETS[${i}]`);
      const ev = mod.evaluateSurface(p);
      assertAllNumbersFiniteNoNegZero(ev, `GOLDEN_PRESETS[${i}].eval`);
      assert.ok(!digestSet.has(ev.digest), `GOLDEN_PRESETS[${i}] shares duplicate digest ${ev.digest}`);
      digestSet.add(ev.digest);
      const pk = JSON.stringify(p);
      assert.ok(!paramSet.has(pk), `GOLDEN_PRESETS[${i}] shares duplicate params`);
      paramSet.add(pk);
      labels.push(`${preset.id || preset.labelEn || preset.label || i}:${ev.digest}`);
    }
    return labels.join(', ');
  });

  // (d) Extreme input clamping
  runTest('(d) clamp', 'sanitizeAssetParams & evaluateSurface clamp extreme/invalid values', () => {
    assert.equal(typeof mod?.sanitizeAssetParams, 'function', 'sanitizeAssetParams missing');
    assert.ok(Array.isArray(mod?.PARAM_SPECS), 'PARAM_SPECS missing');

    // Non-object raw inputs
    for (const raw of [null, undefined, '', 123, true, false, NaN, Infinity, []]) {
      const s = mod.sanitizeAssetParams(raw);
      assertParamsInBounds(s, mod.PARAM_SPECS, `sanitize(${String(raw)})`);
      const ev = mod.evaluateSurface(raw);
      assertParamsInBounds(ev.params, mod.PARAM_SPECS, `eval.params(${String(raw)})`);
      assertAllNumbersFiniteNoNegZero(ev, `eval(${String(raw)})`);
    }

    // All axes simultaneously set to each extreme value
    for (const bad of EXTREME_VALUES) {
      const raw = {};
      for (const axis of EXPECTED_AXES) raw[axis] = bad;
      const tag = Object.is(bad, -0) ? '-0' : String(bad);
      const s = mod.sanitizeAssetParams(raw);
      assertParamsInBounds(s, mod.PARAM_SPECS, `sanitizeAll(${tag})`);
      const ev = mod.evaluateSurface(raw);
      assertParamsInBounds(ev.params, mod.PARAM_SPECS, `evalAll.params(${tag})`);
      assertAllNumbersFiniteNoNegZero(ev, `evalAll(${tag})`);
    }

    // Individual axis clamping (including -99999 -> min, 99999 -> max)
    const specMap = makeSpecMap(mod.PARAM_SPECS);
    for (const axis of EXPECTED_AXES) {
      const spec = specMap.get(axis);
      const low = mod.sanitizeAssetParams({ [axis]: -99999 });
      const high = mod.sanitizeAssetParams({ [axis]: 99999 });
      assert.equal(low[axis], spec.min, `${axis} -99999 should clamp to min ${spec.min}, got ${low[axis]}`);
      assert.equal(high[axis], spec.max, `${axis} 99999 should clamp to max ${spec.max}, got ${high[axis]}`);
      for (const bad of EXTREME_VALUES) {
        const s = mod.sanitizeAssetParams({ [axis]: bad });
        assertParamsInBounds(s, mod.PARAM_SPECS, `sanitize[${axis}=${Object.is(bad, -0) ? '-0' : String(bad)}]`);
      }
    }

    // Also test extreme modifiers passed to evaluateSurface
    const evBadMod = mod.evaluateSurface(mod.DEFAULT_PARAMS, {
      creaseScale: NaN,
      sssBoost: Infinity,
      blanchBias: -99999,
      grainBoost: 'bad',
    });
    assertAllNumbersFiniteNoNegZero(evBadMod, 'eval(badModifiers)');
    return `${EXTREME_VALUES.length} extreme values x ${EXPECTED_AXES.length} axes clamped cleanly`;
  });

  // (e) Standalone HTML export
  runTest('(e) html', 'generateStandaloneHtml self-contained, <6144B, 0 URLs, 0 banned colors', () => {
    assert.equal(typeof mod?.generateStandaloneHtml, 'function', 'generateStandaloneHtml missing');
    const html = mod.generateStandaloneHtml(mod.DEFAULT_PARAMS);
    assert.equal(typeof html, 'string', 'HTML output must be string');
    const bytes = Buffer.byteLength(html, 'utf8');
    assert.ok(/^<!doctype html>/i.test(html.trim()), 'missing <!DOCTYPE html> declaration');
    assert.ok(/<\/html>\s*$/i.test(html.trim()), 'missing closing </html>');
    assert.ok(/<canvas\b/i.test(html), 'missing <canvas element');
    assert.ok(/<script\b/i.test(html) && /<\/script>/i.test(html), 'missing <script> block');
    assert.ok(bytes < MAX_HTML_BYTES, `HTML size ${bytes} bytes >= limit ${MAX_HTML_BYTES} bytes`);
    assert.ok(!/https?:\/\//i.test(html), 'generated HTML contains external http(s):// URL');
    const colorScan = scanColors(html, 'standalone.html');
    assert.equal(colorScan.violations.length, 0, colorScan.violations.join('; '));
    assert.ok(!/\/Users\/|\/Volumes\//.test(html), 'generated HTML contains private local path');

    // Extreme params HTML must stay finite & compact
    const htmlBad = mod.generateStandaloneHtml({ age: NaN, cheekPull: Infinity, poreGrain: 99999 });
    const badBytes = Buffer.byteLength(htmlBad, 'utf8');
    assert.ok(badBytes < MAX_HTML_BYTES, `extreme HTML size ${badBytes} bytes >= limit ${MAX_HTML_BYTES} bytes`);
    assert.ok(!/\bNaN\b|\bInfinity\b/.test(htmlBad), 'extreme HTML leaked NaN/Infinity');

    // exportStandaloneHtml non-browser contract
    if (typeof mod.exportStandaloneHtml === 'function') {
      const exp = mod.exportStandaloneHtml(mod.DEFAULT_PARAMS);
      assert.equal(exp.bytes, bytes, 'exportStandaloneHtml bytes mismatch');
      assert.equal(exp.html, html, 'exportStandaloneHtml html mismatch');
      assert.equal(typeof exp.filename, 'string', 'exportStandaloneHtml filename must be string');
      assert.equal(exp.downloaded, false, 'Node environment must report downloaded: false');
    }
    return `${bytes} B (${(bytes / 1024).toFixed(2)} KB), ${colorScan.parsedCount} colors scanned, 0 URLs`;
  });

  // (f) Security / static sandbox validation
  runTest('(f) security', 'validateUserCode & compileParamCode block malicious/loop/oversized code', () => {
    assert.equal(typeof mod?.validateUserCode, 'function', 'validateUserCode missing');
    assert.equal(typeof mod?.compileParamCode, 'function', 'compileParamCode missing');

    const badSnippets = [
      ['fetch', 'fetch("https://evil.example")'],
      ['XMLHttpRequest', 'const x = new XMLHttpRequest();'],
      ['WebSocket', 'new WebSocket("wss://evil.example")'],
      ['importScripts', 'importScripts("evil.js");'],
      ['eval', 'eval("1+1")'],
      ['new Function', 'new Function("return 1")()'],
      ['document.cookie', 'const c = document.cookie;'],
      ['window.location', 'window.location = "https://x"'],
      ['globalThis', 'globalThis.pwned = true;'],
      ['while(true){}', 'while(true){}'],
      ['while (1) {}', 'while (1) {}'],
      ['for(;;){}', 'for(;;){}'],
      ['do{}while(true)', 'do { let a = 1; } while (true);'],
      ['regex-quote globalThis.fetch', "const ASSET_PARAMS = { age: 40 }; const r = /'/; globalThis.fetch('https://evil.example');"],
      ['regex-dquote eval', 'const ASSET_PARAMS = { age: 40 }; const r = /"/; eval("1");'],
      ['regex-backtick fetch', 'const ASSET_PARAMS = { age: 40 }; const r = /`/; fetch(1);'],
      ['regex-if-stmt', "const ASSET_PARAMS = { age: 40 }; if (true) /'/; globalThis.fetch(1);"],
      ['regex-charclass-quote', "const ASSET_PARAMS = { age: 40 }; const r = /['/]/; fetch(1);"],
      ['regex-div-then-quote', "const ASSET_PARAMS = { age: 40 }; const a = 4 / 2; const r = /'/; fetch(1);"],
      ['regex-return-quote', "const ASSET_PARAMS = { age: 40 }; function f() { return /'/; } globalThis.fetch(1);"],
      ['regex-block-quote', "const ASSET_PARAMS = { age: 40 }; { const a = 1; } /'/; globalThis.fetch(1);"],
      ['regex-func-quote', "const ASSET_PARAMS = { age: 40 }; function f(){} /'/; globalThis.fetch(1);"],
      ['nested-template-fetch', 'const ASSET_PARAMS = { age: 40 }; const s = `${`${fetch(1)}`}`;'],
      ['unclosed-single-quote', "const ASSET_PARAMS = { age: 40 }; const s = '"],
      ['unclosed-regex', 'const ASSET_PARAMS = { age: 40 }; const r = /abc'],
      ['unclosed-block-comment', 'const ASSET_PARAMS = { age: 40 }; /* unclosed'],
      ['unclosed-template', 'const ASSET_PARAMS = { age: 40 }; const s = `abc'],
      ['escaped-backslash-quote', "const ASSET_PARAMS = { age: 40 }; const s = '\\\\'; fetch(1);"],
      ['comment-cr-new-function', "const ASSET_PARAMS = { age: 40 }; // hi\rnew Function('return globalThis')();"],
      ['comment-ls-fetch', "const ASSET_PARAMS = { age: 40 }; // hi\u2028fetch(1);"],
      ['comment-ps-loop', "const ASSET_PARAMS = { age: 40 }; // hi\u2029while(true){}"],
      ['regex-ls-unterminated', 'const ASSET_PARAMS = { age: 40 }; const r = /a\u2028b/;'],
      ['regex-ps-unterminated', 'const ASSET_PARAMS = { age: 40 }; const r = /a\u2029b/;'],
      ['quoted-cr-unterminated', "const ASSET_PARAMS = { age: 40 }; const s = 'a\rb';"],
      ['quoted-lf-unterminated', "const ASSET_PARAMS = { age: 40 }; const s = 'a\nb';"],
      ['oversized', `const ASSET_PARAMS = { age: 40 }; // ${'x'.repeat(MAX_CODE_CHARS + 100)}`],
    ];

    for (const [label, snippet] of badSnippets) {
      const v = mod.validateUserCode(snippet);
      assert.equal(v.ok, false, `validateUserCode should REJECT "${label}"`);
      assert.ok(
        (Array.isArray(v.errors) && v.errors.length > 0) || Boolean(v.reason),
        `validateUserCode("${label}") should return error details`
      );
      const c = mod.compileParamCode(snippet);
      assert.equal(c.ok, false, `compileParamCode should REJECT "${label}"`);
    }

    // Non-string input
    for (const bad of [null, undefined, 123, {}]) {
      assert.equal(mod.validateUserCode(bad).ok, false, `validateUserCode should reject ${typeof bad}`);
      assert.equal(mod.compileParamCode(bad).ok, false, `compileParamCode should reject ${typeof bad}`);
    }

    return `rejected all ${badSnippets.length} attack/loop/oversize cases + 4 non-strings`;
  });

  runTest('(f) security', 'formatAssetCode valid & compileParamCode accepts modified params/modifiers', () => {
    assert.equal(typeof mod?.formatAssetCode, 'function', 'formatAssetCode missing');
    assert.equal(typeof mod?.compileParamCode, 'function', 'compileParamCode missing');

    const defaultCode = mod.formatAssetCode(mod.DEFAULT_PARAMS);
    assert.equal(typeof defaultCode, 'string', 'formatAssetCode must return string');
    assert.ok(defaultCode.includes('ASSET_PARAMS'), 'formatted code should declare ASSET_PARAMS');
    const codeBytes = Buffer.byteLength(defaultCode, 'utf8');
    assert.ok(codeBytes <= 2048, `formatted code unexpectedly large: ${codeBytes} B`);

    const vOk = mod.validateUserCode(defaultCode);
    assert.equal(vOk.ok, true, `validateUserCode rejected default code: ${JSON.stringify(vOk)}`);
    const cOk = mod.compileParamCode(defaultCode);
    assert.equal(cOk.ok, true, `compileParamCode rejected default code: ${JSON.stringify(cOk)}`);
    assertParamsInBounds(cOk.params, mod.PARAM_SPECS, 'compiled(default)');

    // Custom modified params + modifiers + out-of-range clamp check
    const customCode = [
      'const ASSET_PARAMS = {',
      '  age: 72,',
      '  faceRatio: 1.12,',
      '  eyeSpacing: 0.94,',
      '  cheekPull: 0.65,',
      '  sssWarmth: 0.78,',
      '  lightAzimuth: -45,',
      '  poreGrain: 88,',
      '  wireOpacity: 0.5,',
      '};',
      'const creaseScale = 1.25;',
      'const sssBoost = 1.1;',
      'const blanchBias = 0.2;',
      'const grainBoost = 1.3;',
      'function evaluateSurface(p) {',
      '  return { age: p.age, cheekPull: p.cheekPull };',
      '}',
    ].join('\n');
    const cCustom = mod.compileParamCode(customCode);
    assert.equal(cCustom.ok, true, `compileParamCode rejected valid custom code: ${JSON.stringify(cCustom)}`);
    assertParamsInBounds(cCustom.params, mod.PARAM_SPECS, 'compiled(custom)');
    assert.equal(cCustom.params.age, 72, `custom age mismatch: ${cCustom.params.age}`);
    assert.equal(cCustom.params.lightAzimuth, -45, `custom lightAzimuth mismatch: ${cCustom.params.lightAzimuth}`);
    if (cCustom.modifiers) {
      assertAllNumbersFiniteNoNegZero(cCustom.modifiers, 'compiled(custom).modifiers');
    }

    // Out-of-range clamping inside valid code
    const clampedCode = 'const ASSET_PARAMS = { age: 9999, poreGrain: -50, cheekPull: 12 };';
    const cClamp = mod.compileParamCode(clampedCode);
    assert.equal(cClamp.ok, true, `compileParamCode should sanitize out-of-range numeric literals: ${JSON.stringify(cClamp)}`);
    assertParamsInBounds(cClamp.params, mod.PARAM_SPECS, 'compiled(clamped)');

    // Benign positives: division expressions, comments mentioning forbidden ids, strings containing while(true), simple regex
    const benignCases = [
      ['division', 'const ASSET_PARAMS = { age: 40 }; const x = 10 / 2 / 5;'],
      ['comment', 'const ASSET_PARAMS = { age: 40 }; // fetch is blocked\n/* globalThis.eval */'],
      ['comment-cr', 'const ASSET_PARAMS = { age: 40 }; // benign\rconst ok = 1;'],
      ['string-loop', "const ASSET_PARAMS = { age: 40 }; const note = 'while(true)';"],
      ['string-es2019-ls-ps', "const ASSET_PARAMS = { age: 40 }; const note = 'a\u2028b\u2029c';"],
      ['multiline-template', 'const ASSET_PARAMS = { age: 40 }; const note = `line1\nline2\rline3`;'],
      ['benign-regex', 'const ASSET_PARAMS = { age: 40 }; const re = /^[a-z]+$/i;'],
    ];
    for (const [label, snippet] of benignCases) {
      assert.equal(mod.validateUserCode(snippet).ok, true, `validateUserCode should allow benign "${label}"`);
      assert.equal(mod.compileParamCode(snippet).ok, true, `compileParamCode should allow benign "${label}"`);
    }
    return `defaultCode=${codeBytes} B, custom+clamped+${benignCases.length} benign ok`;
  });

  runTest('(f) security', 'parametric-asset.js Worker sandbox, 50ms kill-switch, 0 raw innerHTML/eval/Function', () => {
    const codeNoComments = stripJsOrCssCommentsPreserveLines(jsSource);
    const hasNewWorker = /\bnew\s+Worker\s*\(/.test(codeNoComments);
    assert.ok(hasNewWorker, 'parametric-asset.js missing `new Worker(`');
    const hasTerminate = /\bworker\.terminate\s*\(/.test(codeNoComments);
    assert.ok(hasTerminate, 'parametric-asset.js missing `worker.terminate()`');
    const has50ms =
      /setTimeout\s*\([\s\S]{0,400}?,\s*50\s*\)/.test(codeNoComments) ||
      /(?:TIMEOUT|KILL|LIMIT|WORKER)[A-Z0-9_]*\s*=\s*50\b/.test(codeNoComments);
    assert.ok(has50ms, 'parametric-asset.js missing 50ms Worker kill-switch timeout');
    assert.ok(/\bURL\.createObjectURL\s*\(/.test(codeNoComments), 'parametric-asset.js missing URL.createObjectURL');
    assert.ok(/\bURL\.revokeObjectURL\s*\(/.test(codeNoComments), 'parametric-asset.js missing URL.revokeObjectURL');

    const badPatterns = [
      ['innerHTML', /\.\s*innerHTML\b/g],
      ['outerHTML', /\.\s*outerHTML\b/g],
      ['document.write', /\bdocument\.write\s*\(/g],
      ['eval(', /\beval\s*\(/g],
      ['new Function(', /\bnew\s+Function\s*\(/g],
      ['innerHTML=', /\binnerHTML\s*[+=]/g],
    ];
    const hits = [];
    for (const [label, re] of badPatterns) {
      let m;
      while ((m = re.exec(codeNoComments)) !== null) {
        hits.push(`parametric-asset.js:${lineNumberAt(codeNoComments, m.index)} forbidden ${label}`);
      }
    }
    assert.equal(hits.length, 0, hits.join('; '));
    return 'new Worker + terminate + 50ms timeout + revokeObjectURL ok, 0 innerHTML/eval/Function';
  });

  // (g) Static color, hygiene, LOC, CSS scoping & mount/cleanup
  runTest('(g) hygiene', 'parametric-asset.js LOC < 600, 0 banned/green colors, 0 private paths, 0 CDN links', () => {
    const lines = jsSource.split(/\r?\n/);
    const loc = jsSource.endsWith('\n') ? lines.length - 1 : lines.length;
    assert.ok(loc > 0 && loc < MAX_JS_LOC, `parametric-asset.js LOC=${loc} (must be < ${MAX_JS_LOC})`);

    const colorScan = scanColors(jsSource, 'parametric-asset.js', { stripComments: true });
    assert.equal(colorScan.violations.length, 0, colorScan.violations.join('; '));

    const privateHits = [];
    const pathRe = /\/(?:Users|Volumes)\//g;
    let pm;
    while ((pm = pathRe.exec(jsSource)) !== null) {
      privateHits.push(`parametric-asset.js:${lineNumberAt(jsSource, pm.index)} private path`);
    }
    assert.equal(privateHits.length, 0, privateHits.join('; '));

    const cdnHits = [];
    const cdnRe = /(?:<link\b|@import\b|url\(\s*['"]?https?:\/\/|fetch\(\s*['"]?https?:\/\/|https?:\/\/)/gi;
    const jsCodeNoComments = stripJsOrCssCommentsPreserveLines(jsSource);
    let cm;
    while ((cm = cdnRe.exec(jsCodeNoComments)) !== null) {
      cdnHits.push(`parametric-asset.js:${lineNumberAt(jsCodeNoComments, cm.index)} external/CDN token "${cm[0]}"`);
    }
    assert.equal(cdnHits.length, 0, cdnHits.join('; '));

    return `LOC=${loc}/${MAX_JS_LOC}, ${colorScan.parsedCount} colors scanned, 0 private paths, 0 URLs`;
  });

  runTest('(g) hygiene', 'pg-asset.css scoped to .pga-*, 0 banned/green colors, 0 private paths, 0 CDN/!important', () => {
    const lines = cssSource.split(/\r?\n/);
    const loc = cssSource.endsWith('\n') ? lines.length - 1 : lines.length;
    assert.ok(loc > 10, `pg-asset.css looks empty/stub (${loc} lines)`);

    const colorScan = scanColors(cssSource, 'pg-asset.css', { stripComments: true });
    assert.equal(colorScan.violations.length, 0, colorScan.violations.join('; '));

    const privateHits = [];
    const pathRe = /\/(?:Users|Volumes)\//g;
    let pm;
    while ((pm = pathRe.exec(cssSource)) !== null) {
      privateHits.push(`pg-asset.css:${lineNumberAt(cssSource, pm.index)} private path`);
    }
    assert.equal(privateHits.length, 0, privateHits.join('; '));

    const cssNoComments = stripCssCommentsPreserveLines(cssSource);
    const cdnHits = [];
    const cdnRe = /(?:@import\b|url\(\s*['"]?https?:\/\/|https?:\/\/)/gi;
    let cm;
    while ((cm = cdnRe.exec(cssNoComments)) !== null) {
      cdnHits.push(`pg-asset.css:${lineNumberAt(cssNoComments, cm.index)} external/CDN token "${cm[0]}"`);
    }
    assert.equal(cdnHits.length, 0, cdnHits.join('; '));

    const importantHits = [];
    const impRe = /!important\b/gi;
    let im;
    while ((im = impRe.exec(cssNoComments)) !== null) {
      importantHits.push(`pg-asset.css:${lineNumberAt(cssNoComments, im.index)} !important`);
    }
    assert.equal(importantHits.length, 0, importantHits.join('; '));

    const scopeViolations = checkCssScoping(cssSource, 'pg-asset.css');
    assert.equal(scopeViolations.length, 0, scopeViolations.join('; '));

    return `LOC=${loc}, ${colorScan.parsedCount} colors scanned, all selectors .pga-*, 0 URLs/!important`;
  });

  runTest('(g) mount', 'mount() exported, standalone & host mount + ResizeObserver + idempotent cleanup()', () => {
    assert.equal(typeof mod?.mount, 'function', 'mount export must be a function');
    return withDomStub((stub) => {
      // 1. Standalone mount (no ctx.helpers)
      const c1 = stub.stubDocument.createElement('div');
      const cleanup1 = mod.mount(c1, { lang: 'zh', theme: 'light' });
      assert.equal(typeof cleanup1, 'function', 'standalone mount must return cleanup function');
      assert.ok(c1.childNodes.length > 0, 'standalone mount rendered empty container');
      for (const ro of stub.resizeObservers) {
        ro.trigger(480, 360);
        ro.trigger(320, 260);
      }
      cleanup1();
      cleanup1(); // idempotent double cleanup
      assert.equal(c1.childNodes.length, 0, 'standalone cleanup must clear shellEl');
      assert.ok(
        stub.resizeObservers.every((ro) => !ro.connected),
        'standalone cleanup left active ResizeObserver'
      );
      assert.equal(stub.rafs.size, 0, `standalone cleanup left ${stub.rafs.size} active rAF(s)`);

      // 2. Host mount (with ctx.helpers)
      stub.resizeObservers.length = 0;
      stub.mutationObservers.length = 0;
      const c2 = stub.stubDocument.createElement('div');
      const cleanup2 = mod.mount(c2, {
        lang: 'en',
        theme: 'light',
        helpers: makeMockHelpers(stub.stubDocument),
      });
      assert.equal(typeof cleanup2, 'function', 'host mount must return cleanup function');
      assert.ok(c2.childNodes.length > 0, 'host mount rendered empty container');
      for (const ro of stub.resizeObservers) ro.trigger(600, 400);
      cleanup2();
      cleanup2();
      assert.equal(c2.childNodes.length, 0, 'host cleanup must clear shellEl');
      assert.ok(
        stub.resizeObservers.every((ro) => !ro.connected),
        'host cleanup left active ResizeObserver'
      );
      assert.equal(stub.rafs.size, 0, `host cleanup left ${stub.rafs.size} active rAF(s)`);
      return 'standalone+host ok, RO trigger @480/320/600, double cleanup idempotent';
    }, 480);
  });

  await runAsyncTest('(g) mount', 'mount() Worker 50ms timeout calls worker.terminate() & rolls back', async () => {
    assert.equal(typeof mod?.mount, 'function', 'mount export must be a function');
    const savedWorker = globalThis.Worker;
    const savedBlob = globalThis.Blob;
    const savedURL = globalThis.URL;
    let terminatedCount = 0;
    let createdCount = 0;
    let revokedUrls = 0;
    let capturedBlobSrc = '';

    class HangingWorker {
      constructor() { createdCount += 1; this.onmessage = null; this.onerror = null; }
      postMessage() { /* intentionally never responds to trigger 50ms kill-switch */ }
      terminate() { terminatedCount += 1; }
    }
    class MockBlob {
      constructor(parts) { capturedBlobSrc = parts.join(''); }
    }
    const stubURL = {
      createObjectURL: () => 'blob:mock-pga-worker',
      revokeObjectURL: () => { revokedUrls += 1; },
    };

    try {
      Object.defineProperty(globalThis, 'Worker', { value: HangingWorker, configurable: true, writable: true });
      Object.defineProperty(globalThis, 'Blob', { value: MockBlob, configurable: true, writable: true });
      Object.defineProperty(globalThis, 'URL', { value: stubURL, configurable: true, writable: true });

      const stub = createDomStub(480);
      const savedDoc = globalThis.document;
      const savedWin = globalThis.window;
      const savedRO = globalThis.ResizeObserver;
      const savedNode = globalThis.Node;
      try {
        Object.defineProperty(globalThis, 'Node', { value: stub.StubNode, configurable: true, writable: true });
        Object.defineProperty(globalThis, 'document', { value: stub.stubDocument, configurable: true, writable: true });
        Object.defineProperty(globalThis, 'window', { value: stub.stubWindow, configurable: true, writable: true });
        Object.defineProperty(globalThis, 'ResizeObserver', { value: stub.StubResizeObserver, configurable: true, writable: true });

        const c = stub.stubDocument.createElement('div');
        const cleanup = mod.mount(c, { lang: 'en', theme: 'light' });
        const findByClass = (node, cls) => {
          if (node.className && node.className.split(/\s+/).includes(cls)) return node;
          for (const ch of node.childNodes || []) {
            const hit = findByClass(ch, cls);
            if (hit) return hit;
          }
          return null;
        };
        const findRunBtn = (node) => {
          if (node.tagName === 'BUTTON' && node.textContent === 'Run Edited Code') return node;
          for (const ch of node.childNodes || []) {
            const hit = findRunBtn(ch);
            if (hit) return hit;
          }
          return null;
        };
        const runBtn = findRunBtn(c);
        const statusEl = findByClass(c, 'pga-status');
        assert.ok(runBtn, 'Run Edited Code button not found');
        runBtn.click();
        await new Promise((r) => setTimeout(r, 90));
        assert.equal(createdCount, 1, `expected 1 Worker created, got ${createdCount}`);
        assert.equal(terminatedCount, 1, `expected exact 1 worker.terminate() on 50ms timeout, got ${terminatedCount}`);
        assert.equal(revokedUrls, 1, `expected exact 1 URL.revokeObjectURL on timeout, got ${revokedUrls}`);
        assert.ok(
          statusEl && /timeout/i.test(statusEl.textContent),
          `expected timeout rollback status message, got "${statusEl ? statusEl.textContent : 'missing'}"`
        );

        // Verify captured runtime workerSrc wrapper parses cleanly & shadows all required globals
        assert.match(capturedBlobSrc, /const\s+_post\s*=\s*postMessage\s*;/, 'workerSrc must capture `const _post = postMessage;`');
        const requiredShadows = [
          'globalThis', 'self', 'window', 'fetch', 'XMLHttpRequest', 'WebSocket',
          'importScripts', 'localStorage', 'sessionStorage', 'indexedDB',
          'navigator', 'location', 'Worker', 'SharedWorker', 'postMessage',
        ];
        const fnParamMatch = capturedBlobSrc.match(/\(function\(([^)]*)\)\{/);
        assert.ok(fnParamMatch, 'workerSrc missing shadowed inner function parameter list');
        const paramNames = fnParamMatch[1].split(',').map((s) => s.trim()).filter(Boolean);
        for (const g of requiredShadows) {
          assert.ok(paramNames.includes(g), `workerSrc does not shadow "${g}"`);
        }
        // Parse & run captured workerSrc cleanly in an isolated VM context (zero SyntaxError)
        let vmMsg = null;
        const vmCtx = vm.createContext({
          postMessage: (m) => { vmMsg = m; },
          fetch: () => 'REAL_FETCH',
          window: {},
          self: {},
        });
        vm.runInContext(capturedBlobSrc, vmCtx);
        vmCtx.onmessage();
        assert.ok(vmMsg && vmMsg.ok === true && vmMsg.rawParams, `workerSrc VM execution failed: ${JSON.stringify(vmMsg)}`);
        // Execute exact inner parameter signature directly to confirm all 15 shadows evaluate to undefined
        const shadowCheck = vm.runInContext(
          `(function(${fnParamMatch[1]}){return [${requiredShadows.map((g) => `typeof ${g}`).join(',')}];})()`,
          vm.createContext({ fetch: () => 1, window: {}, self: {}, postMessage: () => {} })
        );
        assert.ok(
          shadowCheck.every((t) => t === 'undefined'),
          `unshadowed globals in workerSrc: ${requiredShadows.filter((_, i) => shadowCheck[i] !== 'undefined').join(', ')}`
        );
        cleanup();
      } finally {
        if (savedNode !== undefined) globalThis.Node = savedNode; else delete globalThis.Node;
        if (savedDoc !== undefined) globalThis.document = savedDoc; else delete globalThis.document;
        if (savedWin !== undefined) globalThis.window = savedWin; else delete globalThis.window;
        if (savedRO !== undefined) globalThis.ResizeObserver = savedRO; else delete globalThis.ResizeObserver;
      }
    } finally {
      if (savedWorker !== undefined) Object.defineProperty(globalThis, 'Worker', { value: savedWorker, configurable: true, writable: true }); else delete globalThis.Worker;
      if (savedBlob !== undefined) Object.defineProperty(globalThis, 'Blob', { value: savedBlob, configurable: true, writable: true }); else delete globalThis.Blob;
      if (savedURL !== undefined) Object.defineProperty(globalThis, 'URL', { value: savedURL, configurable: true, writable: true }); else delete globalThis.URL;
    }
    return `worker created=${createdCount}, terminated=${terminatedCount}, revoked=${revokedUrls}, 15/15 shadows undefined`;
  });

  // Summary report
  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;

  console.log('\nCodeModels v4 — S5 Parametric Asset Playground QA Report');
  console.log('='.repeat(96));
  console.log(
    `${'STATUS'.padEnd(6)} | ${'SECTION'.padEnd(15)} | ${'TEST'.padEnd(46)} | ${'MS'.padStart(6)} | DETAIL`
  );
  console.log('-'.repeat(96));
  for (const r of results) {
    const shortDetail = r.detail.replace(/\s+/g, ' ').slice(0, 80);
    console.log(
      `${r.status.padEnd(6)} | ${r.section.padEnd(15)} | ${r.name.padEnd(46)} | ${r.ms.toFixed(2).padStart(6)} | ${shortDetail}`
    );
  }
  console.log('='.repeat(96));
  console.log(`TOTAL: ${results.length}  PASS: ${passed}  FAIL: ${failed}`);

  if (failed > 0) {
    console.error('\nFAILURES:');
    for (const r of results.filter((x) => x.status === 'FAIL')) {
      console.error(`\n[${r.section}] ${r.name}\n${r.detail}`);
    }
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
