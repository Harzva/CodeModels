/* CodeModels v4 — Memory-as-Code 0-Token Reflex Playground (WorldCoder Demo)
 * Deterministic Gini decision-tree inductor compiling slow-thinking BFS traces into standalone JS.
 * 0 weights · 0 runtime tokens · Blob Web Worker 50ms kill-switch · Pure ES module (Node 24 + Browser safe)
 */

import { el, svgEl, clearNode, prefersReducedMotion } from '../core/dom.js';

export const RUNNER_META = Object.freeze({
  modelId: 'worldcoder',
  runnerId: 'memory-reflex',
  originLang: 'JS',
  goldenCount: 4,
  isVerbatimPort: false,
  titleZh: 'Memory-as-Code 决策树反射编译器',
  titleEn: 'Memory-as-Code Reflex Compiler',
  portStatementZh: '浏览器内实时记忆编译演示 · 慢思考 BFS 轨迹 → 确定性 Gini 决策树 → 0 Token 纯 JS 反射',
  portStatementEn: 'Live in-browser Memory-as-Code demo · Slow BFS traces → Gini tree → 0-Token JS reflex',
  honestNoteZh: '本演示并非外部 LLM 权重推理，而是用确定性 Gini 不纯度贪心决策树将 4 条慢思考 BFS 规划轨迹（模拟 Token 账本）编译为约 15 行可读纯 JS 反射函数，并在 12 个未见测试种子上以 0 Token 运行。用户编辑代码经静态拦截与独立 Blob Web Worker（50ms 硬超时终止 + 自动回滚）保护。',
  honestNoteEn: 'Live in-browser demo (not external LLM weights): a deterministic Gini impurity tree compiles 4 slow-thinking BFS traces (simulated token ledger) into compact standalone JS reflex code executed at 0 tokens on 12 unseen seeds. User edits run inside a guarded Blob Web Worker with a 50ms kill-switch and rollback.',
});

export const ACTIONS = Object.freeze(['N', 'E', 'S', 'W']);
const DIRS = Object.freeze({ N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] });
const FEATURES = Object.freeze([
  'hasKey', 'goalEast', 'goalSouth', 'goalWest', 'goalNorth',
  'blockedE', 'blockedS', 'blockedW', 'blockedN', 'hazardE', 'hazardS',
]);
const GRID_SIZE = 5;
const MAX_ROLLOUT_STEPS = 24;
const BLOCKED_TOKENS = Object.freeze([
  'fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts', 'eval', 'Function',
  'document', 'window', 'globalThis', 'self', 'postMessage', 'constructor',
  '__proto__', 'prototype', 'process', 'require', 'import',
  'Reflect', 'Proxy', 'setTimeout', 'setInterval', 'navigator', 'indexedDB',
  'caches', 'Worker', 'SharedArrayBuffer', 'Atomics', 'location',
]);

export const PROFILES = Object.freeze({
  corridor_detour: Object.freeze({ id: 'corridor_detour', labelZh: '走廊绕行', labelEn: 'Corridor Detour', descZh: '无开关无热区，墙体迫使局部沿 blockedE / blockedS 绕行。', descEn: 'Wall barriers force local detours via blockedE / blockedS checks.' }),
  hazard_belt: Object.freeze({ id: 'hazard_belt', labelZh: '热区带规避', labelEn: 'Hazard Belt', descZh: '中段热区带阻隔直线南下，策略需沿安全缺口横移后穿越。', descEn: 'A mid-grid thermal hazard belt requires sidestepping to the safe gap.' }),
  corner_switch: Object.freeze({ id: 'corner_switch', labelZh: '折角取钥', labelEn: 'Corner Switch', descZh: '先赴西北角触发开关取得密钥，再转向东南终点。', descEn: 'Visit the NW switch to acquire the key, then route to the SE goal.' }),
});

const PROFILE_IDS = Object.freeze(Object.keys(PROFILES));
export const TRAINING_SEEDS = Object.freeze({
  corridor_detour: Object.freeze([101, 102, 103, 104]),
  hazard_belt: Object.freeze([201, 202, 203, 204]),
  corner_switch: Object.freeze([301, 302, 303, 304]),
});
export const HELD_OUT_SEEDS = Object.freeze({
  corridor_detour: Object.freeze([1101, 1102, 1103, 1104, 1105, 1106, 1107, 1108, 1109, 1110, 1111, 1112]),
  hazard_belt: Object.freeze([2101, 2102, 2103, 2104, 2105, 2106, 2107, 2108, 2109, 2110, 2111, 2112]),
  corner_switch: Object.freeze([3101, 3102, 3103, 3104, 3105, 3106, 3107, 3108, 3109, 3110, 3111, 3112]),
});

const nowMs = () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());
const hasCell = (list, x, y) => Array.isArray(list) && list.some((p) => Array.isArray(p) && p[0] === x && p[1] === y);
const hashSeed = (seed) => {
  let x = ((Number.isFinite(Number(seed)) ? (Math.trunc(Number(seed)) >>> 0) : 0) ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
};
const uniqCells = (list) => {
  const seen = new Set();
  return list.filter(([x, y]) => {
    const k = `${x},${y}`;
    if (x < 0 || y < 0 || x >= GRID_SIZE || y >= GRID_SIZE || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

export function generateGrid(profileId, seed = 0) {
  const pid = PROFILES[profileId] ? profileId : 'corridor_detour';
  const s = Number.isFinite(Number(seed)) ? Math.trunc(Number(seed)) : 0;
  const h = hashSeed(s + pid.length * 17);
  const pick = (sh, mod) => (h >>> sh) % mod;
  let start = [0, 0]; const goal = [4, 4]; let switchPos = null; let walls = []; let hazards = [];
  if (pid === 'corridor_detour') {
    const mode = Math.abs(s) % 2;
    start = [pick(0, 2), mode === 0 ? pick(2, 2) : 0];
    if (mode === 0) {
      const wx = 2 + (pick(4, 2) === 0 ? 0 : 1);
      for (let y = 0; y <= (wx === 2 ? 2 : 1); y += 1) walls.push([wx, y]);
      if (pick(6, 2) === 1) walls.push([1, 4]);
      if (pick(7, 2) === 1 && wx === 3) walls.push([1, 2]);
    } else {
      for (let x = 0; x <= 2; x += 1) walls.push([x, 2]);
      if (pick(5, 2) === 1) walls.push([0, 4]);
      if (pick(8, 2) === 1) walls.push([1, 3]);
    }
  } else if (pid === 'hazard_belt') {
    const gapX = 2 + pick(0, 3);
    start = [pick(3, 2), pick(5, 2)];
    for (let x = 0; x < GRID_SIZE; x += 1) if (x !== gapX) hazards.push([x, 2]);
    if (gapX === 2 && pick(7, 2) === 1) hazards.push([1, 3]);
    if (gapX >= 3 && pick(8, 2) === 1) walls.push([0, 4]);
    if (pick(9, 2) === 1) walls.push([0, 3]);
  } else {
    start = [1 + pick(0, 3), 1 + pick(2, 3)];
    if (start[0] === 4 && start[1] === 4) start = [3, 3];
    switchPos = [0, 0];
    if (pick(4, 2) === 1 && !(start[0] === 2 && start[1] === 0)) walls.push([2, 0]);
    if (pick(5, 2) === 1 && !(start[0] === 0 && start[1] === 3)) walls.push([0, 3]);
    if (pick(6, 2) === 1 && !(start[0] === 3 && start[1] === 2)) walls.push([3, 2]);
    if (pick(7, 2) === 1) walls.push([4, 0]);
  }
  const clean = (arr) => uniqCells(arr).filter(([x, y]) => !(x === start[0] && y === start[1]) && !(x === goal[0] && y === goal[1]) && !(switchPos && x === switchPos[0] && y === switchPos[1]));
  walls = clean(walls);
  hazards = clean(hazards).filter(([x, y]) => !hasCell(walls, x, y));
  return { profileId: pid, seed: s, size: GRID_SIZE, walls, hazards, switchPos, start, goal };
}

const makeObs = (grid, x, y, hasKey) => ({
  x, y, goalX: grid.goal[0], goalY: grid.goal[1], size: grid.size,
  walls: grid.walls, hazards: grid.hazards, switchPos: grid.switchPos, hasKey: Boolean(hasKey),
});

export function extractFeatures(obs) {
  const o = obs && typeof obs === 'object' ? obs : {};
  const size = Number.isFinite(o.size) && o.size > 0 && o.size <= 32 ? Math.trunc(o.size) : GRID_SIZE;
  if (!(Number.isFinite(o.x) && Number.isFinite(o.y))) {
    const out = {};
    for (const k of FEATURES) out[k] = o[k] ? 1 : 0;
    return out;
  }
  const walls = Array.isArray(o.walls) ? o.walls : [];
  const hazards = Array.isArray(o.hazards) ? o.hazards : [];
  const x = Math.trunc(o.x);
  const y = Math.trunc(o.y);
  const gx = Number.isFinite(o.goalX) ? Math.trunc(o.goalX) : x;
  const gy = Number.isFinite(o.goalY) ? Math.trunc(o.goalY) : y;
  const blk = (nx, ny) => nx < 0 || ny < 0 || nx >= size || ny >= size || hasCell(walls, nx, ny);
  const haz = (nx, ny) => nx >= 0 && ny >= 0 && nx < size && ny < size && hasCell(hazards, nx, ny);
  return {
    hasKey: o.hasKey ? 1 : 0,
    goalEast: gx > x ? 1 : 0, goalSouth: gy > y ? 1 : 0, goalWest: gx < x ? 1 : 0, goalNorth: gy < y ? 1 : 0,
    blockedE: blk(x + 1, y) ? 1 : 0, blockedS: blk(x, y + 1) ? 1 : 0,
    blockedW: blk(x - 1, y) ? 1 : 0, blockedN: blk(x, y - 1) ? 1 : 0,
    hazardE: haz(x + 1, y) ? 1 : 0, hazardS: haz(x, y + 1) ? 1 : 0,
  };
}

export function solveTraceBFS(grid) {
  if (!grid || !Array.isArray(grid.start) || !Array.isArray(grid.goal)) return { seed: 0, steps: [], solved: false, tokenCost: 0 };
  const size = Number.isFinite(grid.size) && grid.size > 0 ? grid.size : GRID_SIZE;
  const order = grid.profileId === 'corner_switch' ? ['W', 'N', 'S', 'E'] : (grid.profileId === 'hazard_belt' ? ['S', 'E', 'W', 'N'] : ['E', 'S', 'N', 'W']);
  const init = [grid.start[0], grid.start[1], grid.switchPos ? 0 : 1];
  const key = (x, y, k) => `${x},${y},${k}`;
  const queue = [init];
  const parent = new Map([[key(...init), null]]);
  let found = null;
  for (let head = 0; head < queue.length; head += 1) {
    const [x, y, k] = queue[head];
    if (x === grid.goal[0] && y === grid.goal[1] && k === 1) { found = key(x, y, k); break; }
    for (const action of order) {
      const [dx, dy] = DIRS[action];
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size || hasCell(grid.walls, nx, ny) || hasCell(grid.hazards, nx, ny)) continue;
      const nk = (k === 1 || (grid.switchPos && nx === grid.switchPos[0] && ny === grid.switchPos[1])) ? 1 : 0;
      const nKey = key(nx, ny, nk);
      if (!parent.has(nKey)) { parent.set(nKey, { prev: key(x, y, k), x, y, k, action, nextPos: [nx, ny] }); queue.push([nx, ny, nk]); }
    }
  }
  const steps = [];
  if (found !== null) {
    for (let cur = parent.get(found); cur; cur = parent.get(cur.prev)) {
      steps.push({ obs: makeObs(grid, cur.x, cur.y, cur.k === 1), action: cur.action, nextPos: cur.nextPos });
    }
    steps.reverse();
  }
  const tokenCost = 175 + steps.length * 18 + (grid.walls?.length || 0) * 10 + (grid.hazards?.length || 0) * 12;
  return { seed: grid.seed, steps, solved: found !== null, tokenCost };
}

export function getTrainingTraces(profileId) {
  const pid = PROFILES[profileId] ? profileId : 'corridor_detour';
  const traces = TRAINING_SEEDS[pid].map((seed) => solveTraceBFS(generateGrid(pid, seed)));
  return { profileId: pid, traces, totalTokens: traces.reduce((acc, t) => acc + t.tokenCost, 0) };
}

export function evalTree(tree, obs) {
  const f = extractFeatures(obs);
  let node = tree;
  for (let i = 0; i < 16 && node && !node.leaf; i += 1) node = f[node.feature] ? node.yes : node.no;
  return node && ACTIONS.includes(node.leaf) ? node.leaf : 'E';
}

export function induceReflexCode(traces, opts = {}) {
  const t0 = nowMs();
  const maxDepth = Math.min(4, Math.max(1, Math.trunc(opts.maxDepth || 4)));
  const samples = [];
  for (const tr of Array.isArray(traces) ? traces : []) {
    for (const st of Array.isArray(tr?.steps) ? tr.steps : []) {
      if (st && ACTIONS.includes(st.action)) samples.push({ f: extractFeatures(st.obs), y: st.action });
    }
  }
  const countLabels = (rows) => { const c = { N: 0, E: 0, S: 0, W: 0 }; for (const r of rows) c[r.y] += 1; return c; };
  const majority = (rows) => { const c = countLabels(rows); return ACTIONS.reduce((best, a) => (c[a] > c[best] ? a : best), 'E'); };
  const gini = (rows) => { if (!rows.length) return 0; const c = countLabels(rows); return 1 - ACTIONS.reduce((sum, a) => sum + (c[a] / rows.length) ** 2, 0); };
  const build = (rows, depth) => {
    if (!rows.length) return { leaf: 'E' };
    const baseG = gini(rows);
    if (baseG <= 1e-12 || depth >= maxDepth || rows.length < 2) return { leaf: majority(rows) };
    let bestGain = 1e-9;
    let best = null;
    for (const feat of FEATURES) {
      const yes = [];
      const no = [];
      for (const r of rows) (r.f[feat] ? yes : no).push(r);
      if (!yes.length || !no.length) continue;
      const gain = baseG - (yes.length * gini(yes) + no.length * gini(no)) / rows.length;
      if (gain > bestGain) { bestGain = gain; best = { feat, yes, no }; }
    }
    if (!best) return { leaf: majority(rows) };
    const yesNode = build(best.yes, depth + 1);
    const noNode = build(best.no, depth + 1);
    if (yesNode.leaf && noNode.leaf && yesNode.leaf === noNode.leaf) return { leaf: yesNode.leaf };
    return { feature: best.feat, yes: yesNode, no: noNode };
  };
  const tree = build(samples, 0);
  const usedSet = new Set();
  let ruleCount = 0;
  let actualDepth = 0;
  const walk = (n, d) => {
    if (n.leaf) { ruleCount += 1; if (d > actualDepth) actualDepth = d; return; }
    usedSet.add(n.feature);
    walk(n.yes, d + 1);
    walk(n.no, d + 1);
  };
  walk(tree, 0);
  const featuresUsed = FEATURES.filter((k) => usedSet.has(k));
  const exprMap = {
    hasKey: 'Boolean(o.hasKey)', goalEast: 'hasC ? (Number.isFinite(o.goalX) && o.goalX > o.x) : Boolean(o.goalEast)',
    goalSouth: 'hasC ? (Number.isFinite(o.goalY) && o.goalY > o.y) : Boolean(o.goalSouth)', goalWest: 'hasC ? (Number.isFinite(o.goalX) && o.goalX < o.x) : Boolean(o.goalWest)',
    goalNorth: 'hasC ? (Number.isFinite(o.goalY) && o.goalY < o.y) : Boolean(o.goalNorth)', blockedE: 'hasC ? isB(w, o.x + 1, o.y) : Boolean(o.blockedE)',
    blockedS: 'hasC ? isB(w, o.x, o.y + 1) : Boolean(o.blockedS)', blockedW: 'hasC ? isB(w, o.x - 1, o.y) : Boolean(o.blockedW)',
    blockedN: 'hasC ? isB(w, o.x, o.y - 1) : Boolean(o.blockedN)', hazardE: 'hasC ? isH(h, o.x + 1, o.y) : Boolean(o.hazardE)',
    hazardS: 'hasC ? isH(h, o.x, o.y + 1) : Boolean(o.hazardS)',
  };
  const emit = (n, pad) => (n.leaf ? [`${pad}return '${n.leaf}';`] : [
    `${pad}if (${n.feature}) {`, ...emit(n.yes, `${pad}  `), `${pad}}`, ...emit(n.no, pad),
  ]);
  const needsB = featuresUsed.some((k) => k.startsWith('blocked'));
  const needsH = featuresUsed.some((k) => k.startsWith('hazard'));
  const lines = ['function reflexPolicy(obs) {', "  const o = obs && typeof obs === 'object' ? obs : {};"];
  if (featuresUsed.length) {
    if (featuresUsed.some((k) => k !== 'hasKey')) lines.push('  const hasC = Number.isFinite(o.x) && Number.isFinite(o.y);');
    if (needsB || needsH) lines.push('  const s = Number.isFinite(o.size) && o.size > 0 && o.size <= 32 ? Math.trunc(o.size) : 5;');
    if (needsB) lines.push('  const w = Array.isArray(o.walls) ? o.walls : [];', '  const isB = (a, x, y) => x < 0 || y < 0 || x >= s || y >= s || a.some(p => p && p[0] === x && p[1] === y);');
    if (needsH) lines.push('  const h = Array.isArray(o.hazards) ? o.hazards : [];', '  const isH = (a, x, y) => x >= 0 && y >= 0 && x < s && y < s && a.some(p => p && p[0] === x && p[1] === y);');
    for (const feat of featuresUsed) lines.push(`  const ${feat} = ${exprMap[feat]};`);
  }
  lines.push(...emit(tree, '  '), '}');
  const code = lines.join('\n');
  const byteSize = typeof TextEncoder === 'function' ? new TextEncoder().encode(code).length : code.length;
  const hits = samples.filter((r) => {
    let n = tree;
    while (n && !n.leaf) n = r.f[n.feature] ? n.yes : n.no;
    return n && n.leaf === r.y;
  }).length;
  return { code, ruleCount, byteSize, depth: actualDepth, compileMs: Math.max(0.01, nowMs() - t0), accuracy: samples.length ? hits / samples.length : 1, featuresUsed, tree };
}

function checkBalancedDelims(src) {
  const stack = [];
  const pairs = { '(': ')', '{': '}', '[': ']' };
  const close = { ')': '(', '}': '{', ']': '[' };
  let q = null;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (q) { if (ch === '\\') { i += 1; continue; } if (ch === q) q = null; continue; }
    if (ch === '\'' || ch === '"' || ch === '`') { q = ch; continue; }
    if (pairs[ch]) stack.push(ch);
    else if (close[ch] && stack.pop() !== close[ch]) return false;
  }
  return q === null && stack.length === 0;
}

export function validateUserCode(code) {
  if (typeof code !== 'string' || !code.trim()) return { ok: false, reason: 'Code is empty.', blockedToken: null, warning: null };
  if (code.length > 8192) return { ok: false, reason: 'Code exceeds 8,192 byte safety cap.', blockedToken: null, warning: null };
  const stripped = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  if (/\\u[0-9a-fA-F]{4}|\\u\{|\\x[0-9a-fA-F]{2}/.test(stripped)) return { ok: false, reason: 'Blocked escape sequence in code.', blockedToken: 'escape', warning: null };
  let folded = stripped; let prev = '';
  while (prev !== folded) { prev = folded; folded = folded.replace(/(['"])([^'"]*)\1\s*\+\s*(['"])([^'"]*)\3/g, '$1$2$4$1'); }
  for (const tok of BLOCKED_TOKENS) {
    const re = new RegExp(`\\b${tok}\\b`);
    if (re.test(stripped) || re.test(folded)) return { ok: false, reason: `Blocked unsafe token: ${tok}`, blockedToken: tok, warning: null };
  }
  if (!/\bfunction\s+reflexPolicy\s*\(\s*(?:[A-Za-z_$][\w$]*(?:\s*=\s*[^)]*)?)?\s*\)/.test(stripped)) {
    return { ok: false, reason: 'Missing required `function reflexPolicy(obs)` signature.', blockedToken: null, warning: null };
  }
  if (!checkBalancedDelims(stripped)) return { ok: false, reason: 'Unbalanced brackets, parentheses, or quotes.', blockedToken: null, warning: null };
  const warning = /\bwhile\s*\(\s*(?:true|1)\s*\)|\bfor\s*\(\s*;\s*;\s*\)/.test(stripped)
    ? 'Infinite loop pattern detected; protected by 50ms Blob Worker kill-switch.' : null;
  return { ok: true, reason: '', blockedToken: null, warning };
}

function buildWorkerScript(code) {
  const shadow = 'fetch,XMLHttpRequest,WebSocket,importScripts,navigator,indexedDB,caches,Worker,setTimeout,setInterval,globalThis,self,postMessage,location,Reflect,Proxy,SharedArrayBuffer,Atomics,onmessage,onerror';
  return `'use strict';
const __A=["N","E","S","W"],__sA=(v)=>(__A.indexOf(v)!==-1?v:"E");
const __has=(a,x,y)=>Array.isArray(a)&&a.some(p=>p&&p[0]===x&&p[1]===y);
const __D={N:[0,-1],E:[1,0],S:[0,1],W:[-1,0]};
const __policy=(function(${shadow}){
${code}
return typeof reflexPolicy==="function"?reflexPolicy:null;
})();
onmessage=function(ev){if(!__policy){postMessage({ok:false,reason:"reflexPolicy is not a function."});return;}const d=ev.data||{};if(d.mode==="rollout"){const gs=Array.isArray(d.grids)?d.grids:[],mx=d.maxSteps||24,results=[];for(let i=0;i<gs.length;i+=1){const g=gs[i];let x=g.start[0],y=g.start[1],hasKey=!g.switchPos,solved=false,hitHazard=false;const steps=[];for(let s=0;s<mx;s+=1){const obs={x,y,goalX:g.goal[0],goalY:g.goal[1],size:g.size,walls:g.walls,hazards:g.hazards,switchPos:g.switchPos,hasKey};const action=__sA(__policy(obs)),dv=__D[action];let nx=x+dv[0],ny=y+dv[1];if(nx<0||ny<0||nx>=g.size||ny>=g.size||__has(g.walls,nx,ny)){nx=x;ny=y;}const hz=__has(g.hazards,nx,ny);steps.push({x,y,hasKey,action,nextX:nx,nextY:ny,hitHazard:hz});x=nx;y=ny;if(hz){hitHazard=true;break;}if(g.switchPos&&x===g.switchPos[0]&&y===g.switchPos[1])hasKey=true;if(x===g.goal[0]&&y===g.goal[1]&&hasKey){solved=true;break;}}results.push({seed:g.seed,grid:g,solved,hitHazard,steps,stepCount:steps.length,finalPos:[x,y]});}postMessage({ok:true,results});return;}const list=Array.isArray(d.obsList)?d.obsList:[],actions=new Array(list.length);for(let i=0;i<list.length;i+=1)actions[i]=__sA(__policy(list[i]));postMessage({ok:true,actions});};`;
}

function runInWorkerSandbox(code, payload, timeoutMs = 50, trackWorker = null) {
  const check = validateUserCode(code);
  if (!check.ok) return Promise.resolve({ ok: false, rolledBack: true, timedOut: false, actions: [], results: [], durationMs: 0, ...check });
  if (typeof Worker !== 'function' || typeof Blob !== 'function' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return Promise.resolve({ ok: false, rolledBack: true, timedOut: false, actions: [], results: [], durationMs: 0, reason: 'Blob Web Worker sandbox unavailable in this runtime.', blockedToken: null, warning: check.warning });
  }
  const limit = Number.isFinite(timeoutMs) && timeoutMs > 0 ? Math.min(500, timeoutMs) : 50;
  const t0 = nowMs();
  const url = URL.createObjectURL(new Blob([buildWorkerScript(code)], { type: 'text/javascript' }));
  let worker = null;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (worker) { try { worker.terminate(); } catch { /* noop */ } if (trackWorker) trackWorker(null, worker); worker = null; }
      try { URL.revokeObjectURL(url); } catch { /* noop */ }
      resolve({ ...res, durationMs: Math.max(0.01, nowMs() - t0), warning: check.warning, blockedToken: null });
    };
    const timer = setTimeout(() => finish({ ok: false, rolledBack: true, timedOut: true, actions: [], results: [], reason: `Worker killed after ${limit}ms timeout — rolled back.` }), limit);
    try {
      worker = new Worker(url);
      if (trackWorker) trackWorker(worker, null);
      worker.onmessage = (ev) => { const d = ev.data || {}; finish(d.ok === false ? { ok: false, rolledBack: true, timedOut: false, actions: [], results: [], reason: d.reason || 'Worker error — rolled back.' } : { ok: true, rolledBack: false, timedOut: false, reason: '', ...d }); };
      worker.onerror = (err) => finish({ ok: false, rolledBack: true, timedOut: false, actions: [], results: [], reason: err?.message || 'Worker runtime error — rolled back.' });
      worker.postMessage(payload);
    } catch (err) {
      finish({ ok: false, rolledBack: true, timedOut: false, actions: [], results: [], reason: err?.message || 'Worker failed to start — rolled back.' });
    }
  });
}

export function compilePolicyInSandbox(code, obsList = [], timeoutMs = 50) {
  return runInWorkerSandbox(code, { mode: 'obs', obsList: Array.isArray(obsList) ? obsList : [] }, timeoutMs);
}

export function evaluatePolicyOnSeeds(profileId, policyFn, seeds) {
  const pid = PROFILES[profileId] ? profileId : 'corridor_detour';
  const list = Array.isArray(seeds) ? seeds : HELD_OUT_SEEDS[pid];
  const fn = typeof policyFn === 'function' ? policyFn : () => 'E';
  let passCount = 0;
  const results = list.map((seed) => {
    const grid = generateGrid(pid, seed);
    let [x, y] = grid.start;
    let hasKey = !grid.switchPos;
    let solved = false;
    let hitHazard = false;
    const steps = [];
    for (let s = 0; s < MAX_ROLLOUT_STEPS; s += 1) {
      let raw = 'E';
      try { raw = fn(makeObs(grid, x, y, hasKey)); } catch { raw = 'E'; }
      const action = ACTIONS.includes(raw) ? raw : 'E';
      let nx = x + DIRS[action][0];
      let ny = y + DIRS[action][1];
      if (nx < 0 || ny < 0 || nx >= grid.size || ny >= grid.size || hasCell(grid.walls, nx, ny)) { nx = x; ny = y; }
      const hz = hasCell(grid.hazards, nx, ny);
      steps.push({ x, y, hasKey, action, nextX: nx, nextY: ny, hitHazard: hz });
      x = nx; y = ny;
      if (hz) { hitHazard = true; break; }
      if (grid.switchPos && x === grid.switchPos[0] && y === grid.switchPos[1]) hasKey = true;
      if (x === grid.goal[0] && y === grid.goal[1] && hasKey) { solved = true; break; }
    }
    if (solved) passCount += 1;
    return { seed, grid, solved, hitHazard, steps, stepCount: steps.length, finalPos: [x, y] };
  });
  return { passCount, total: list.length, passRate: list.length ? passCount / list.length : 0, tokensUsed: 0, results };
}

function renderGridSvg(grid, pathSteps = [], activeStep = null, pal = {}) {
  const cell = 44; const pad = 20; const size = grid.size || GRID_SIZE; const dim = pad * 2 + cell * size;
  const bg = pal.bgPage || '#FFFFFF'; const surf = pal.bgSurface || '#F6F7F8'; const line = pal.lineHairline || '#E5E7EB';
  const ink = pal.textHeading || '#111315'; const muted = pal.textMuted || '#525866'; const amber = pal.accentAmberBar || '#D97706';
  const amberSoft = pal.bgAmberSoft || '#FBF3E7'; const danger = pal.accentDanger || '#A33131'; const dangerSoft = pal.bgDangerSoft || '#FDF2F2';
  const cx = (x) => pad + x * cell + cell / 2; const cy = (y) => pad + y * cell + cell / 2;
  const svg = svgEl('svg', { viewBox: `0 0 ${dim} ${dim}`, class: 'pgm-grid-svg', role: 'img', 'aria-label': `${grid.profileId} seed ${grid.seed}` });
  svg.appendChild(svgEl('rect', { x: 0, y: 0, width: dim, height: dim, rx: 6, fill: bg }));
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const px = pad + x * cell; const py = pad + y * cell; const wall = hasCell(grid.walls, x, y); const haz = hasCell(grid.hazards, x, y);
    svg.appendChild(svgEl('rect', { x: px + 1, y: py + 1, width: cell - 2, height: cell - 2, rx: 4, fill: wall ? ink : (haz ? dangerSoft : surf), stroke: haz ? danger : line, 'stroke-width': haz ? 1.2 : 1 }));
    if (haz) svg.append(svgEl('line', { x1: px + 10, y1: py + 10, x2: px + cell - 10, y2: py + cell - 10, stroke: danger, 'stroke-width': 1.6, 'stroke-linecap': 'round' }), svgEl('line', { x1: px + cell - 10, y1: py + 10, x2: px + 10, y2: py + cell - 10, stroke: danger, 'stroke-width': 1.6, 'stroke-linecap': 'round' }));
  }
  const cnt = activeStep === null ? pathSteps.length : Math.min(pathSteps.length, activeStep);
  const visited = pathSteps.slice(0, cnt);
  const keyDone = Boolean(grid.switchPos && visited.some((s) => { const p = s.nextPos || [s.nextX, s.nextY]; return p[0] === grid.switchPos[0] && p[1] === grid.switchPos[1]; }));
  if (grid.switchPos) {
    const [sx, sy] = grid.switchPos;
    const kTxt = svgEl('text', { x: cx(sx), y: cy(sy) + 4, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 700, fill: keyDone ? muted : amber });
    kTxt.textContent = keyDone ? 'K✓' : 'K';
    svg.append(svgEl('rect', { x: cx(sx) - 11, y: cy(sy) - 11, width: 22, height: 22, rx: 4, fill: keyDone ? surf : amberSoft, stroke: keyDone ? muted : amber, 'stroke-width': 1.6, 'stroke-dasharray': keyDone ? '3 2' : null }), kTxt);
  }
  const [gx, gy] = grid.goal;
  svg.append(svgEl('circle', { cx: cx(gx), cy: cy(gy), r: 12, fill: 'none', stroke: ink, 'stroke-width': 2 }), svgEl('circle', { cx: cx(gx), cy: cy(gy), r: 5, fill: amber }));
  if (visited.length) {
    const pts = [`${cx(grid.start[0])},${cy(grid.start[1])}`, ...visited.map((s) => { const p = s.nextPos || [s.nextX, s.nextY]; return `${cx(p[0])},${cy(p[1])}`; })];
    if (pts.length > 1) svg.appendChild(svgEl('polyline', { points: pts.join(' '), fill: 'none', stroke: amber, 'stroke-width': 2.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  }
  const last = visited[visited.length - 1];
  const cur = last ? (last.nextPos || [last.nextX, last.nextY]) : grid.start;
  const lbl = svgEl('text', { x: pad, y: 12, 'font-size': 10, fill: muted, 'font-family': 'ui-monospace, Menlo, monospace' });
  lbl.textContent = `S(${grid.start[0]},${grid.start[1]}) → G(${gx},${gy})`;
  if (keyDone) svg.appendChild(svgEl('circle', { cx: cx(cur[0]), cy: cy(cur[1]), r: 10, fill: 'none', stroke: amber, 'stroke-width': 1.8 }));
  svg.append(svgEl('circle', { cx: cx(cur[0]), cy: cy(cur[1]), r: 7, fill: ink, stroke: bg, 'stroke-width': 2 }), lbl);
  return svg;
}

function makeLegend(isEn) {
  const sw = (bg, label, ring = false) => el('span', { className: 'pgm-legend-item' }, el('span', { className: 'pgm-legend-swatch', style: `background:${bg};${ring ? 'border:1.5px solid var(--text-heading,#111315);' : ''}` }), label);
  return el('div', { className: 'pgm-grid-legend' }, sw('var(--text-heading,#111315)', isEn ? 'Wall / Agent' : '墙体 / 智能体'), sw('var(--accent-danger,#A33131)', isEn ? 'Hazard' : '热区'), sw('var(--accent-amber-bar,#D97706)', isEn ? 'Key / Path' : '开关 / 轨迹'), sw('transparent', isEn ? 'Goal' : '终点', true));
}

export function mount(shellEl, ctx = {}) {
  if (!shellEl) return () => {};
  clearNode(shellEl);
  const lang = ctx.lang === 'en' ? 'en' : 'zh';
  const isEn = lang === 'en';
  const helpers = ctx.helpers || {};
  const reduced = prefersReducedMotion();
  const root = el('div', { className: 'pgm-root' });
  const headerEl = typeof helpers.createHeader === 'function'
    ? helpers.createHeader(RUNNER_META, lang, `4/4 ${isEn ? 'Traces' : '轨迹'}`)
    : el('div', { className: 'pgm-step-head' }, el('strong', { text: isEn ? RUNNER_META.titleEn : RUNNER_META.titleZh }));
  const profileBar = el('div', { className: 'pgm-profile-bar', role: 'group', 'aria-label': isEn ? 'Grid profile' : '网格场景' });
  const stepsWrap = el('div', { className: 'pgm-steps' });
  const benchSlot = el('div');
  root.append(headerEl, profileBar, stepsWrap);
  shellEl.appendChild(root);

  let activeProfile = 'corridor_detour'; let activeTraceIdx = 0; let activeSeedIdx = 0;
  let induced = null; let lastValidCode = ''; let evalResult = null;
  let playStep = 0; let playTimer = null; let disposed = false; let runSeq = 0;
  const activeWorkers = new Set();
  const stopPlay = () => { if (playTimer !== null) { clearInterval(playTimer); playTimer = null; } };
  const trackWorker = (addW, remW) => { if (addW) activeWorkers.add(addW); if (remW) activeWorkers.delete(remW); };
  const abortWorkers = () => { runSeq += 1; for (const w of activeWorkers) { try { w.terminate(); } catch { /* noop */ } } activeWorkers.clear(); };
  const palNow = () => (typeof helpers.getPalette === 'function' ? helpers.getPalette(root) : {});
  const stat = (l, v, c = '') => el('div', { className: 'pgm-stat' }, el('span', { className: 'pgm-stat-label', text: l }), el('span', { className: `pgm-stat-value pgm-tabular ${c}`, text: v }));
  const stepHead = (num, title, badge, cls = '') => el('div', { className: 'pgm-step-head' }, el('span', { className: 'pgm-step-num', text: num }), el('h4', { className: 'pgm-step-title', text: title }), el('span', { className: `pgm-step-badge ${cls}`, text: badge }));

  const s1GridBox = el('div', { className: 'pgm-grid-wrap' });
  const s1Tabs = el('div', { className: 'pgm-trace-tabs' });
  const s1Ledger = el('div', { className: 'pgm-ledger-box' });
  const s1Card = el('section', { className: 'pgm-step-card pgm-step-active' },
    stepHead('01', isEn ? 'Observe Slow Traces' : '观察慢思考轨迹', isEn ? 'Offline BFS' : '离线 BFS', 'pgm-amber'),
    el('p', { className: 'pgm-step-desc', text: isEn ? '4 deterministic BFS trajectories with simulated slow-thinking planning tokens.' : '4 条确定性 BFS 规划轨迹与模拟慢思考 Token 账本。' }),
    s1Tabs, el('div', { className: 'pgm-trace-layout' }, el('div', null, s1GridBox, makeLegend(isEn)), s1Ledger));

  const editorEl = el('textarea', { className: 'pgm-code-editor pgm-mono', rows: '15', spellcheck: 'false', 'aria-label': isEn ? 'Editable reflex JS code' : '可编辑的反射 JS 代码' });
  const s2Stats = el('div', { className: 'pgm-stat-row' });
  const s2Meta = el('div', { className: 'pgm-editor-meta pgm-muted pgm-mono' });
  const s2Alert = el('div', { className: 'pgm-compile-alert pgm-alert-ok' });
  const compileBtn = el('button', { type: 'button', className: 'pgm-btn pgm-btn-primary', text: isEn ? 'Compile & Test' : '编译并测试' });
  const reinduceBtn = el('button', { type: 'button', className: 'pgm-btn pgm-btn-subtle', text: isEn ? 'Reset Induced' : '还原诱导代码' });
  const killTestBtn = el('button', { type: 'button', className: 'pgm-btn pgm-btn-subtle', text: isEn ? 'Test 50ms Kill' : '测 50ms 强杀' });
  const s2Card = el('section', { className: 'pgm-step-card' },
    stepHead('02', isEn ? 'Compile Memory → Code' : '记忆编译为纯 JS 代码', 'Gini · 0 Weights', 'pgm-mono'),
    el('p', { className: 'pgm-step-desc', text: isEn ? 'Genuine Gini tree induction (<2 ms). Edits run in a Blob Web Worker (50ms timeout + rollback).' : '确定性 Gini 决策树实时诱导（<2 ms），编辑代码运行于独立 Blob Web Worker（50ms 超时强杀 + 回滚）。' }),
    s2Stats, el('div', { className: 'pgm-editor-wrap' }, editorEl, s2Meta),
    el('div', { className: 'pgm-btn-group' }, compileBtn, reinduceBtn, killTestBtn), s2Alert);

  const s3Stats = el('div', { className: 'pgm-stat-row' });
  const s3GridBox = el('div', { className: 'pgm-grid-wrap' });
  const s3Seeds = el('div', { className: 'pgm-seed-grid' });
  const scrubber = el('input', { type: 'range', className: 'pgm-scrubber', min: '0', max: '1', value: '0', 'aria-label': isEn ? 'Step scrubber' : '步进滑块' });
  const playBtn = el('button', { type: 'button', className: 'pgm-btn pgm-btn-primary', text: isEn ? 'Play' : '播放' });
  const resetPlayBtn = el('button', { type: 'button', className: 'pgm-btn pgm-btn-subtle', text: isEn ? 'Reset' : '重置' });
  const s3Status = el('p', { className: 'pgm-status-note pgm-tabular' });
  const s3Log = el('div', { className: 'pgm-step-log pgm-mono pgm-tabular' });
  const s3Card = el('section', { className: 'pgm-step-card' },
    stepHead('03', isEn ? 'Run 0-Token Reflex (12 Held-Out)' : '12 个未见种子 0 Token 实测', '0 Tokens', 'pgm-amber pgm-tabular'),
    benchSlot, s3Stats,
    el('div', { className: 'pgm-eval-layout' },
      el('div', null, s3GridBox, el('div', { className: 'pgm-playback-bar' }, playBtn, resetPlayBtn, scrubber), s3Status, s3Log),
      el('div', null, s3Seeds)));
  stepsWrap.append(s1Card, s2Card, s3Card);

  const setAlert = (k, msg) => { s2Alert.className = `pgm-compile-alert pgm-alert-${k}`; s2Alert.textContent = msg; };
  const setActiveCard = (card) => [s1Card, s2Card, s3Card].forEach((c) => c.classList.toggle('pgm-step-active', c === card));
  function renderStep1(bundle) {
    clearNode(s1Tabs);
    bundle.traces.forEach((tr, i) => s1Tabs.appendChild(el('button', { type: 'button', className: `pgm-trace-tab pgm-tabular${i === activeTraceIdx ? ' pgm-active' : ''}`, text: `${isEn ? 'Trace' : '轨迹'} #${i + 1} · S${tr.seed}`, onClick: () => { activeTraceIdx = i; setActiveCard(s1Card); renderStep1(bundle); } })));
    const tr = bundle.traces[activeTraceIdx] || bundle.traces[0];
    const grid = generateGrid(activeProfile, tr.seed);
    clearNode(s1GridBox); s1GridBox.appendChild(renderGridSvg(grid, tr.steps, null, palNow()));
    clearNode(s1Ledger);
    const row = (l, v, c = '') => el('div', { className: 'pgm-ledger-row' }, el('span', { className: 'pgm-ledger-label', text: l }), el('span', { className: `pgm-ledger-value pgm-tabular ${c}`, text: v }));
    s1Ledger.append(row(isEn ? 'Trace Seed' : '轨迹种子', `${tr.seed}`), row(isEn ? 'BFS Steps' : 'BFS 步数', `${tr.steps.length} · ${tr.solved ? (isEn ? 'Solved' : '已解') : '—'}`), row(isEn ? 'Simulated Trace Tokens' : '模拟单轨 Token', `${tr.tokenCost.toLocaleString('en-US')} tok`, 'pgm-amber'), row(isEn ? 'Total Slow-Thinking Cost' : '4 轨慢思考总量', `${bundle.totalTokens.toLocaleString('en-US')} tok`, 'pgm-amber'), row(isEn ? 'Walls / Hazards' : '墙体 / 热区', `${grid.walls.length} / ${grid.hazards.length}`), row(isEn ? 'Switch Key' : '折角开关', grid.switchPos ? `(${grid.switchPos[0]},${grid.switchPos[1]})` : (isEn ? 'None' : '无')));
  }
  function renderPlayback() {
    if (!evalResult || !evalResult.results.length) return;
    const item = evalResult.results[activeSeedIdx] || evalResult.results[0];
    playStep = Math.max(0, Math.min(playStep, item.steps.length));
    scrubber.max = String(item.steps.length); scrubber.value = String(playStep);
    clearNode(s3GridBox); s3GridBox.appendChild(renderGridSvg(item.grid, item.steps, playStep, palNow()));
    s3Status.textContent = `Seed ${item.seed} · ${item.solved ? (isEn ? 'PASS' : '通过') : (item.hitHazard ? (isEn ? 'HAZARD' : '触热区') : (isEn ? 'MAX STEPS' : '超步'))} · Step ${playStep}/${item.steps.length} · 0 Tokens`;
    const st = playStep > 0 ? item.steps[playStep - 1] : null;
    s3Log.textContent = st ? `t=${playStep}: (${st.x},${st.y}) key=${st.hasKey ? 1 : 0} → ${st.action} → (${st.nextX},${st.nextY})${st.hitHazard ? ' [HAZARD]' : ''}` : `t=0: start=(${item.grid.start[0]},${item.grid.start[1]}) goal=(${item.grid.goal[0]},${item.grid.goal[1]})`;
  }
  function renderStep3() {
    if (!evalResult) return;
    const avg = evalResult.results.reduce((a, r) => a + r.stepCount, 0) / Math.max(1, evalResult.total);
    clearNode(s3Stats); s3Stats.append(stat(isEn ? 'Held-Out Pass' : '未见种子通过率', `${evalResult.passCount}/${evalResult.total}`, evalResult.passRate >= 0.8 ? 'pgm-amber' : 'pgm-danger'), stat(isEn ? 'Runtime Tokens' : '运行期 Token', '0 Tokens'), stat(isEn ? 'Avg Steps' : '平均步数', avg.toFixed(1)));
    clearNode(s3Seeds);
    evalResult.results.forEach((r, idx) => s3Seeds.appendChild(el('button', { type: 'button', className: `pgm-seed-chip pgm-tabular ${r.solved ? 'pgm-pass' : 'pgm-fail'}${idx === activeSeedIdx ? ' pgm-selected' : ''}`, text: `S${r.seed} · ${r.solved ? `${r.stepCount}s` : (r.hitHazard ? 'HZ' : 'FAIL')}`, onClick: () => { stopPlay(); playBtn.textContent = isEn ? 'Play' : '播放'; activeSeedIdx = idx; playStep = r.steps.length; setActiveCard(s3Card); renderStep3(); } })));
    renderPlayback();
  }

  function loadProfile(pid) {
    abortWorkers(); stopPlay(); playBtn.textContent = isEn ? 'Play' : '播放';
    activeProfile = pid; activeTraceIdx = 0; activeSeedIdx = 0; setActiveCard(s1Card);
    profileBar.querySelectorAll('.pgm-profile-btn').forEach((b) => b.classList.toggle('pgm-active', b.dataset.pid === pid));
    const bundle = getTrainingTraces(pid);
    renderStep1(bundle);
    induced = induceReflexCode(bundle.traces);
    lastValidCode = induced.code; editorEl.value = induced.code;
    clearNode(s2Stats);
    s2Stats.append(stat(isEn ? 'Rules' : '规则数', `${induced.ruleCount}`), stat(isEn ? 'Size' : '字节体积', `${induced.byteSize} B · 0 W`), stat(isEn ? 'Depth' : '树深度', `${induced.depth}`), stat(isEn ? 'Compile' : '编译耗时', `${induced.compileMs.toFixed(2)} ms`, 'pgm-amber'), stat(isEn ? 'Train Acc' : '训练拟合', `${Math.round(induced.accuracy * 100)}%`));
    s2Meta.textContent = `${isEn ? 'Features' : '特征'}: ${induced.featuresUsed.join(', ') || 'none'}`;
    setAlert('ok', isEn ? `Induced ${induced.ruleCount} rules (${induced.byteSize} B) from 4 BFS traces in ${induced.compileMs.toFixed(2)} ms.` : `已从 4 条 BFS 轨迹诱导 ${induced.ruleCount} 条规则（${induced.byteSize} B），耗时 ${induced.compileMs.toFixed(2)} ms。`);
    const sampleObs = bundle.traces[0]?.steps[0]?.obs || {};
    if (typeof helpers.measureBatchUs === 'function') {
      const bench = helpers.measureBatchUs(() => ACTIONS.indexOf(evalTree(induced.tree, sampleObs)), { minIters: 2000, maxIters: 16000, stopMs: 10, maxMs: 14 });
      clearNode(benchSlot);
      if (typeof helpers.createBenchStrip === 'function') benchSlot.appendChild(helpers.createBenchStrip(bench, lang));
    }
    evalResult = evaluatePolicyOnSeeds(pid, (obs) => evalTree(induced.tree, obs), HELD_OUT_SEEDS[pid]);
    playStep = evalResult.results[0]?.steps.length || 0;
    renderStep3();
  }

  for (const pid of PROFILE_IDS) {
    const p = PROFILES[pid];
    profileBar.appendChild(el('button', { type: 'button', className: `pgm-profile-btn${pid === activeProfile ? ' pgm-active' : ''}`, 'data-pid': pid, text: isEn ? p.labelEn : p.labelZh, title: isEn ? p.descEn : p.descZh, onClick: () => loadProfile(pid) }));
  }

  async function runUserCode(code) {
    abortWorkers(); const mySeq = runSeq; setActiveCard(s2Card);
    const grids = HELD_OUT_SEEDS[activeProfile].map((seed) => generateGrid(activeProfile, seed));
    const res = await runInWorkerSandbox(code, { mode: 'rollout', grids, maxSteps: MAX_ROLLOUT_STEPS }, 50, trackWorker);
    if (disposed || mySeq !== runSeq) return;
    if (!res.ok) { editorEl.value = lastValidCode; setAlert('error', isEn ? `${res.reason} Restored last valid code.` : `${res.reason} 已自动回滚至上次有效代码。`); return; }
    lastValidCode = code;
    const editedBytes = typeof TextEncoder === 'function' ? new TextEncoder().encode(code).length : code.length;
    s2Meta.textContent = `${isEn ? 'Edited' : '已编辑'} · ${editedBytes} B · 0 W`;
    const results = Array.isArray(res.results) ? res.results : [];
    const passCount = results.filter((r) => r.solved).length;
    evalResult = { passCount, total: results.length, passRate: results.length ? passCount / results.length : 0, tokensUsed: 0, results };
    setAlert(res.warning ? 'warn' : 'ok', isEn ? `Sandbox PASS in ${res.durationMs.toFixed(1)} ms · ${passCount}/${results.length} held-out solved at 0 Tokens.${res.warning ? ` (${res.warning})` : ''}` : `沙箱执行通过（${res.durationMs.toFixed(1)} ms）· ${passCount}/${results.length} 未见种子 0 Token 通过。${res.warning ? `（${res.warning}）` : ''}`);
    activeSeedIdx = 0; playStep = evalResult.results[0]?.steps.length || 0; setActiveCard(s3Card); renderStep3();
  }

  compileBtn.addEventListener('click', () => { void runUserCode(editorEl.value); });
  reinduceBtn.addEventListener('click', () => { loadProfile(activeProfile); setActiveCard(s2Card); });
  killTestBtn.addEventListener('click', () => { editorEl.value = 'function reflexPolicy(obs) {\n  while (true) {}\n  return "E";\n}'; void runUserCode(editorEl.value); });
  scrubber.addEventListener('input', () => { stopPlay(); playBtn.textContent = isEn ? 'Play' : '播放'; playStep = Number(scrubber.value) || 0; setActiveCard(s3Card); renderPlayback(); });
  resetPlayBtn.addEventListener('click', () => { stopPlay(); playBtn.textContent = isEn ? 'Play' : '播放'; playStep = 0; setActiveCard(s3Card); renderPlayback(); });
  playBtn.addEventListener('click', () => {
    setActiveCard(s3Card);
    if (playTimer !== null) { stopPlay(); playBtn.textContent = isEn ? 'Play' : '播放'; return; }
    const item = evalResult?.results[activeSeedIdx];
    if (!item || !item.steps.length) return;
    if (reduced) { playStep = item.steps.length; renderPlayback(); return; }
    if (playStep >= item.steps.length) playStep = 0;
    playBtn.textContent = isEn ? 'Pause' : '暂停';
    playTimer = setInterval(() => {
      if (disposed) { stopPlay(); return; }
      playStep += 1; renderPlayback();
      if (playStep >= item.steps.length) { stopPlay(); playBtn.textContent = isEn ? 'Play' : '播放'; }
    }, 260);
  });

  loadProfile(activeProfile);
  return () => { if (disposed) return; disposed = true; stopPlay(); abortWorkers(); };
}
