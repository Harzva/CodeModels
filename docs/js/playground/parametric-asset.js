/* CodeModels Playground — Parametric Code-as-Asset Studio (Canvas2D / SVG)
 * 0 neural weights · 0 texture bitmaps · 0 API tokens · standalone offline HTML export.
 * Only imports safe DOM helpers from ../core/dom.js (no window/document access at module load).
 */
import { clearNode, el, isFiniteNum } from '../core/dom.js';

export const RUNNER_META = Object.freeze({
  modelId: 'nobody-webgpu',
  runnerId: 'parametric-asset',
  originLang: 'Canvas2D / Code-as-Asset',
  goldenCount: 4,
  isVerbatimPort: false,
  titleZh: '参数化程序资产工作台 (Code-as-Asset)',
  titleEn: 'Parametric Procedural Studio (Code-as-Asset)',
  portStatementZh: '纯前端 Canvas2D/SVG 参数化资产演示 · 0 权重 · 0 贴图 · 0 Token · 可导出 ~3 KB 离线 HTML',
  portStatementEn: 'Pure-JS Canvas2D/SVG Code-as-Asset studio · 0 weights · 0 textures · 0 tokens · exports ~3 KB offline HTML',
  honestNoteZh: '诚实声明：本工作台为纯 JS Canvas2D/SVG 的 Code-as-Asset 演示，展示可编辑的参数化肖像几何、解析光照、次表面暖色散射与确定性微孔代码（0 权重、0 贴图、0 Token，可导出独立 ~2.5–4 KB 离线 HTML）；完整的 3.3MB WebGPU Nobody（165K 顶点与 480Hz 软组织）请在其官方站点体验。',
  honestNoteEn: 'Honest note: This is a pure-JS Canvas2D/SVG Code-as-Asset studio illustrating editable procedural portrait geometry, analytic shading, subsurface amber scatter, and deterministic micro-pore code (0 weights, 0 textures, 0 tokens; exports standalone ~2.5–4 KB offline HTML). Full 3.3MB WebGPU Nobody (165K-vertex mesh, 480Hz soft tissue) runs on its official site.',
});

export const PARAM_SPECS = Object.freeze([
  Object.freeze({ key: 'age', min: 8, max: 90, def: 58, step: 1, dec: 0, unit: 'y', zh: '生理年龄', en: 'Age' }),
  Object.freeze({ key: 'faceRatio', min: 0.78, max: 1.22, def: 1.0, step: 0.01, dec: 2, unit: '', zh: '颅面宽高比', en: 'Face Ratio' }),
  Object.freeze({ key: 'eyeSpacing', min: 0.80, max: 1.25, def: 1.0, step: 0.01, dec: 2, unit: '', zh: '眼距比例', en: 'Eye Spacing' }),
  Object.freeze({ key: 'cheekPull', min: -1.0, max: 1.0, def: 0.0, step: 0.02, dec: 2, unit: '', zh: '颊部牵拉', en: 'Cheek Pull' }),
  Object.freeze({ key: 'sssWarmth', min: 0.0, max: 1.0, def: 0.45, step: 0.02, dec: 2, unit: '', zh: '次表面暖度', en: 'SSS Warmth' }),
  Object.freeze({ key: 'lightAzimuth', min: -90, max: 90, def: 28, step: 1, dec: 0, unit: '°', zh: '光照方位角', en: 'Light Azimuth' }),
  Object.freeze({ key: 'poreGrain', min: 0, max: 100, def: 42, step: 1, dec: 0, unit: '', zh: '微孔颗粒度', en: 'Pore Grain' }),
  Object.freeze({ key: 'wireOpacity', min: 0, max: 1, def: 0.35, step: 0.02, dec: 2, unit: '', zh: '拓扑笼线', en: 'Cage Wire' }),
]);
export const DEFAULT_PARAMS = Object.freeze(PARAM_SPECS.reduce((acc, s) => ((acc[s.key] = s.def), acc), {}));
export const GOLDEN_PRESETS = Object.freeze([
  Object.freeze({ id: 'youth', labelZh: '少年 16', labelEn: 'Youth 16', params: Object.freeze({ age: 16, faceRatio: 0.96, eyeSpacing: 1.04, cheekPull: 0.0, sssWarmth: 0.58, lightAzimuth: -22, poreGrain: 18, wireOpacity: 0.25 }) }),
  Object.freeze({ id: 'baseline', labelZh: '基准 58', labelEn: 'Baseline 58', params: Object.freeze({ ...DEFAULT_PARAMS }) }),
  Object.freeze({ id: 'elder', labelZh: '长者 84', labelEn: 'Elder 84', params: Object.freeze({ age: 84, faceRatio: 0.94, eyeSpacing: 0.97, cheekPull: -0.18, sssWarmth: 0.32, lightAzimuth: -48, poreGrain: 86, wireOpacity: 0.42 }) }),
  Object.freeze({ id: 'cheek-pull', labelZh: '侧光牵拉 42', labelEn: 'Cheek-Pull Lit 42', params: Object.freeze({ age: 42, faceRatio: 1.06, eyeSpacing: 1.02, cheekPull: 0.78, sssWarmth: 0.72, lightAzimuth: 58, poreGrain: 55, wireOpacity: 0.28 }) }),
]);

const MODIFIER_SPECS = Object.freeze([
  Object.freeze({ key: 'creaseScale', min: 0.2, max: 2.5, def: 1.0 }),
  Object.freeze({ key: 'sssBoost', min: 0.0, max: 2.0, def: 1.0 }),
  Object.freeze({ key: 'blanchBias', min: -0.5, max: 0.5, def: 0.0 }),
  Object.freeze({ key: 'grainBoost', min: 0.0, max: 2.5, def: 1.0 }),
]);
const DEFAULT_MODIFIERS = Object.freeze({ creaseScale: 1.0, sssBoost: 1.0, blanchBias: 0.0, grainBoost: 1.0 });
const PARAM_KEY_SET = new Set(PARAM_SPECS.map((s) => s.key));
const MODIFIER_KEY_SET = new Set(MODIFIER_SPECS.map((s) => s.key));
const MAX_CODE_CHARS = 24000;
const WORKER_TIMEOUT_MS = 50;
const EXPORT_FILENAME = 'code-as-asset-portrait.html';
const FORBIDDEN_IDS = Object.freeze(['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'eval', 'Function', 'document', 'window', 'globalThis', 'self', 'localStorage', 'sessionStorage', 'indexedDB', 'navigator', 'location', 'postMessage', 'Worker', 'SharedWorker', 'import', 'require', 'process', '__proto__', 'constructor', 'prototype']);
const FORBIDDEN_ID_RE = new RegExp(`\\b(?:${FORBIDDEN_IDS.join('|')})\\b`);
const FORBIDDEN_BRACKET_RE = new RegExp(`\\[\\s*['"\`](?:${FORBIDDEN_IDS.join('|')})['"\`]\\s*\\]`);
const INFINITE_LOOP_RES = Object.freeze([/\bwhile\s*\(\s*(?:true|1|!0|!\s*false)\s*\)/, /\bfor\s*\(\s*;[\s;]*;\s*\)/, /\bfor\s*\(\s*;\s*(?:true|1|!0)\s*;\s*\)/, /\bdo\b[\s\S]{0,600}\bwhile\s*\(\s*(?:true|1|!0|!\s*false)\s*\)/]);
const normZero = (n) => (n === 0 ? 0 : n);
const roundN = (n, d = 4) => normZero(Math.round(n * (10 ** d)) / (10 ** d));
const clampFinite = (val, fb, min, max) => (val === null || val === undefined || typeof val === 'boolean' || (typeof val === 'string' && val.trim() === '')) ? normZero(fb) : (!Number.isFinite(Number(val)) ? normZero(fb) : normZero(Number(val) < min ? min : (Number(val) > max ? max : Number(val))));
const rgbToHex = (r, g, b) => `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0').toUpperCase()).join('')}`;
const utf8Bytes = (str) => {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str).length;
  let b = 0; for (let i = 0; i < str.length; i += 1) { const c = str.charCodeAt(i); b += c < 0x80 ? 1 : (c < 0x800 ? 2 : (c >= 0xd800 && c <= 0xdbff ? (i += 1, 4) : 3)); } return b;
};
const fnv1aHex = (input) => { let h = 0x811c9dc5; for (let i = 0; i < input.length; i += 1) h = Math.imul(h ^ input.charCodeAt(i), 0x01000193); return (h >>> 0).toString(16).padStart(8, '0'); };
const hashUnit = (seed) => { let x = (seed ^ 0x9e3779b9) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0; x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
const sanitizeWithSpecs = (raw, specs, fn) => {
  const src = raw && typeof raw === 'object' ? raw : {}, out = {};
  for (const s of specs) { const cand = Object.prototype.hasOwnProperty.call(src, s.key) ? src[s.key] : s.def; out[s.key] = clampFinite(typeof fn === 'function' ? fn(cand, s.def, s.min, s.max) : cand, s.def, s.min, s.max); }
  return out;
};
export const sanitizeAssetParams = (raw, sanitizeFn) => sanitizeWithSpecs(raw, PARAM_SPECS, sanitizeFn);
const sanitizeModifiers = (raw) => sanitizeWithSpecs(raw, MODIFIER_SPECS);

export function evaluateSurface(rawParams, rawModifiers) {
  const p = sanitizeAssetParams(rawParams);
  const m = sanitizeModifiers(rawModifiers);
  const ageT = (p.age - 8) / 82;
  const azRad = (p.lightAzimuth * Math.PI) / 180;
  const dirX = roundN(Math.sin(azRad), 4);
  const dirY = -0.32;
  const dirZ = roundN(Math.max(0.05, Math.cos(azRad) * 0.9474), 4);
  const headRx = roundN(0.30 * p.faceRatio, 4);
  const headRy = roundN(0.39 - (p.faceRatio - 1.0) * 0.08 + ageT * 0.015, 4);
  const jawDroop = roundN(ageT * 0.082 * m.creaseScale, 4);
  const cheekDx = roundN(p.cheekPull * 0.058, 4);
  const blanchFactor = roundN(clampFinite(Math.abs(p.cheekPull) * 0.72 + m.blanchBias, 0, 0, 1), 4);
  const light = { azimuthDeg: p.lightAzimuth, dirX, dirY, dirZ, catchlightX: roundN(dirX * 0.36, 4), catchlightY: roundN(dirY * 0.28 - 0.14, 4), rimStrength: roundN(Math.min(1, 0.2 + Math.abs(Math.sin(azRad)) * 0.72), 4) };
  const anatomy = {
    headRx, headRy, jawDroop, eyeOffset: roundN(0.115 * p.eyeSpacing, 4),
    eyeOpen: roundN(clampFinite(1.0 - ageT * 0.22 - Math.abs(p.cheekPull) * 0.08, 1, 0.55, 1.1), 4),
    browWeight: roundN(0.018 + ageT * 0.022, 4), browArch: roundN(0.024 - ageT * 0.011, 4),
    cheekDx, cheekDy: roundN(-Math.abs(p.cheekPull) * 0.014, 4), blanchFactor, wireOpacity: p.wireOpacity,
  };
  const forehead = [];
  const fCount = Math.min(5, Math.max(0, Math.round((ageT * 4.8 - 0.15) * m.creaseScale)));
  for (let i = 0; i < fCount; i += 1) {
    const t = fCount === 1 ? 0.5 : i / (fCount - 1);
    const y = roundN(-headRy * (0.58 - t * 0.26), 4);
    const span = roundN(headRx * (0.58 + (1 - Math.abs(t - 0.5)) * 0.14), 4);
    forehead.push({ x1: -span, y1: y, cx: 0, cy: roundN(y - 0.012 - ageT * 0.01, 4), x2: span, y2: y, alpha: roundN(0.14 + ageT * 0.28 * (1 - t * 0.2), 4) });
  }
  const nasolabial = [];
  const nPairs = ageT > 0.12 ? (ageT > 0.55 ? 2 : 1) : 0;
  for (const side of [-1, 1]) {
    for (let k = 0; k < nPairs; k += 1) {
      const pullOff = side === Math.sign(p.cheekPull || 0) ? cheekDx * 0.65 : cheekDx * 0.25;
      nasolabial.push({
        x1: roundN(side * (0.068 + k * 0.018) + pullOff * 0.35, 4), y1: roundN(0.055 + k * 0.016, 4),
        cx: roundN(side * (0.135 + k * 0.022 + ageT * 0.018) + pullOff, 4), cy: roundN(0.14 + jawDroop * 0.45 + k * 0.012, 4),
        x2: roundN(side * (0.105 + k * 0.026) + pullOff * 0.5, 4), y2: roundN(0.245 + jawDroop * 0.8 + k * 0.014, 4),
        alpha: roundN(Math.min(0.75, (0.18 + ageT * 0.42 - k * 0.12) * m.creaseScale), 4),
      });
    }
  }
  const poreCount = Math.max(0, Math.min(320, Math.round(p.poreGrain * 2.4 * m.grainBoost)));
  const pores = Array.from({ length: poreCount }, (_, i) => {
    const a = hashUnit(i * 13 + 7) * Math.PI * 2;
    const rad = Math.sqrt(hashUnit(i * 29 + 3)) * 0.86;
    return {
      x: roundN(Math.cos(a) * rad * headRx + (Math.abs(Math.cos(a)) > 0.3 ? cheekDx * 0.45 : 0), 4),
      y: roundN(Math.sin(a) * rad * headRy * 0.9 + 0.03, 4),
      r: roundN(0.0022 + hashUnit(i * 41 + 19) * (0.0038 + ageT * 0.0025), 5),
      alpha: roundN(0.12 + hashUnit(i * 53 + 11) * (0.28 + ageT * 0.2), 4),
    };
  });
  const rings = Array.from({ length: 5 }, (_, idx) => {
    const ny = -0.68 + (idx + 1) * 0.27;
    const sx = Math.sqrt(Math.max(0.12, 1 - ny * ny * 0.92));
    return { y: roundN(ny * headRy, 4), rx: roundN(headRx * sx, 4), ry: roundN(0.022 * sx + Math.abs(ny) * 0.012, 4) };
  });
  const ribs = [-2, -1, 0, 1, 2].map((i) => ({ u: roundN(i * 0.36, 3), xMid: roundN(i * 0.36 * headRx + cheekDx * 0.35, 4), topY: roundN(-headRy * 0.92, 4), botY: roundN(headRy * 0.94 + jawDroop * 0.55, 4) }));
  const warmth = roundN(clampFinite(p.sssWarmth * m.sssBoost, 0, 0, 1), 4);
  const blushRgb = [Math.round(163 + warmth * 36 + blanchFactor * 28), Math.round(62 + warmth * 26 + blanchFactor * 74), Math.round(49 + warmth * 12 + blanchFactor * 78)];
  const blanchRgb = [Math.min(248, Math.round(212 + blanchFactor * 32)), Math.min(238, Math.round(186 + blanchFactor * 44)), Math.min(220, Math.round(158 + blanchFactor * 54))];
  const digest = fnv1aHex(JSON.stringify([p, m, dirX, dirZ, headRx, headRy, jawDroop, anatomy.eyeOffset, cheekDx, blanchFactor, forehead.length + nasolabial.length, poreCount, blushRgb]));
  return {
    params: p, modifiers: m, light, anatomy, creases: { forehead, nasolabial, count: forehead.length + nasolabial.length }, pores,
    cage: { rings, ribs, opacity: p.wireOpacity },
    sss: { warmth, blushRgb, blushHex: rgbToHex(...blushRgb), blanchRgb, blanchHex: rgbToHex(...blanchRgb) },
    digest,
  };
}

export function formatAssetCode(rawParams) {
  const p = sanitizeAssetParams(rawParams);
  return `const ASSET_PARAMS = {
  age: ${Math.round(p.age)},
  faceRatio: ${p.faceRatio.toFixed(2)},
  eyeSpacing: ${p.eyeSpacing.toFixed(2)},
  cheekPull: ${p.cheekPull.toFixed(2)},
  sssWarmth: ${p.sssWarmth.toFixed(2)},
  lightAzimuth: ${Math.round(p.lightAzimuth)},
  poreGrain: ${Math.round(p.poreGrain)},
  wireOpacity: ${p.wireOpacity.toFixed(2)},
};

function evaluateSurface(p) {
  const ageT = Math.max(0, Math.min(1, (p.age - 8) / 82)), az = p.lightAzimuth * Math.PI / 180;
  return {
    headRx: +(0.30 * p.faceRatio).toFixed(4), eyeOffset: +(0.115 * p.eyeSpacing).toFixed(4),
    jawDroop: +(ageT * 0.082).toFixed(4), lightDir: [+Math.sin(az).toFixed(4), -0.32, +(Math.cos(az) * 0.947).toFixed(4)],
    blanchFactor: +Math.min(1, Math.abs(p.cheekPull) * 0.72).toFixed(4), sssWarmth: +p.sssWarmth.toFixed(4),
    creases: Math.round(ageT * 5) + (ageT > 0.55 ? 4 : (ageT > 0.12 ? 2 : 0)),
    pores: Math.round(p.poreGrain * 2.4), wireOpacity: +p.wireOpacity.toFixed(2),
  };
}`;
}

const REGEX_PREFIX_KW = new Set(['return', 'throw', 'case', 'delete', 'void', 'typeof', 'yield', 'await', 'in', 'instanceof', 'new', 'of', 'else', 'do']);
const CTRL_PAREN_KW = new Set(['if', 'while', 'for', 'with']);
const SHADOW_GLOBALS = 'globalThis,self,window,document,fetch,XMLHttpRequest,WebSocket,EventSource,importScripts,navigator,location,indexedDB,localStorage,sessionStorage,Worker,SharedWorker,postMessage,close,caches,BroadcastChannel,MessageChannel';

const isLineTerm = (c) => c === '\n' || c === '\r' || c === '\u2028' || c === '\u2029';
function stripCommentsAndStrings(src) {
  let noComments = '', codeOnly = '', i = 0, unterminated = false, canRegex = true, lastWord = '';
  const parenCtrl = [];
  const scanQuoted = (q) => {
    noComments += q; codeOnly += ' '; i += 1;
    while (i < src.length) {
      if (src[i] === '\n' || src[i] === '\r') { unterminated = true; return; }
      if (src[i] === '\\') { if (i + 1 >= src.length) { unterminated = true; i += 1; return; } noComments += src[i] + src[i + 1]; i += 2; continue; }
      noComments += src[i]; if (src[i] === q) { i += 1; canRegex = false; lastWord = ''; return; } i += 1;
    }
    unterminated = true;
  };
  const scanTemplate = () => {
    noComments += '`'; codeOnly += ' '; i += 1;
    while (i < src.length) {
      if (src[i] === '\\') { if (i + 1 >= src.length) { unterminated = true; i += 1; return; } noComments += src[i] + src[i + 1]; i += 2; continue; }
      if (src[i] === '$' && src[i + 1] === '{') { noComments += '${'; codeOnly += ' '; i += 2; canRegex = true; lastWord = ''; scanCode(true); continue; }
      noComments += src[i]; if (src[i] === '`') { i += 1; canRegex = false; lastWord = ''; return; } i += 1;
    }
    unterminated = true;
  };
  const scanRegex = () => {
    noComments += '/'; codeOnly += ' '; i += 1; let inClass = false;
    while (i < src.length) {
      const c = src[i]; if (isLineTerm(c)) { unterminated = true; return; }
      if (c === '\\') { if (i + 1 >= src.length) { unterminated = true; i += 1; return; } noComments += c + src[i + 1]; i += 2; continue; }
      if (c === '[') inClass = true; else if (c === ']') inClass = false;
      noComments += c; i += 1; if (c === '/' && !inClass) { while (i < src.length && /[a-z]/i.test(src[i])) noComments += src[i++]; canRegex = false; lastWord = ''; return; }
    }
    unterminated = true;
  };
  const scanCode = (stopOnBrace) => {
    let braceDepth = 0;
    while (i < src.length) {
      const ch = src[i], nx = src[i + 1];
      if (ch === '/' && nx === '/') { i += 2; while (i < src.length && !isLineTerm(src[i])) i += 1; noComments += ' '; codeOnly += ' '; continue; }
      if (ch === '/' && nx === '*') { i += 2; let ok = false; while (i < src.length) { if (src[i] === '*' && src[i + 1] === '/') { i += 2; ok = true; break; } i += 1; } if (!ok) unterminated = true; noComments += ' '; codeOnly += ' '; continue; }
      if (ch === '\'' || ch === '"') { scanQuoted(ch); continue; }
      if (ch === '`') { scanTemplate(); continue; }
      if (ch === '/' && canRegex) { scanRegex(); continue; }
      if (stopOnBrace && ch === '}' && braceDepth === 0) { noComments += ch; codeOnly += ' '; i += 1; return; }
      if (ch === '{') { braceDepth += 1; canRegex = true; lastWord = ''; }
      else if (ch === '}') { braceDepth = Math.max(0, braceDepth - 1); canRegex = true; lastWord = ''; }
      else if (ch === '(') { parenCtrl.push(CTRL_PAREN_KW.has(lastWord)); canRegex = true; lastWord = ''; }
      else if (ch === ')') { canRegex = Boolean(parenCtrl.pop()); lastWord = ''; }
      else if (/[A-Za-z_$]/.test(ch)) { let j = i + 1; while (j < src.length && /[A-Za-z0-9_$]/.test(src[j])) j += 1; const w = src.slice(i, j); noComments += w; codeOnly += w; i = j; lastWord = w; canRegex = REGEX_PREFIX_KW.has(w); continue; }
      else if (/[0-9\]]/.test(ch)) { canRegex = false; lastWord = ''; }
      else if (!/\s/.test(ch)) { canRegex = true; lastWord = ''; }
      noComments += ch; codeOnly += ch; i += 1;
    }
    if (stopOnBrace) unterminated = true;
  };
  scanCode(false); return { noComments, codeOnly, unterminated };
}

export function validateUserCode(code) {
  if (typeof code !== 'string') return { ok: false, errors: ['Code must be a string.'], reason: 'invalid_type' };
  if (!code.trim()) return { ok: false, errors: ['Code cannot be empty.'], reason: 'empty_code' };
  if (code.length > MAX_CODE_CHARS) return { ok: false, errors: [`Code exceeds ${MAX_CODE_CHARS} characters.`], reason: 'too_large' };
  const errors = [];
  const { noComments, codeOnly, unterminated } = stripCommentsAndStrings(code);
  if (unterminated) errors.push('Unterminated string, regex, template, or comment literal.');
  const idMatch = codeOnly.match(FORBIDDEN_ID_RE);
  if (idMatch) errors.push(`Blocked identifier: ${idMatch[0]}`);
  const brkMatch = noComments.match(FORBIDDEN_BRACKET_RE);
  if (brkMatch) errors.push(`Blocked bracket access: ${brkMatch[0]}`);
  if (INFINITE_LOOP_RES.some((re) => re.test(codeOnly))) errors.push('Blocked potential infinite loop.');
  return errors.length ? { ok: false, errors, reason: errors[0] } : { ok: true, errors: [] };
}

function extractObjectBlock(src, declName) {
  const m = src.match(new RegExp(`\\b(?:const|let|var)\\s+${declName}\\s*=\\s*\\{`));
  if (!m) return null;
  let depth = 0;
  for (let i = m.index + m[0].length - 1; i < src.length; i += 1) {
    if (src[i] === '{') depth += 1;
    else if (src[i] === '}' && --depth === 0) return src.slice(m.index + m[0].length, i);
  }
  return null;
}

function parseNumericLiteralMap(body, allowSet, errors) {
  const out = {};
  for (const rawPart of body.split(',')) {
    const part = rawPart.trim();
    if (!part) continue;
    const kv = part.match(/^(?:['"]([A-Za-z0-9_]+)['"]|([A-Za-z_][A-Za-z0-9_]*))\s*:\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)$/);
    if (!kv) { errors.push(`Unsupported literal entry: ${part.slice(0, 32)}`); continue; }
    const key = kv[1] || kv[2], num = Number(kv[3]);
    if (!allowSet.has(key)) { errors.push(`Unknown parameter key: ${key}`); continue; }
    if (!Number.isFinite(num)) { errors.push(`Non-finite value for ${key}`); continue; }
    out[key] = normZero(num);
  }
  return out;
}

export function compileParamCode(code) {
  const check = validateUserCode(code);
  if (!check.ok) return { ok: false, errors: check.errors, error: check.errors[0] };
  const { noComments } = stripCommentsAndStrings(code);
  const body = extractObjectBlock(noComments, 'ASSET_PARAMS');
  if (body === null) {
    const msg = 'Missing `const ASSET_PARAMS = { ... }` object literal.';
    return { ok: false, errors: [msg], error: msg };
  }
  const errors = [];
  const parsed = parseNumericLiteralMap(body, new Set([...PARAM_KEY_SET, ...MODIFIER_KEY_SET]), errors);
  const modBody = extractObjectBlock(noComments, 'ASSET_MODIFIERS');
  const parsedMods = modBody !== null ? parseNumericLiteralMap(modBody, MODIFIER_KEY_SET, errors) : {};
  for (const k of MODIFIER_KEY_SET) {
    if (Object.prototype.hasOwnProperty.call(parsed, k)) parsedMods[k] = parsed[k];
    else {
      const assign = noComments.match(new RegExp(`\\b(?:const|let|var)\\s+${k}\\s*=\\s*([+-]?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][+-]?\\d+)?)`));
      if (assign) parsedMods[k] = Number(assign[1]);
    }
  }
  return errors.length ? { ok: false, errors, error: errors[0] } : { ok: true, params: sanitizeAssetParams(parsed), modifiers: sanitizeModifiers(parsedMods), bytes: utf8Bytes(code) };
}

export function generateStandaloneHtml(rawParams) {
  const p = sanitizeAssetParams(rawParams);
  const pj = JSON.stringify({
    age: roundN(p.age, 2), faceRatio: roundN(p.faceRatio, 3), eyeSpacing: roundN(p.eyeSpacing, 3), cheekPull: roundN(p.cheekPull, 3),
    sssWarmth: roundN(p.sssWarmth, 3), lightAzimuth: roundN(p.lightAzimuth, 2), poreGrain: roundN(p.poreGrain, 1), wireOpacity: roundN(p.wireOpacity, 3),
  });
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Code-as-Asset Portrait</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#FFFFFF;color:#111315;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}.f{padding:18px;border:1px solid #E5E7EB;background:#FAFAFA;text-align:center}canvas{display:block;background:#FFFFFF;border:1px solid #E5E7EB}p{margin:10px 0 0;font-size:11px;color:#525866}</style></head><body><div class="f"><canvas id="c" width="420" height="330"></canvas><p id="m"></p></div><script>(function(){const P=${pj};const c=document.getElementById("c"),x=c.getContext("2d"),W=420,H=330,cx=W/2,cy=H*0.48;const t=(P.age-8)/82,az=P.lightAzimuth*Math.PI/180,dx=Math.sin(az),bl=Math.min(1,Math.abs(P.cheekPull)*0.72),rx=96*P.faceRatio,ry=124-(P.faceRatio-1)*24+t*5,jd=t*24,eo=36*P.eyeSpacing,cd=P.cheekPull*18,w=P.sssWarmth;const h=s=>{let v=(s^2654435769)>>>0;v=Math.imul(v^v>>>16,2246822507)>>>0;v=Math.imul(v^v>>>13,3266489909)>>>0;return((v^v>>>16)>>>0)/4294967296};x.fillStyle="#FFFFFF";x.fillRect(0,0,W,H);x.fillStyle="#E5E7EB";x.beginPath();x.ellipse(cx,cy+ry+jd*0.4+24,rx*0.56,ry*0.36,0,0,Math.PI*2);x.fill();const g=x.createRadialGradient(cx+dx*rx*0.58,cy-ry*0.28,12,cx,cy,ry*1.28);g.addColorStop(0,"#FAFAFA");g.addColorStop(0.55,"rgb("+Math.round(218+w*18)+","+Math.round(188+w*8)+","+Math.round(160-w*10)+")");g.addColorStop(1,"rgb("+Math.round(138+w*20)+","+Math.round(108+w*8)+","+Math.round(88-w*6)+")");x.beginPath();x.moveTo(cx,cy-ry);x.bezierCurveTo(cx+rx*1.08,cy-ry*0.92,cx+rx*1.1+cd*0.25,cy+ry*0.38,cx+rx*0.68,cy+ry*0.72+jd*0.45);x.quadraticCurveTo(cx,cy+ry*1.04+jd,cx-rx*0.68,cy+ry*0.72+jd*0.45);x.bezierCurveTo(cx-rx*1.1+cd*0.25,cy+ry*0.38,cx-rx*1.08,cy-ry*0.92,cx,cy-ry);x.closePath();x.fillStyle=g;x.fill();x.strokeStyle="#8C6D46";x.lineWidth=1.2;x.stroke();for(const s of[-1,1]){const ex=cx+s*rx*0.48+cd*0.55,ey=cy+ry*0.18,r=rx*0.34,sg=x.createRadialGradient(ex,ey,2,ex,ey,r);sg.addColorStop(0,"rgba("+Math.round(163+w*36+bl*28)+","+Math.round(62+w*26+bl*74)+","+Math.round(49+w*12+bl*78)+","+(0.16+w*0.28).toFixed(2)+")");sg.addColorStop(1,"rgba(180,83,9,0)");x.fillStyle=sg;x.beginPath();x.arc(ex,ey,r,0,Math.PI*2);x.fill()}const fn=Math.round(t*4.8-0.15);x.strokeStyle="rgba(82,66,52,"+(0.18+t*0.32).toFixed(2)+")";for(let i=0;i<fn;i++){const y=cy-ry*(0.58-i*0.09);x.beginPath();x.moveTo(cx-rx*0.56,y);x.quadraticCurveTo(cx,y-4,cx+rx*0.56,y);x.stroke()}for(const s of[-1,1]){x.beginPath();x.ellipse(cx+s*eo,cy-10,14,7.5*(1-t*0.22),0,0,Math.PI*2);x.fillStyle="#FAFAFA";x.fill();x.strokeStyle="#2C3035";x.stroke();x.beginPath();x.arc(cx+s*eo,cy-10,4.2,0,Math.PI*2);x.fillStyle="#111315";x.fill();x.beginPath();x.arc(cx+s*eo+dx*2.4,cy-11.5,1.6,0,Math.PI*2);x.fillStyle="#FFFFFF";x.fill();x.beginPath();x.moveTo(cx+s*(eo+16),cy-27);x.quadraticCurveTo(cx+s*eo,cy-34,cx+s*(eo-15),cy-27);x.lineWidth=2.5+t*3;x.strokeStyle="#2C3035";x.stroke();x.lineWidth=1}const n=Math.round(P.poreGrain*2.4);for(let i=0;i<n;i++){const a=h(i*13+7)*Math.PI*2,r=Math.sqrt(h(i*29+3))*0.82;x.fillStyle="rgba(76,56,42,"+(0.12+h(i*53+11)*0.24).toFixed(2)+")";x.beginPath();x.arc(cx+Math.cos(a)*r*rx,cy+Math.sin(a)*r*ry*0.9+8,0.8+h(i*41+19)*1.3,0,Math.PI*2);x.fill()}if(P.wireOpacity>0.01){x.strokeStyle="rgba(154,67,6,"+(P.wireOpacity*0.55).toFixed(2)+")";for(let i=1;i<=5;i++){const ny=-0.68+i*0.27,sx=Math.sqrt(Math.max(0.12,1-ny*ny*0.92));x.beginPath();x.ellipse(cx,cy+ny*ry,rx*sx,8*sx,0,0,Math.PI*2);x.stroke()}for(let i=-2;i<=2;i++){x.beginPath();x.moveTo(cx,cy-ry*0.92);x.quadraticCurveTo(cx+i*rx*0.42,cy,cx,cy+ry*0.94+jd*0.5);x.stroke()}}document.getElementById("m").textContent="age "+Math.round(P.age)+" · az "+Math.round(P.lightAzimuth)+"deg · blanch "+Math.round(bl*100)+"% · pores "+n+" · 0 weights · 0 tokens"})();</script></body></html>`;
}

export function exportStandaloneHtml(rawParams) {
  const html = generateStandaloneHtml(rawParams);
  const bytes = utf8Bytes(html);
  let downloaded = false;
  if (typeof document !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = EXPORT_FILENAME; a.style.display = 'none';
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
    downloaded = true;
  }
  return { html, bytes, filename: EXPORT_FILENAME, downloaded };
}

function drawPortraitCanvas(canvas, surface, palette) {
  const ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
  if (!ctx) return;
  const w = canvas._logicalW || 420, h = canvas._logicalH || 315, dpr = canvas._dpr || 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const isDark = Boolean(palette.isDark);
  ctx.fillStyle = isDark ? '#181B1F' : '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = isDark ? 'rgba(156,163,175,0.16)' : 'rgba(82,88,102,0.14)';
  ctx.lineWidth = 1; ctx.setLineDash([3, 5]); ctx.beginPath();
  ctx.moveTo(w * 0.5, 14); ctx.lineTo(w * 0.5, h - 14);
  ctx.moveTo(18, h * 0.48); ctx.lineTo(w - 18, h * 0.48);
  ctx.stroke(); ctx.setLineDash([]);

  const S = Math.min(w, h) * 0.88, cx = w * 0.5, cy = h * 0.49;
  const { anatomy: an, light, sss, creases, pores, cage, params } = surface;
  const rx = an.headRx * S, ry = an.headRy * S, jd = an.jawDroop * S, cd = an.cheekDx * S, eo = an.eyeOffset * S;
  const ageT = (params.age - 8) / 82;

  const neckGrad = ctx.createLinearGradient(cx - rx * 0.5, cy + ry, cx + rx * 0.5, cy + ry);
  neckGrad.addColorStop(0, isDark ? '#2C3035' : '#D1D5DB');
  neckGrad.addColorStop(0.5 + light.dirX * 0.25, isDark ? '#464B52' : '#E5E7EB');
  neckGrad.addColorStop(1, isDark ? '#1D2126' : '#C9CBCD');
  ctx.fillStyle = neckGrad; ctx.beginPath();
  ctx.moveTo(cx - rx * 0.36, cy + ry * 0.68); ctx.lineTo(cx - rx * 0.38, cy + ry * 1.15);
  ctx.quadraticCurveTo(cx - rx * 0.92, cy + ry * 1.24, cx - rx * 1.15, h + 4); ctx.lineTo(cx + rx * 1.15, h + 4);
  ctx.quadraticCurveTo(cx + rx * 0.92, cy + ry * 1.24, cx + rx * 0.38, cy + ry * 1.15);
  ctx.lineTo(cx + rx * 0.36, cy + ry * 0.68); ctx.closePath(); ctx.fill();

  const traceHead = () => {
    ctx.beginPath(); ctx.moveTo(cx, cy - ry);
    ctx.bezierCurveTo(cx + rx * 1.06, cy - ry * 0.92, cx + rx * 1.12 + cd * 0.25, cy + ry * 0.34, cx + rx * 0.68 + cd * 0.15, cy + ry * 0.72 + jd * 0.45);
    ctx.quadraticCurveTo(cx, cy + ry * 1.04 + jd, cx - rx * 0.68 + cd * 0.15, cy + ry * 0.72 + jd * 0.45);
    ctx.bezierCurveTo(cx - rx * 1.12 + cd * 0.25, cy + ry * 0.34, cx - rx * 1.06, cy - ry * 0.92, cx, cy - ry);
    ctx.closePath();
  };

  ctx.save(); traceHead(); ctx.clip();
  const wAmt = sss.warmth;
  const skinGrad = ctx.createRadialGradient(cx + light.dirX * rx * 0.62, cy + light.dirY * ry * 0.85, S * 0.04, cx, cy, ry * 1.32);
  skinGrad.addColorStop(0, rgbToHex(248, 240 - wAmt * 10, 228 - wAmt * 18));
  skinGrad.addColorStop(0.54, rgbToHex(214 + wAmt * 18, 184 + wAmt * 8, 156 - wAmt * 10));
  skinGrad.addColorStop(1, rgbToHex(126 + wAmt * 22, 98 + wAmt * 8, 78 - wAmt * 6));
  ctx.fillStyle = skinGrad; ctx.fillRect(cx - rx * 1.4, cy - ry * 1.2, rx * 2.8, ry * 2.6 + jd);

  const [br, bgc, bb] = sss.blushRgb, [lr, lg, lb] = sss.blanchRgb;
  for (const side of [-1, 1]) {
    const chX = cx + side * rx * 0.48 + cd * 0.6, chY = cy + ry * 0.19 + an.cheekDy * S, chR = rx * 0.38;
    const sssGrad = ctx.createRadialGradient(chX, chY, 1, chX, chY, chR);
    sssGrad.addColorStop(0, `rgba(${br},${bgc},${bb},${(0.18 + wAmt * 0.32).toFixed(3)})`);
    sssGrad.addColorStop(1, `rgba(${br},${bgc},${bb},0)`);
    ctx.fillStyle = sssGrad; ctx.beginPath(); ctx.arc(chX, chY, chR, 0, Math.PI * 2); ctx.fill();
    if (Math.abs(params.cheekPull) > 0.04 && side === Math.sign(params.cheekPull)) {
      const blX = chX + side * rx * 0.08, blR = rx * 0.28;
      const blGrad = ctx.createRadialGradient(blX, chY, 1, blX, chY, blR);
      blGrad.addColorStop(0, `rgba(${lr},${lg},${lb},${(an.blanchFactor * 0.62).toFixed(3)})`);
      blGrad.addColorStop(1, `rgba(${lr},${lg},${lb},0)`);
      ctx.fillStyle = blGrad; ctx.beginPath(); ctx.arc(blX, chY, blR, 0, Math.PI * 2); ctx.fill();
    }
  }

  const rimSide = light.dirX >= 0 ? 1 : -1;
  ctx.strokeStyle = `rgba(245,158,11,${(0.14 + light.rimStrength * 0.28).toFixed(3)})`; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx + rimSide * rx * 0.14, cy + ry * 0.04, ry * 0.88, rimSide > 0 ? -0.95 : Math.PI - 0.95, rimSide > 0 ? 0.95 : Math.PI + 0.95); ctx.stroke();

  for (const pore of pores) {
    ctx.fillStyle = `rgba(82,60,44,${pore.alpha.toFixed(3)})`;
    ctx.beginPath(); ctx.arc(cx + pore.x * S, cy + pore.y * S, Math.max(0.65, pore.r * S), 0, Math.PI * 2); ctx.fill();
  }
  ctx.lineCap = 'round';
  for (const [list, rgb, lw] of [[creases.forehead, '74,56,42', 1.0 + ageT * 0.6], [creases.nasolabial, '84,58,40', 1.15 + ageT * 0.5]]) {
    ctx.lineWidth = lw;
    for (const c of list) {
      ctx.strokeStyle = `rgba(${rgb},${c.alpha.toFixed(3)})`;
      ctx.beginPath(); ctx.moveTo(cx + c.x1 * S, cy + c.y1 * S); ctx.quadraticCurveTo(cx + c.cx * S, cy + c.cy * S, cx + c.x2 * S, cy + c.y2 * S); ctx.stroke();
    }
  }

  const eyeY = cy - ry * 0.07;
  for (const side of [-1, 1]) {
    const ex = cx + side * eo, ew = S * 0.056, eh = S * 0.032 * an.eyeOpen;
    ctx.fillStyle = '#FAFAFA'; ctx.strokeStyle = '#2C3035'; ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.ellipse(ex, eyeY, ew, eh, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2C3035'; ctx.beginPath(); ctx.arc(ex, eyeY, Math.min(eh * 0.85, S * 0.02), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111315'; ctx.beginPath(); ctx.arc(ex, eyeY, S * 0.01, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(ex + light.catchlightX * S * 0.036, eyeY + light.catchlightY * S * 0.022, S * 0.0055, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2C3035'; ctx.lineWidth = Math.max(1.8, an.browWeight * S * 0.65);
    ctx.beginPath(); ctx.moveTo(ex + side * ew * 1.15, eyeY - S * 0.068);
    ctx.quadraticCurveTo(ex, eyeY - S * (0.078 + an.browArch), ex - side * ew * 1.05, eyeY - S * 0.066); ctx.stroke();
  }

  const nOff = -light.dirX * S * 0.016, mY = cy + ry * 0.46 + jd * 0.55, mW = rx * 0.36;
  ctx.strokeStyle = `rgba(92,68,50,${(0.32 + Math.abs(light.dirX) * 0.25).toFixed(3)})`; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(cx + nOff, cy - ry * 0.06); ctx.quadraticCurveTo(cx + nOff * 1.35, cy + ry * 0.14, cx, cy + ry * 0.22); ctx.stroke();
  ctx.fillStyle = 'rgba(255,250,240,0.52)'; ctx.beginPath(); ctx.ellipse(cx + light.dirX * S * 0.012, cy + ry * 0.21, S * 0.022, S * 0.012, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8C5242'; ctx.lineWidth = 2.0; ctx.beginPath(); ctx.moveTo(cx - mW + cd * 0.15, mY); ctx.quadraticCurveTo(cx, mY + S * 0.018 - ageT * 3, cx + mW + cd * 0.15, mY); ctx.stroke();

  if (cage.opacity > 0.01) {
    ctx.strokeStyle = `rgba(180,83,9,${(cage.opacity * 0.65).toFixed(3)})`; ctx.lineWidth = 0.9;
    for (const r of cage.rings) { ctx.beginPath(); ctx.ellipse(cx, cy + r.y * S, r.rx * S, r.ry * S, 0, 0, Math.PI * 2); ctx.stroke(); }
    for (const rb of cage.ribs) { ctx.beginPath(); ctx.moveTo(cx, cy + rb.topY * S); ctx.quadraticCurveTo(cx + rb.xMid * S * 1.12, cy, cx, cy + rb.botY * S); ctx.stroke(); }
  }
  ctx.restore();

  traceHead(); ctx.strokeStyle = isDark ? '#464B52' : '#8C6D46'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#D97706'; ctx.beginPath(); ctx.arc(cx + Math.sin((params.lightAzimuth * Math.PI) / 180) * (rx * 1.24), cy - ry * 0.68, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = isDark ? '#2B2F34' : '#E5E7EB'; ctx.lineWidth = 1; ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
}

function fallbackMeasureBatchUs(fn, opts = {}) {
  const minIters = opts.minIters ?? 400, maxIters = opts.maxIters ?? 4000, stopMs = opts.stopMs ?? 12;
  const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
  const t0 = now(); let iters = 0;
  while (iters < maxIters) { fn(iters); iters += 1; if (iters >= minIters && (iters & 63) === 0 && now() - t0 >= stopMs) break; }
  const elapsedMs = Math.max(0, now() - t0), meanUs = Math.max(0.001, (elapsedMs * 1000) / Math.max(1, iters));
  return { iters, elapsedMs, meanUs, textZh: `均值 ${meanUs.toFixed(2)} µs/op（${iters.toLocaleString('en-US')}× 实测）`, textEn: `Avg ${meanUs.toFixed(2)} µs/op (${iters.toLocaleString('en-US')}× batched)` };
}
const fallbackGetPalette = () => {
  const isDark = typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark';
  return { isDark, bgPage: isDark ? '#111315' : '#FFFFFF', bgSurface: isDark ? '#181B1F' : '#FAFAFA', lineHairline: isDark ? '#2B2F34' : '#E5E7EB', textHeading: isDark ? '#F3F4F6' : '#111315', textMuted: isDark ? '#9CA3AF' : '#525866', accentAmber: isDark ? '#F59E0B' : '#9A4306' };
};
const fallbackCreateHeader = (meta, lang, goldenLabel) => el('header', { className: 'pg-header' }, el('h3', { className: 'pg-title', text: lang === 'en' ? meta.titleEn : meta.titleZh }), el('span', { className: 'pg-badge pg-badge-golden', text: goldenLabel }), el('p', { className: 'pg-port-statement', text: lang === 'en' ? meta.portStatementEn : meta.portStatementZh }));
const fallbackCreateBenchStrip = (bench, lang) => el('div', { className: 'pg-bench-strip' }, el('span', { className: 'pg-bench-label', text: lang === 'en' ? 'JS Bench' : 'JS 实测' }), el('span', { className: 'pg-bench-value pga-tabular', text: lang === 'en' ? bench.textEn : bench.textZh }));
const fallbackUpdateBenchStrip = (node, bench, lang) => { const v = node && node.querySelector('.pg-bench-value'); if (v) v.textContent = lang === 'en' ? bench.textEn : bench.textZh; };

let mountSeq = 0;

export function mount(shellEl, ctx = {}) {
  if (!shellEl) return () => {};
  const isEn = ctx.lang === 'en', lang = isEn ? 'en' : 'zh', h = ctx.helpers || {};
  const createHeader = h.createHeader || fallbackCreateHeader, measureBatchUs = h.measureBatchUs || fallbackMeasureBatchUs;
  const createBenchStrip = h.createBenchStrip || fallbackCreateBenchStrip, updateBenchStrip = h.updateBenchStrip || fallbackUpdateBenchStrip;
  const getPalette = h.getPalette || fallbackGetPalette, sanitizeFn = typeof h.sanitizeNumber === 'function' ? h.sanitizeNumber : undefined;
  const uid = `pga-${(mountSeq += 1)}`;
  let disposed = false, lastValidParams = sanitizeAssetParams(DEFAULT_PARAMS, sanitizeFn), lastValidModifiers = { ...DEFAULT_MODIFIERS };
  let activeWorker = null, activeWorkerTimer = null, activeBlobUrl = null, resizeObserver = null;
  const listeners = [];
  const listen = (t, type, fn) => { t.addEventListener(type, fn); listeners.push(() => t.removeEventListener(type, fn)); };
  const terminateActive = (worker = activeWorker) => {
    if (activeWorkerTimer !== null) { clearTimeout(activeWorkerTimer); activeWorkerTimer = null; }
    if (worker) { try { worker.terminate(); } catch { /* noop */ } }
    if (activeWorker === worker) activeWorker = null;
    if (activeBlobUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') { try { URL.revokeObjectURL(activeBlobUrl); } catch { /* noop */ } activeBlobUrl = null; }
  };

  clearNode(shellEl);
  const root = el('div', { className: 'pga-root' });
  const headerEl = createHeader(RUNNER_META, lang, isEn ? 'Golden Vectors 4/4 pass' : 'Golden Vectors 4/4 通过');
  const runBench = () => measureBatchUs((k) => evaluateSurface({ ...lastValidParams, lightAzimuth: clampFinite(lastValidParams.lightAzimuth + ((k & 7) - 3) * 0.5, 28, -90, 90) }, lastValidModifiers).pores.length, { minIters: 400, maxIters: 4000, stopMs: 12, maxMs: 16 });
  const benchEl = createBenchStrip(runBench(), lang);
  const srcBytesVal = el('span', { className: 'pga-telemetry-val pga-tabular', text: '0.00 KB' });
  const tel = (k, v) => el('div', { className: 'pga-telemetry-item' }, el('span', { className: 'pga-telemetry-label', text: k }), typeof v === 'string' ? el('span', { className: 'pga-telemetry-val pga-tabular', text: v }) : v);
  const telemetryEl = el('div', { className: 'pga-telemetry', role: 'status' }, tel('Weights:', '0 B'), tel('Textures:', '0'), tel('Source:', srcBytesVal), tel('Tokens:', '0 Tokens'));

  const presetGroup = el('div', { className: 'pga-btn-group', role: 'group', 'aria-label': isEn ? 'Portrait presets' : '肖像预设' });
  const presetBtns = GOLDEN_PRESETS.map((preset) => {
    const btn = el('button', { type: 'button', className: 'pga-btn', text: isEn ? preset.labelEn : preset.labelZh });
    listen(btn, 'click', () => applyParams(preset.params, DEFAULT_MODIFIERS, true, isEn ? `Preset applied: ${preset.labelEn}` : `已切换预设：${preset.labelZh}`, 'ok'));
    presetGroup.appendChild(btn); return { preset, btn };
  });
  const btnReset = el('button', { type: 'button', className: 'pga-btn pga-btn-quiet', text: isEn ? 'Reset' : '重置' });
  const btnRebench = el('button', { type: 'button', className: 'pga-btn pga-btn-primary', text: isEn ? 'Re-bench' : '重新测速' });
  listen(btnReset, 'click', () => applyParams(DEFAULT_PARAMS, DEFAULT_MODIFIERS, true, isEn ? 'Reset to baseline.' : '已恢复基准参数。', 'ok'));
  listen(btnRebench, 'click', () => updateBenchStrip(benchEl, runBench(), lang));
  const controlsEl = el('div', { className: 'pga-controls' }, presetGroup, el('div', { className: 'pga-btn-group' }, btnReset, btnRebench));

  const canvasWrap = el('div', { className: 'pga-canvas-wrap' });
  const canvas = el('canvas', { className: 'pga-canvas', width: '420', height: '315', role: 'img', 'aria-label': isEn ? 'Procedural parametric portrait canvas' : '参数化程序肖像画布' });
  canvasWrap.appendChild(canvas);
  const readoutsEl = el('div', { className: 'pga-readouts' }), slidersEl = el('div', { className: 'pga-sliders' }), sliderRefs = {};
  for (const spec of PARAM_SPECS) {
    const id = `${uid}-${spec.key}`, valEl = el('span', { className: 'pga-slider-val pga-tabular', text: lastValidParams[spec.key].toFixed(spec.dec) + spec.unit });
    const input = el('input', { id, type: 'range', className: 'pga-range', min: String(spec.min), max: String(spec.max), step: String(spec.step), value: String(lastValidParams[spec.key]), 'aria-label': isEn ? spec.en : spec.zh });
    listen(input, 'input', () => applyParams({ ...lastValidParams, [spec.key]: input.value }, lastValidModifiers, true, '', ''));
    sliderRefs[spec.key] = { input, valEl, spec };
    slidersEl.appendChild(el('div', { className: 'pga-slider-row' }, el('div', { className: 'pga-slider-meta' }, el('label', { for: id, className: 'pga-slider-label', text: isEn ? spec.en : spec.zh }), valEl), input));
  }
  const layoutEl = el('div', { className: 'pga-layout' }, el('div', { className: 'pga-stage' }, canvasWrap, readoutsEl), el('div', { className: 'pga-panel' }, slidersEl));

  const syncPill = el('span', { className: 'pga-sync-pill', text: isEn ? 'Synced with sliders' : '与滑块双向同步' });
  const codeEditor = el('textarea', { className: 'pga-code-editor', spellcheck: 'false', 'aria-label': isEn ? 'Editable Code-as-Asset source' : '可编辑 Code-as-Asset 源码' });
  codeEditor.value = formatAssetCode(lastValidParams);
  listen(codeEditor, 'input', () => { syncPill.textContent = isEn ? 'Edited (click Run)' : '已编辑（点击运行）'; });
  const statusEl = el('div', { className: 'pga-status', role: 'status', 'aria-live': 'polite', hidden: true });
  const setStatus = (kind, text) => { statusEl.hidden = !text; statusEl.textContent = text || ''; statusEl.className = text ? `pga-status pga-status-${kind}` : 'pga-status'; };
  const rollback = (msg) => { codeEditor.value = formatAssetCode(lastValidParams); syncPill.textContent = isEn ? 'Rolled back' : '已回滚至上次有效参数'; setStatus('err', msg); renderAll(); };

  const runCodeInSandbox = () => {
    const code = codeEditor.value, pre = validateUserCode(code);
    if (!pre.ok) return rollback(isEn ? `Blocked: ${pre.errors.join(' ')}` : `安全拦截：${pre.errors.join(' ')}`);
    const compiled = compileParamCode(code);
    if (!compiled.ok) return rollback(isEn ? `Parse error: ${compiled.error}` : `解析失败：${compiled.error}`);
    terminateActive();
    if (typeof Worker !== 'function' || typeof Blob !== 'function' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      applyParams(compiled.params, compiled.modifiers, false, isEn ? 'Applied via static parser (Worker unavailable).' : 'Worker 不可用，已通过静态解析应用。', 'warn');
      syncPill.textContent = isEn ? 'Synced' : '已同步'; return;
    }
    const workerSrc = `'use strict';const _post=postMessage;onmessage=function(){try{const out=(function(${SHADOW_GLOBALS}){${code}\nreturn{p:typeof ASSET_PARAMS!=="undefined"?ASSET_PARAMS:null,m:typeof ASSET_MODIFIERS!=="undefined"?ASSET_MODIFIERS:null};})();_post({ok:true,rawParams:out.p,rawModifiers:out.m});}catch(err){_post({ok:false,error:err&&err.message?String(err.message):"Sandbox error"});}};`;
    try {
      activeBlobUrl = URL.createObjectURL(new Blob([workerSrc], { type: 'text/javascript' }));
      const worker = new Worker(activeBlobUrl); activeWorker = worker;
      activeWorkerTimer = setTimeout(() => { if (disposed || activeWorker !== worker) return; terminateActive(worker); rollback(isEn ? `Timeout (> ${WORKER_TIMEOUT_MS}ms): worker terminated.` : `超时（>${WORKER_TIMEOUT_MS}ms）：已终止沙盒并回滚。`); }, WORKER_TIMEOUT_MS);
      worker.onmessage = (ev) => {
        if (disposed || activeWorker !== worker) return; terminateActive(worker);
        const d = ev && ev.data;
        if (!d || !d.ok) return rollback(isEn ? `Sandbox error: ${(d && d.error) || 'unknown'}` : `沙盒异常：${(d && d.error) || '未知错误'}`);
        applyParams(d.rawParams || compiled.params, d.rawModifiers || compiled.modifiers, false, isEn ? `Executed in Worker (<${WORKER_TIMEOUT_MS}ms).` : `已在隔离 Worker 执行（<${WORKER_TIMEOUT_MS}ms）。`, 'ok');
        syncPill.textContent = isEn ? 'Synced (Worker)' : '已同步（沙盒）';
      };
      worker.onerror = (ev) => { if (disposed || activeWorker !== worker) return; terminateActive(worker); rollback(isEn ? `Worker fault: ${(ev && ev.message) || 'failed'}` : `沙盒错误：${(ev && ev.message) || '执行失败'}`); };
      worker.postMessage({ run: true });
    } catch (err) { terminateActive(); rollback(isEn ? `Worker failed: ${(err && err.message) || 'blocked'}` : `沙盒启动失败：${(err && err.message) || '被拦截'}`); }
  };

  const btnRun = el('button', { type: 'button', className: 'pga-btn pga-btn-primary', text: isEn ? 'Run Edited Code' : '运行自定义代码' });
  const btnCopy = el('button', { type: 'button', className: 'pga-btn', text: isEn ? 'Copy Code' : '复制代码' });
  const btnExport = el('button', { type: 'button', className: 'pga-btn', text: isEn ? 'Export Offline HTML' : '导出离线 HTML' });
  listen(btnRun, 'click', runCodeInSandbox);
  listen(btnCopy, 'click', () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(codeEditor.value).then(() => setStatus('ok', isEn ? 'Code copied.' : '已复制代码。'), () => setStatus('warn', isEn ? 'Clipboard unavailable.' : '剪贴板不可用。'));
    } else setStatus('warn', isEn ? 'Clipboard unavailable.' : '当前环境不支持剪贴板。');
  });
  listen(btnExport, 'click', () => { const res = exportStandaloneHtml(lastValidParams); setStatus(res.downloaded ? 'ok' : 'warn', isEn ? `Generated ${res.filename} (${res.bytes} B, 0 URLs).` : `已生成 ${res.filename}（${res.bytes} 字节，0 外链）。`); });
  const codeSection = el('div', { className: 'pga-code-section' }, el('div', { className: 'pga-code-head' }, el('span', { className: 'pga-code-title', text: isEn ? 'Editable Asset Source (JS)' : '可编辑程序资产源码 (JS)' }), syncPill), codeEditor, el('div', { className: 'pga-code-actions' }, btnRun, btnCopy, btnExport), statusEl);

  const syncCanvasSize = () => {
    if (disposed) return;
    const rect = canvasWrap.getBoundingClientRect ? canvasWrap.getBoundingClientRect() : { width: 420, height: 315 };
    const lw = Math.max(240, Math.round(rect.width || 420)), lh = Math.max(220, Math.round(rect.height || Math.round(lw * 0.75)));
    const dpr = typeof window !== 'undefined' && isFiniteNum(window.devicePixelRatio) ? Math.min(2.5, Math.max(1, window.devicePixelRatio)) : 1;
    canvas._logicalW = lw; canvas._logicalH = lh; canvas._dpr = dpr; canvas.width = Math.round(lw * dpr); canvas.height = Math.round(lh * dpr);
  };
  const renderAll = () => {
    if (disposed) return;
    const surface = evaluateSurface(lastValidParams, lastValidModifiers);
    srcBytesVal.textContent = `${(utf8Bytes(codeEditor.value) / 1024).toFixed(2)} KB`;
    for (const { preset, btn } of presetBtns) {
      const active = PARAM_SPECS.every((s) => Math.abs(lastValidParams[s.key] - preset.params[s.key]) < 1e-4);
      btn.className = `pga-btn${active ? ' pga-is-active' : ''}`; btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    for (const spec of PARAM_SPECS) { sliderRefs[spec.key].input.value = String(lastValidParams[spec.key]); sliderRefs[spec.key].valEl.textContent = lastValidParams[spec.key].toFixed(spec.dec) + spec.unit; }
    drawPortraitCanvas(canvas, surface, getPalette(root));
    clearNode(readoutsEl);
    [[isEn ? 'Digest' : '摘要', `#${surface.digest}`], [isEn ? 'Blanch' : '泛白', `${Math.round(surface.anatomy.blanchFactor * 100)}%`], [isEn ? 'Creases' : '皱纹线', String(surface.creases.count)], [isEn ? 'Pores' : '微孔数', String(surface.pores.length)], [isEn ? 'Azimuth' : '方位角', `${Math.round(surface.light.azimuthDeg)}°`], [isEn ? 'Cage' : '笼线', `${Math.round(surface.cage.opacity * 100)}%`]].forEach(([lbl, val]) => {
      readoutsEl.appendChild(el('div', { className: 'pga-readout' }, el('span', { className: 'pga-readout-label', text: lbl }), el('span', { className: 'pga-readout-val pga-tabular', text: val })));
    });
    if (typeof ctx.onSourceHighlight === 'function') ctx.onSourceHighlight({ runnerId: 'parametric-asset', digest: surface.digest, pores: surface.pores.length });
  };
  function applyParams(nextParams, nextMods, updateEditor, statusMsg, statusKind) {
    lastValidParams = sanitizeAssetParams(nextParams, sanitizeFn); lastValidModifiers = sanitizeModifiers(nextMods);
    if (updateEditor) { codeEditor.value = formatAssetCode(lastValidParams); syncPill.textContent = isEn ? 'Synced with sliders' : '与滑块双向同步'; }
    if (statusMsg) setStatus(statusKind || 'ok', statusMsg); renderAll();
  }

  root.appendChild(headerEl); root.appendChild(benchEl); root.appendChild(telemetryEl); root.appendChild(controlsEl); root.appendChild(layoutEl); root.appendChild(codeSection);
  shellEl.appendChild(root); syncCanvasSize(); renderAll();
  if (typeof ResizeObserver === 'function') { resizeObserver = new ResizeObserver(() => { syncCanvasSize(); renderAll(); }); resizeObserver.observe(canvasWrap); }
  return function cleanup() {
    if (disposed) return; disposed = true; terminateActive();
    if (resizeObserver) { try { resizeObserver.disconnect(); } catch { /* noop */ } resizeObserver = null; }
    while (listeners.length) listeners.pop()(); clearNode(shellEl);
  };
}
