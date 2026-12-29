/* CodeModels v3 — Model Card Slide-Over Drawer (S3: drawer.js)
 * Owns ONLY its dedicated layer inside #overlay-root:
 *   <div class="ov-layer ov-layer--drawer" data-ov="model-drawer" hidden></div>
 *
 * Exports:
 *   - mountModelDrawer(overlayRootEl)
 *   - syncModelDrawer(state)
 *
 * Architecture & Safety:
 * - Zero direct playground module imports (strictly uses getPlaygroundHost()).
 * - Pure DOM construction via el() and text nodes (zero raw HTML string sinks).
 * - Strict relative .js imports; zero banned colors; zero leaked rAF/ResizeObserver.
 * - Unmounts active playground on tab switch, model change, lang/theme change,
 *   overlay close, and DOM teardown.
 */

import {
  MAX_COMPARE,
  closeOverlay,
  getPlaygroundHost,
  setModelDrawerTab,
  toggleCompare,
  toggleSaved,
} from '../core/state.js';
import {
  bindFocusTrap,
  clearNode,
  copyText,
  el,
  formatInt,
  formatLatencyUs,
  isFiniteNum,
  safeUrl,
  showToast,
} from '../core/dom.js';
import {
  getArtifactSource,
  getModelById,
} from '../data/models.js';

const COPY = {
  zh: {
    dialogLoadingTitle: '正在加载模型卡片…',
    dialogLoadingText: '正在读取已核验的纯代码模型目录数据，请稍候。',
    dialogNotFoundTitle: '未找到指定模型',
    dialogNotFoundText: (id) => `目录中不存在 ID 为「${id}」的模型条目，可能已移出或链接有误。`,
    dialogClose: '关闭模型卡片',
    save: '☆ 收藏',
    saved: '★ 已收藏',
    saveAria: (name) => `收藏模型 ${name}`,
    unsaveAria: (name) => `取消收藏 ${name}`,
    savedToast: (name) => `已加入收藏夹：${name}`,
    unsavedToast: (name) => `已移出收藏夹：${name}`,
    compareAdd: '+ 对比',
    compareAdded: '✓ 已对比',
    compareAddAria: (name) => `将 ${name} 加入对比`,
    compareRemoveAria: (name) => `将 ${name} 移出对比`,
    compareLimitToast: (max) => `最多同时对比 ${max} 个模型`,
    compareAddedToast: (name) => `已加入对比：${name}`,
    compareRemovedToast: (name) => `已移出对比：${name}`,
    tabsAria: '模型卡片视图切换',
    tabOverview: '概览与核验',
    tabCode: '源码与复现',
    tabRun: '0-Token 试跑',
    highlightLabel: '核心实测 / 指标',
    kvTier: '收录层级',
    kvDebutEra: '首发时间 / 代际',
    kvFormatLang: '产物格式 / 语言',
    kvVerify: '核验状态',
    kvCommit: '锁定 Commit (40位)',
    kvBenchmarks: '覆盖公开榜单',
    kvLoc: '核心代码行数',
    kvLatency: 'M1 Max 延迟 P50',
    kvLicenseStars: '许可证 / Star',
    tierL1: 'L1 · 纯代码成品',
    tierL2: 'L2 · 离线工厂',
    verifyM1: '✓ M1 Max 实测',
    verifySmoke: '冒烟复现',
    verifyAudit: '代码审计',
    eraGen3: '2026 Agent 无限拟合',
    eraGen2: '2023–25 LLM 函数进化',
    eraGen1: '2014–22 经典白盒基石',
    guaranteeWeightsZero: '0 权重',
    guaranteeWeightsNonZero: '含权重（需核验）',
    guaranteeTokensZero: '0 Token',
    guaranteeTokensNonZero: (n) => `${n} Token`,
    guaranteeOfflineYes: '断网可审计',
    guaranteeOfflineNo: '需联网（需核验）',
    secSummary: '模型能力说明',
    secCaveat: '运行边界与局限披露',
    secLookup: '静态查表说明',
    secTags: '能力标签',
    secLinks: '源码直达链接',
    linkEntrypoint: '查看入口源码 ↗',
    linkRepo: '打开 GitHub 仓库 ↗',
    copy: '复制',
    copiedShort: '✓ 已复制',
    copiedToast: '已复制',
    copiedShaToast: '已复制 40 位 Commit SHA',
    copiedCodeToast: '已复制源码',
    copiedCmdToast: '已复制命令',
    copyCmd: '复制命令',
    copyCode: '复制源码',
    copyShaAria: '复制完整 Commit SHA',
    badgeFullSource: '完整源码',
    badgeCoreSource: '核心源码',
    linesUnit: (n) => `${n} 行`,
    locUnit: (n) => `${formatInt(n)} 行`,
    offlineTitle: '本地 / 离线工具链复现（无浏览器直跑内核）',
    offlineBody: (lang) =>
      `该模型依赖本地${lang ? ` ${lang} ` : ''}工具链或完整仓库环境运行，当前页面不提供伪造的浏览器试跑器。请使用下方单行命令在本地克隆核验，或前往 GitHub 查看入口源码。`,
    secSourceCode: '核验源码摘录',
    secNoSource: '暂无内嵌源码快照，请通过下方链接直接审计 GitHub 固定 Commit 入口文件。',
    secDeploy: '本地复现 / 部署命令',
    secVerify: '断网 AST 与零权重门禁校验',
    playgroundErrorTitle: '浏览器试跑内核挂载失败',
    playgroundErrorBody: '请切换到「源码与复现」标签查看源码与本地复现命令。',
  },
  en: {
    dialogLoadingTitle: 'Loading model card…',
    dialogLoadingText: 'Reading verified pure-code catalog metadata. Please wait.',
    dialogNotFoundTitle: 'Model not found',
    dialogNotFoundText: (id) => `No catalog entry matches ID "${id}". It may have been removed or the link is invalid.`,
    dialogClose: 'Close model card',
    save: '☆ Save',
    saved: '★ Saved',
    saveAria: (name) => `Bookmark ${name}`,
    unsaveAria: (name) => `Remove bookmark for ${name}`,
    savedToast: (name) => `Saved: ${name}`,
    unsavedToast: (name) => `Removed from saved: ${name}`,
    compareAdd: '+ Compare',
    compareAdded: '✓ Added',
    compareAddAria: (name) => `Add ${name} to compare`,
    compareRemoveAria: (name) => `Remove ${name} from compare`,
    compareLimitToast: (max) => `Compare supports up to ${max} models`,
    compareAddedToast: (name) => `Added to compare: ${name}`,
    compareRemovedToast: (name) => `Removed from compare: ${name}`,
    tabsAria: 'Model card view tabs',
    tabOverview: 'Overview & Proof',
    tabCode: 'Source & Repro',
    tabRun: '0-Token Playground',
    highlightLabel: 'Highlight Metric',
    kvTier: 'Catalog Tier',
    kvDebutEra: 'Debut / Era',
    kvFormatLang: 'Format / Language',
    kvVerify: 'Verification',
    kvCommit: 'Pinned Commit (40-char)',
    kvBenchmarks: 'Covered Benchmarks',
    kvLoc: 'Core LOC',
    kvLatency: 'M1 Max P50 Latency',
    kvLicenseStars: 'License / Stars',
    tierL1: 'L1 · Pure Code Artifact',
    tierL2: 'L2 · Offline Factory',
    verifyM1: '✓ M1 Max Benchmarked',
    verifySmoke: 'Smoke Reproduced',
    verifyAudit: 'Code Audited',
    eraGen3: '2026 Agent Fitting',
    eraGen2: '2023–25 LLM Evolution',
    eraGen1: '2014–22 Classic White-Box',
    guaranteeWeightsZero: '0 Weights',
    guaranteeWeightsNonZero: 'Weights Reported (Audit)',
    guaranteeTokensZero: '0 API Tokens',
    guaranteeTokensNonZero: (n) => `${n} Tokens`,
    guaranteeOfflineYes: 'Air-Gapped Auditable',
    guaranteeOfflineNo: 'Network Flagged (Audit)',
    secSummary: 'Capabilities Summary',
    secCaveat: 'Runtime Caveat & Boundaries',
    secLookup: 'Static Lookup Table Disclosure',
    secTags: 'Tags',
    secLinks: 'Direct Source Links',
    linkEntrypoint: 'Open Entrypoint Source ↗',
    linkRepo: 'Open GitHub Repo ↗',
    copy: 'Copy',
    copiedShort: '✓ Copied',
    copiedToast: 'Copied',
    copiedShaToast: 'Copied 40-char commit SHA',
    copiedCodeToast: 'Copied source code',
    copiedCmdToast: 'Copied command',
    copyCmd: 'Copy command',
    copyCode: 'Copy source',
    copyShaAria: 'Copy full commit SHA',
    badgeFullSource: 'Full Source',
    badgeCoreSource: 'Core Source',
    linesUnit: (n) => `${n} lines`,
    locUnit: (n) => `${formatInt(n)} LOC`,
    offlineTitle: 'Local / Offline Toolchain Repro (No Browser Runner)',
    offlineBody: (lang) =>
      `This entry requires a local${lang ? ` ${lang}` : ''} toolchain or full repository checkout. No fake browser runner is shown; use the command below or open the pinned GitHub entrypoint directly.`,
    secSourceCode: 'Audited Source Snapshot',
    secNoSource: 'No embedded source snapshot is bundled. Audit the pinned GitHub entrypoint using the link below.',
    secDeploy: 'Local Repro / Deploy Command',
    secVerify: 'Air-Gapped AST & Zero-Weight Audit',
    playgroundErrorTitle: 'Playground runner failed to mount',
    playgroundErrorBody: 'Switch to Source & Repro to inspect the code and local repro command.',
  },
};

const FORMAT_LABELS = {
  zh: {
    python: '纯 Python',
    c_cpp: 'C / C++',
    assembly: '汇编 (Assembly)',
    symbolic_formula: '符号公式',
    rule_tree: '显式规则树',
    asp_logic: 'ASP 逻辑程序',
    rust: 'Rust',
    wasm: 'WebAssembly',
    js_ts: 'JS / TS',
    multi_lang: '多语言混合',
    julia: 'Julia',
    formula: '解析公式',
    asm: '汇编',
  },
  en: {
    python: 'Pure Python',
    c_cpp: 'C / C++',
    assembly: 'Assembly',
    symbolic_formula: 'Symbolic Formula',
    rule_tree: 'Rule Tree',
    asp_logic: 'ASP Logic',
    rust: 'Rust',
    wasm: 'WebAssembly',
    js_ts: 'JS / TS',
    multi_lang: 'Multi-language',
    julia: 'Julia',
    formula: 'Closed-form Formula',
    asm: 'Assembly',
  },
};

const BENCH_LABELS = {
  zh: {
    imagenet_cifar: 'ImageNet / CIFAR-100',
    face_svg: '300-W 人脸 / 矢量图形',
    smoltalk: 'SmolTalkBench 对话',
    atari_go: 'Atari-104 / 19路围棋',
    mujoco_gym: 'MuJoCo / Gym 控制',
    binpack_or: 'OR-Lib 装箱 / TSP',
    srbench_feynman: 'SRBench / 费曼方程',
    math_bounds: 'Cap-Set / 数学极值界',
    llvm_bbob: 'LLVM Sort / BBOB',
    tabular_uci: 'UCI / OpenML 表格',
    world_minigrid: 'MiniGrid / 世界规划',
  },
  en: {
    imagenet_cifar: 'ImageNet / CIFAR-100',
    face_svg: '300-W Face / Vector SVG',
    smoltalk: 'SmolTalkBench Chat',
    atari_go: 'Atari-104 / 19×19 Go',
    mujoco_gym: 'MuJoCo / Gym Control',
    binpack_or: 'OR-Lib BinPack / TSP',
    srbench_feynman: 'SRBench / Feynman Eq.',
    math_bounds: 'Cap-Set / Math Bounds',
    llvm_bbob: 'LLVM Sort / BBOB',
    tabular_uci: 'UCI / OpenML Tabular',
    world_minigrid: 'MiniGrid / World Plan',
  },
};

/* Pure-JS lightweight syntax tokenizer (pure DOM nodes, monochrome + amber + crimson) */
const KEYWORDS_PY = new Set([
  'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def',
  'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if',
  'import', 'in', 'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise',
  'return', 'try', 'while', 'with', 'yield',
]);

const KEYWORDS_C_JS = new Set([
  'auto', 'break', 'case', 'catch', 'class', 'const', 'continue', 'default',
  'delete', 'do', 'else', 'enum', 'export', 'extends', 'extern', 'for',
  'function', 'goto', 'if', 'import', 'in', 'inline', 'instanceof', 'let',
  'namespace', 'new', 'of', 'operator', 'public', 'private', 'protected',
  'register', 'return', 'sizeof', 'static', 'struct', 'switch', 'template',
  'this', 'throw', 'try', 'typedef', 'typename', 'typeof', 'using', 'var',
  'virtual', 'while', 'yield', 'async', 'await',
]);

const TYPES_ALL = new Set([
  'int', 'float', 'double', 'char', 'void', 'bool', 'long', 'short', 'signed',
  'unsigned', 'size_t', 'uint8_t', 'uint32_t', 'uint64_t', 'int32_t', 'int64_t',
  'str', 'bytes', 'dict', 'list', 'tuple', 'set', 'Dict', 'List', 'Tuple',
  'Set', 'Optional', 'Any', 'Union', 'Callable', 'Iterable', 'Sequence', 'Mapping',
  'math', 'typing',
]);

const CONSTS_ALL = new Set([
  'True', 'False', 'None', 'true', 'false', 'null', 'undefined', 'NaN', 'Infinity',
]);

function isPythonLang(lang) {
  const s = String(lang || '').toLowerCase();
  return s.includes('python') || s === 'py';
}

function getLineTokenRegex(isPy) {
  return isPy
    ? /(#[^\n]*|"""(?:\\.|[^\\])*?"""|'''(?:\\.|[^\\])*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|0[xX][0-9a-fA-F]+|\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b|\b[A-Za-z_]\w*\b|[+\-*/%=<>!&|^~]+|[@.,:;()[\]{}])/g
    : /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|0[xX][0-9a-fA-F]+|\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b|\b[A-Za-z_]\w*\b|[+\-*/%=<>!&|^~?]+|[.,:;()[\]{}])/g;
}

function classifyToken(tok, line, endIdx, isPy, prevWord) {
  if (isPy && tok.startsWith('#')) return 'com';
  if (!isPy && (tok.startsWith('//') || tok.startsWith('/*'))) return 'com';
  const c0 = tok.charAt(0);
  if (c0 === '"' || c0 === "'" || c0 === '`') return 'str';
  if (/^(?:0[xX][0-9a-fA-F]+|\d)/.test(tok)) return 'num';
  if (/^[A-Za-z_]/.test(tok)) {
    const kwSet = isPy ? KEYWORDS_PY : KEYWORDS_C_JS;
    if (kwSet.has(tok)) return 'kw';
    if (CONSTS_ALL.has(tok)) return 'const';
    if (TYPES_ALL.has(tok)) return 'type';
    if (prevWord === 'def' || prevWord === 'function' || prevWord === 'class') return 'fn';
    if (/^[A-Z][A-Z0-9_]{2,}$/.test(tok)) return 'const';
    let look = endIdx;
    while (look < line.length && line.charAt(look) === ' ') look += 1;
    if (line.charAt(look) === '(') return 'fn';
    return null;
  }
  if (/^[+\-*/%=<>!&|^~?]+$/.test(tok)) return 'op';
  return null;
}

function buildHighlightedLine(line, lineNum, isPy) {
  const srcNode = el('span', { className: 'ov-code-src' });
  if (!line.length) {
    srcNode.appendChild(document.createTextNode('\u00A0'));
  } else {
    const rx = getLineTokenRegex(isPy);
    let lastIndex = 0;
    let prevWord = '';
    let match;
    while ((match = rx.exec(line)) !== null) {
      if (match.index > lastIndex) {
        srcNode.appendChild(document.createTextNode(line.slice(lastIndex, match.index)));
      }
      const tok = match[0];
      const endIdx = match.index + tok.length;
      const cls = classifyToken(tok, line, endIdx, isPy, prevWord);
      if (cls) {
        srcNode.appendChild(el('span', { className: `ov-tok-${cls}`, text: tok }));
      } else {
        srcNode.appendChild(document.createTextNode(tok));
      }
      if (/^[A-Za-z_]\w*$/.test(tok)) {
        prevWord = tok;
      } else if (!/^\s+$/.test(tok)) {
        prevWord = '';
      }
      lastIndex = endIdx;
    }
    if (lastIndex < line.length) {
      srcNode.appendChild(document.createTextNode(line.slice(lastIndex)));
    }
  }
  return el('span', { className: 'ov-code-line' },
    el('span', { className: 'ov-code-ln', 'aria-hidden': 'true', text: String(lineNum) }),
    srcNode
  );
}

function buildHighlightedCodeBlock(source, language) {
  const normalized = String(source || '').replace(/\r\n?/g, '\n');
  const lines = normalized.endsWith('\n')
    ? normalized.slice(0, -1).split('\n')
    : normalized.split('\n');
  const isPy = isPythonLang(language);
  const codeEl = el('code');
  lines.forEach((line, idx) => {
    codeEl.appendChild(buildHighlightedLine(line, idx + 1, isPy));
  });
  return {
    node: el('div', { className: 'ov-code-wrap' },
      el('pre', { className: 'ov-code-pre' }, codeEl)
    ),
    lineCount: lines.length,
  };
}

function isSourceComplete(artifact, lineCount) {
  if (!artifact) return false;
  if (artifact.is_complete === true) return true;
  if (artifact.is_excerpt === true) return false;
  const declaredLoc = Number(artifact.loc);
  if (Number.isFinite(declaredLoc) && lineCount + 2 < declaredLoc) return false;
  const pathStr = String(artifact.path || '');
  if (pathStr.startsWith('benchmarks/artifacts/')) return true;
  return false;
}

function getCopy(lang) {
  return lang === 'en' ? COPY.en : COPY.zh;
}

function formatLangPair(model, lang) {
  const fmtDict = lang === 'en' ? FORMAT_LABELS.en : FORMAT_LABELS.zh;
  const fmtText = model.artifact_format ? (fmtDict[model.artifact_format] || model.artifact_format) : '';
  const rawLang = String(model.language || '').trim();
  if (!fmtText && !rawLang) return '—';
  if (!fmtText) return rawLang;
  if (!rawLang) return fmtText;
  const fl = fmtText.toLowerCase();
  const ll = rawLang.toLowerCase();
  if (fl.includes(ll) || ll.includes(fl)) {
    return rawLang.length >= fmtText.length ? rawLang : fmtText;
  }
  return `${fmtText} · ${rawLang}`;
}

function formatEra(era, copy) {
  if (era === 'gen3_2026') return copy.eraGen3;
  if (era === 'gen2_llm') return copy.eraGen2;
  if (era === 'gen1_classic') return copy.eraGen1;
  return era || '';
}

function formatVerify(tier, copy) {
  if (tier === 'benchmarked_m1max') return copy.verifyM1;
  if (tier === 'smoke_reproduced') return copy.verifySmoke;
  if (tier === 'code_audited') return copy.verifyAudit;
  return tier || '—';
}

function formatBenchmarks(benchmarks, lang) {
  if (!Array.isArray(benchmarks) || benchmarks.length === 0) return '—';
  const dict = lang === 'en' ? BENCH_LABELS.en : BENCH_LABELS.zh;
  return benchmarks.map((b) => dict[b] || String(b)).join(' · ');
}

function resolveRunnerAvailable(model) {
  if (!model || model.runnable !== true) return false;
  const host = getPlaygroundHost();
  return Boolean(host && typeof host.hasRunner === 'function' && host.hasRunner(model.id));
}

function buildKvCell(label, valueNodeOrText) {
  const valEl = valueNodeOrText instanceof Node
    ? el('div', { className: 'ov-kv-value' }, valueNodeOrText)
    : el('div', { className: 'ov-kv-value tabular-nums', text: valueNodeOrText });
  return el('div', { className: 'ov-kv' },
    el('span', { className: 'ov-kv-label', text: label }),
    valEl
  );
}

/* Module-local persistent layer state */
let layerEl = null;
let drawerEl = null;
let saveBtnEl = null;
let compareBtnEl = null;
let closeBtnEl = null;
let tabsEl = null;
let bodyEl = null;
let panelEl = null;

let unbindFocusTrap = null;
let activePlaygroundEl = null;
let activePlaygroundModelId = null;
let activePlaygroundLang = null;
let activePlaygroundTheme = null;

let lastShellKey = '';
let lastBodyKey = '';
let lastTabSetKey = '';
let lastHeaderModelId = null;
let lastHeaderActionKey = '';
let lastSyncFingerprint = '';

function unmountActivePlayground() {
  if (!activePlaygroundEl) return;
  const host = getPlaygroundHost();
  const target = activePlaygroundEl;
  activePlaygroundEl = null;
  activePlaygroundModelId = null;
  activePlaygroundLang = null;
  activePlaygroundTheme = null;
  try {
    if (host && typeof host.unmount === 'function') {
      host.unmount(target);
    }
  } catch (err) {
    console.error('[CodeModels drawer] playground unmount error', err);
  }
}

function releaseTrap() {
  if (typeof unbindFocusTrap === 'function') {
    try {
      unbindFocusTrap();
    } catch {
      // Ignore cleanup errors
    }
  }
  unbindFocusTrap = null;
}

function teardownDrawerContent() {
  unmountActivePlayground();
  releaseTrap();
  if (layerEl) {
    clearNode(layerEl);
    layerEl.hidden = true;
  }
  drawerEl = null;
  saveBtnEl = null;
  compareBtnEl = null;
  closeBtnEl = null;
  tabsEl = null;
  bodyEl = null;
  panelEl = null;
  lastShellKey = '';
  lastBodyKey = '';
  lastTabSetKey = '';
  lastHeaderModelId = null;
  lastHeaderActionKey = '';
  lastSyncFingerprint = '';
}

function focusNodeSafe(target) {
  if (!target || typeof target.focus !== 'function') return;
  try {
    target.focus({ preventScroll: true });
  } catch {
    target.focus();
  }
}

function focusDrawerEntry() {
  focusNodeSafe(closeBtnEl || drawerEl);
}

function restoreDrawerFocus(spec) {
  if (!spec || !drawerEl) return;
  let target = null;
  if (spec.kind === 'save') {
    target = saveBtnEl;
  } else if (spec.kind === 'compare') {
    target = compareBtnEl;
  } else if (spec.kind === 'tab' && tabsEl) {
    target = [...tabsEl.querySelectorAll('[role="tab"]')].find(
      (btn) => btn.getAttribute('data-tab') === spec.tab
    ) || null;
  } else if (spec.kind === 'id' && spec.id) {
    const candidate = document.getElementById(spec.id);
    if (candidate && drawerEl.contains(candidate)) {
      target = candidate;
    }
  }
  if (target) {
    focusNodeSafe(target);
  } else {
    focusDrawerEntry();
  }
}

function updateHeaderActionButtons(model, isSaved, isCompared, copy) {
  const modelName = model.name || model.id;
  if (saveBtnEl) {
    saveBtnEl.textContent = isSaved ? copy.saved : copy.save;
    saveBtnEl.setAttribute('aria-pressed', isSaved ? 'true' : 'false');
    saveBtnEl.setAttribute('aria-label', isSaved ? copy.unsaveAria(modelName) : copy.saveAria(modelName));
    saveBtnEl.classList.toggle('is-active', isSaved);
  }
  if (compareBtnEl) {
    compareBtnEl.textContent = isCompared ? copy.compareAdded : copy.compareAdd;
    compareBtnEl.setAttribute('aria-pressed', isCompared ? 'true' : 'false');
    compareBtnEl.setAttribute('aria-label', isCompared ? copy.compareRemoveAria(modelName) : copy.compareAddAria(modelName));
    compareBtnEl.classList.toggle('is-active', isCompared);
  }
}

function renderSimpleDialog(titleText, bodyText, lang, isLoading) {
  unmountActivePlayground();
  releaseTrap();
  clearNode(layerEl);

  const copy = getCopy(lang);
  const backdrop = el('div', {
    className: 'ov-backdrop',
    'aria-hidden': 'true',
    onClick: () => closeOverlay(),
  });

  closeBtnEl = el('button', {
    id: 'close-model-drawer',
    className: 'ov-close-btn',
    type: 'button',
    'aria-label': copy.dialogClose,
    text: '×',
    onClick: () => closeOverlay(),
  });

  drawerEl = el('section', {
    id: 'model-card-drawer',
    className: 'ov-drawer',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-labelledby': 'ov-drawer-title',
    'aria-busy': isLoading ? 'true' : null,
  },
    el('header', { className: 'ov-header' },
      el('div', { className: 'ov-header-main' },
        el('h2', { id: 'ov-drawer-title', className: 'ov-title', text: titleText })
      ),
      el('div', { className: 'ov-header-actions' }, closeBtnEl)
    ),
    el('div', { className: 'ov-drawer-body' },
      el('div', { className: 'ov-state' },
        el('p', { className: 'ov-state-title', text: titleText }),
        el('p', { className: 'ov-state-text', text: bodyText })
      )
    )
  );

  saveBtnEl = null;
  compareBtnEl = null;
  tabsEl = null;
  bodyEl = null;
  panelEl = null;
  lastTabSetKey = '';
  lastBodyKey = '';
  lastHeaderModelId = null;
  lastHeaderActionKey = '';

  layerEl.appendChild(backdrop);
  layerEl.appendChild(drawerEl);
  layerEl.hidden = false;
  unbindFocusTrap = bindFocusTrap(drawerEl, () => closeOverlay());
}

function buildModelShell(model, copy) {
  unmountActivePlayground();
  releaseTrap();
  clearNode(layerEl);

  const backdrop = el('div', {
    className: 'ov-backdrop',
    'aria-hidden': 'true',
    onClick: () => closeOverlay(),
  });

  const repoHref = safeUrl(model.repo_url);
  const slugText = model.repo_full_name || model.id || '';
  const slugNode = repoHref
    ? el('a', {
        className: 'ov-repo-link',
        href: repoHref,
        target: '_blank',
        rel: 'noopener noreferrer',
        text: `${slugText} ↗`,
      })
    : el('span', { className: 'ov-repo-link', text: slugText });

  saveBtnEl = el('button', {
    className: 'ov-icon-btn',
    type: 'button',
    onClick: () => {
      const added = toggleSaved(model.id);
      const name = model.name || model.id;
      showToast(added ? copy.savedToast(name) : copy.unsavedToast(name));
    },
  });

  compareBtnEl = el('button', {
    className: 'ov-icon-btn',
    type: 'button',
    onClick: () => {
      const res = toggleCompare(model.id);
      const name = model.name || model.id;
      if (!res || !res.ok) {
        if (res && res.reason === 'limit') {
          showToast(copy.compareLimitToast(res.max || MAX_COMPARE));
        }
        return;
      }
      showToast(res.added ? copy.compareAddedToast(name) : copy.compareRemovedToast(name));
    },
  });

  closeBtnEl = el('button', {
    id: 'close-model-drawer',
    className: 'ov-close-btn',
    type: 'button',
    'aria-label': copy.dialogClose,
    text: '×',
    onClick: () => closeOverlay(),
  });

  tabsEl = el('div', {
    className: 'ov-tabs',
    role: 'tablist',
    'aria-label': copy.tabsAria,
  });

  bodyEl = el('div', { className: 'ov-drawer-body' });

  drawerEl = el('section', {
    id: 'model-card-drawer',
    className: 'ov-drawer',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-labelledby': 'ov-drawer-title',
  },
    el('header', { className: 'ov-header' },
      el('div', { className: 'ov-header-main' },
        el('h2', { id: 'ov-drawer-title', className: 'ov-title', text: model.name || model.id }),
        slugNode
      ),
      el('div', { className: 'ov-header-actions' }, saveBtnEl, compareBtnEl, closeBtnEl)
    ),
    tabsEl,
    bodyEl
  );

  lastHeaderModelId = model.id;
  lastTabSetKey = '';
  lastBodyKey = '';

  layerEl.appendChild(backdrop);
  layerEl.appendChild(drawerEl);
  layerEl.hidden = false;
  unbindFocusTrap = bindFocusTrap(drawerEl, () => closeOverlay());
}

function getAvailableTabs(hasRunner, copy) {
  const tabs = [
    { id: 'overview', label: copy.tabOverview },
    { id: 'code', label: copy.tabCode },
  ];
  if (hasRunner) {
    tabs.push({ id: 'run', label: copy.tabRun });
  }
  return tabs;
}

function syncTabs(tabs, activeTab, lang, hasRunner) {
  if (!tabsEl) return;
  const copy = getCopy(lang);
  const tabSetKey = `${lang}|${hasRunner ? 1 : 0}`;
  tabsEl.setAttribute('aria-label', copy.tabsAria);

  if (tabSetKey !== lastTabSetKey) {
    clearNode(tabsEl);
    tabs.forEach((tab) => {
      const btn = el('button', {
        id: `ov-tab-${tab.id}`,
        className: 'ov-tab',
        type: 'button',
        role: 'tab',
        'data-tab': tab.id,
        'aria-controls': `ov-panel-${tab.id}`,
        text: tab.label,
        onClick: () => setModelDrawerTab(tab.id),
        onKeydown: (e) => {
          const tabBtns = [...tabsEl.querySelectorAll('[role="tab"]')];
          const idx = tabBtns.indexOf(e.currentTarget);
          if (idx < 0) return;
          let nextIdx = -1;
          if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabBtns.length;
          else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabBtns.length) % tabBtns.length;
          else if (e.key === 'Home') nextIdx = 0;
          else if (e.key === 'End') nextIdx = tabBtns.length - 1;
          if (nextIdx >= 0) {
            e.preventDefault();
            const targetBtn = tabBtns[nextIdx];
            const nextId = targetBtn.getAttribute('data-tab');
            if (nextId) {
              setModelDrawerTab(nextId);
              const refreshed = tabsEl.querySelector(`[data-tab="${nextId}"]`);
              if (refreshed && typeof refreshed.focus === 'function') {
                refreshed.focus();
              }
            }
          }
        },
      });
      tabsEl.appendChild(btn);
    });
    lastTabSetKey = tabSetKey;
  }

  const buttons = tabsEl.querySelectorAll('[role="tab"]');
  buttons.forEach((btn) => {
    const isSelected = btn.getAttribute('data-tab') === activeTab;
    btn.classList.toggle('is-active', isSelected);
    btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
    btn.setAttribute('tabindex', isSelected ? '0' : '-1');
  });
}

function renderOverviewTab(model, lang, copy) {
  const frag = el('div', {
    id: 'ov-panel-overview',
    className: 'ov-panel',
    role: 'tabpanel',
    'aria-labelledby': 'ov-tab-overview',
    tabindex: '0',
  });

  const summary = lang === 'en'
    ? (model.summary_en || model.summary_zh || '')
    : (model.summary_zh || model.summary_en || '');
  if (summary) {
    frag.appendChild(el('p', { className: 'ov-summary', text: summary }));
  }

  const highlight = lang === 'en'
    ? (model.highlight_en || model.highlight_zh || '')
    : (model.highlight_zh || model.highlight_en || '');
  if (highlight) {
    frag.appendChild(el('div', { className: 'ov-highlight-strip' },
      el('span', { className: 'ov-highlight-label', text: copy.highlightLabel }),
      el('span', { className: 'ov-highlight-value tabular-nums', text: highlight })
    ));
  }

  const shaFull = model.verified_commit ? String(model.verified_commit).trim() : '';
  let shaValueNode = '—';
  if (shaFull) {
    const shaCopyBtn = el('button', {
      className: 'ov-copy-btn',
      type: 'button',
      'aria-label': copy.copyShaAria,
      text: copy.copy,
      onClick: () => copyText(shaFull, shaCopyBtn, copy.copiedShaToast, copy.copiedShort),
    });
    shaValueNode = el('div', { className: 'ov-kv-row' },
      el('code', { className: 'ov-sha tabular-nums', text: shaFull }),
      shaCopyBtn
    );
  }

  const debutPart = model.debut || model.pushed_at || '';
  const eraPart = formatEra(model.era, copy);
  const debutEraText = debutPart && eraPart ? `${debutPart} · ${eraPart}` : (debutPart || eraPart || '—');

  const grid = el('div', { className: 'ov-telemetry-grid' },
    buildKvCell(copy.kvTier, model.tier === 'L1_artifact' ? copy.tierL1 : copy.tierL2),
    buildKvCell(copy.kvDebutEra, debutEraText),
    buildKvCell(copy.kvFormatLang, formatLangPair(model, lang)),
    buildKvCell(copy.kvVerify, formatVerify(model.verification_tier, copy)),
    buildKvCell(copy.kvCommit, shaValueNode),
    buildKvCell(copy.kvBenchmarks, formatBenchmarks(model.benchmarks, lang))
  );

  const hasExtraMetrics = isFiniteNum(model.loc_estimate) || isFiniteNum(model.m1max_latency_us) || model.license || isFiniteNum(model.stars);
  if (hasExtraMetrics) {
    const locVal = isFiniteNum(model.loc_estimate) ? copy.locUnit(model.loc_estimate) : '—';
    const latVal = isFiniteNum(model.m1max_latency_us) ? formatLatencyUs(model.m1max_latency_us) : '—';
    const starsVal = isFiniteNum(model.stars) ? `★ ${formatInt(model.stars)}` : '';
    const licStars = [model.license || '', starsVal].filter(Boolean).join(' · ') || '—';
    grid.appendChild(buildKvCell(copy.kvLoc, locVal));
    grid.appendChild(buildKvCell(copy.kvLatency, latVal));
    grid.appendChild(buildKvCell(copy.kvLicenseStars, licStars));
  }

  frag.appendChild(grid);

  const zeroWeights = model.runtime_nn_weights !== true;
  const tokenCount = Number(model.runtime_tokens || 0);
  const zeroTokens = !Number.isFinite(tokenCount) || tokenCount === 0;
  const offlineOk = model.runtime_network !== true;

  const guarantees = el('div', { className: 'ov-guarantees tabular-nums' },
    el('span', { className: 'ov-guarantee-item' },
      el('span', { className: 'ov-guarantee-dot', 'aria-hidden': 'true' }),
      zeroWeights ? copy.guaranteeWeightsZero : copy.guaranteeWeightsNonZero
    ),
    el('span', { className: 'ov-guarantee-item' },
      el('span', { className: 'ov-guarantee-dot', 'aria-hidden': 'true' }),
      zeroTokens ? copy.guaranteeTokensZero : copy.guaranteeTokensNonZero(tokenCount)
    ),
    el('span', { className: 'ov-guarantee-item' },
      el('span', { className: 'ov-guarantee-dot', 'aria-hidden': 'true' }),
      offlineOk ? copy.guaranteeOfflineYes : copy.guaranteeOfflineNo
    )
  );
  frag.appendChild(guarantees);

  if (model.runtime_caveat) {
    frag.appendChild(el('div', { className: 'ov-notice ov-notice--amber' },
      el('span', { className: 'ov-notice-title', text: copy.secCaveat }),
      document.createTextNode(String(model.runtime_caveat))
    ));
  }

  if (model.static_lookup_note) {
    frag.appendChild(el('div', { className: 'ov-notice' },
      el('span', { className: 'ov-notice-title', text: copy.secLookup }),
      document.createTextNode(String(model.static_lookup_note))
    ));
  }

  if (Array.isArray(model.tags) && model.tags.length > 0) {
    const tagNodes = model.tags.map((tag) => el('span', { className: 'ov-tag ov-tag--mono', text: `#${tag}` }));
    frag.appendChild(el('section', { className: 'ov-section' },
      el('h3', { className: 'ov-section-title', text: copy.secTags }),
      el('div', { className: 'ov-tags' }, tagNodes)
    ));
  }

  const entryUrl = safeUrl(model.artifact_entrypoint_url);
  const repoUrl = safeUrl(model.repo_url);
  if (entryUrl || repoUrl) {
    const linksRow = el('div', { className: 'ov-links-row' });
    if (entryUrl) {
      linksRow.appendChild(el('a', {
        className: 'ov-btn ov-btn--primary',
        href: entryUrl,
        target: '_blank',
        rel: 'noopener noreferrer',
        text: copy.linkEntrypoint,
      }));
    }
    if (repoUrl) {
      linksRow.appendChild(el('a', {
        className: 'ov-link',
        href: repoUrl,
        target: '_blank',
        rel: 'noopener noreferrer',
        text: copy.linkRepo,
      }));
    }
    frag.appendChild(el('section', { className: 'ov-section' },
      el('h3', { className: 'ov-section-title', text: copy.secLinks }),
      linksRow
    ));
  }

  return frag;
}

function buildCliCard(label, cmd, copy) {
  const copyBtn = el('button', {
    className: 'ov-copy-btn',
    type: 'button',
    text: copy.copyCmd,
    onClick: () => copyText(cmd, copyBtn, copy.copiedCmdToast, copy.copiedShort),
  });
  return el('div', { className: 'ov-code-card' },
    el('div', { className: 'ov-code-bar' },
      el('div', { className: 'ov-code-meta' },
        el('span', { className: 'ov-section-title', text: label })
      ),
      copyBtn
    ),
    el('div', { className: 'ov-code-wrap' },
      el('pre', { className: 'ov-code-pre ov-code-pre--plain' },
        el('code', { text: cmd })
      )
    )
  );
}

function renderCodeTab(model, lang, copy) {
  const frag = el('div', {
    id: 'ov-panel-code',
    className: 'ov-panel',
    role: 'tabpanel',
    'aria-labelledby': 'ov-tab-code',
    tabindex: '0',
  });

  if (model.runnable !== true) {
    frag.appendChild(el('div', { className: 'ov-notice ov-notice--amber' },
      el('span', { className: 'ov-notice-title', text: copy.offlineTitle }),
      document.createTextNode(copy.offlineBody(model.language || ''))
    ));
  }

  const artifact = getArtifactSource(model.id);
  if (artifact && typeof artifact.source === 'string' && artifact.source.trim().length > 0) {
    const highlighted = buildHighlightedCodeBlock(artifact.source, artifact.language || model.language);
    const complete = isSourceComplete(artifact, highlighted.lineCount);
    const srcCopyBtn = el('button', {
      className: 'ov-copy-btn',
      type: 'button',
      text: copy.copyCode,
      onClick: () => copyText(artifact.source, srcCopyBtn, copy.copiedCodeToast, copy.copiedShort),
    });

    frag.appendChild(el('section', { className: 'ov-section' },
      el('h3', { className: 'ov-section-title', text: copy.secSourceCode }),
      el('div', { className: 'ov-code-card' },
        el('div', { className: 'ov-code-bar' },
          el('div', { className: 'ov-code-meta' },
            el('span', {
              className: complete ? 'ov-tag ov-tag--tier' : 'ov-tag ov-tag--amber',
              text: complete ? copy.badgeFullSource : copy.badgeCoreSource,
            }),
            artifact.path
              ? el('span', { className: 'ov-code-path', text: String(artifact.path) })
              : null,
            artifact.language
              ? el('span', { className: 'ov-tag ov-tag--mono', text: String(artifact.language) })
              : null,
            el('span', {
              className: 'ov-tag ov-tag--mono tabular-nums',
              text: copy.linesUnit(highlighted.lineCount),
            })
          ),
          srcCopyBtn
        ),
        highlighted.node
      )
    ));
  } else {
    frag.appendChild(el('div', { className: 'ov-notice' },
      document.createTextNode(copy.secNoSource)
    ));
  }

  if (model.deploy_cmd) {
    frag.appendChild(buildCliCard(copy.secDeploy, String(model.deploy_cmd), copy));
  }

  const verifyCmd = `python3 -m codemodels verify --repo-root . # ${model.repo_full_name || model.id}`;
  frag.appendChild(buildCliCard(copy.secVerify, verifyCmd, copy));

  const entryUrl = safeUrl(model.artifact_entrypoint_url);
  const repoUrl = safeUrl(model.repo_url);
  if (entryUrl || repoUrl) {
    const linksRow = el('div', { className: 'ov-links-row' });
    if (entryUrl) {
      linksRow.appendChild(el('a', {
        className: 'ov-btn ov-btn--subtle',
        href: entryUrl,
        target: '_blank',
        rel: 'noopener noreferrer',
        text: copy.linkEntrypoint,
      }));
    }
    if (repoUrl) {
      linksRow.appendChild(el('a', {
        className: 'ov-link',
        href: repoUrl,
        target: '_blank',
        rel: 'noopener noreferrer',
        text: copy.linkRepo,
      }));
    }
    frag.appendChild(linksRow);
  }

  return frag;
}

function renderRunTab(model, lang, theme, copy) {
  unmountActivePlayground();

  const hostContainer = el('div', { className: 'ov-playground-host' });
  const panel = el('div', {
    id: 'ov-panel-run',
    className: 'ov-panel',
    role: 'tabpanel',
    'aria-labelledby': 'ov-tab-run',
    tabindex: '0',
  }, hostContainer);

  const host = getPlaygroundHost();
  if (host && typeof host.mount === 'function') {
    try {
      activePlaygroundEl = hostContainer;
      activePlaygroundModelId = model.id;
      activePlaygroundLang = lang;
      activePlaygroundTheme = theme;
      host.mount(hostContainer, model.id, { lang, theme });
    } catch (err) {
      console.error('[CodeModels drawer] playground mount error', err);
      unmountActivePlayground();
      clearNode(hostContainer);
      hostContainer.appendChild(el('div', { className: 'ov-notice ov-notice--danger' },
        el('span', { className: 'ov-notice-title', text: copy.playgroundErrorTitle }),
        document.createTextNode(copy.playgroundErrorBody)
      ));
    }
  }
  return panel;
}

export function mountModelDrawer(overlayRootEl) {
  if (!overlayRootEl) return;
  if (layerEl && layerEl.parentElement && layerEl.parentElement !== overlayRootEl) {
    teardownDrawerContent();
    layerEl.parentElement.removeChild(layerEl);
    layerEl = null;
  }
  if (!layerEl) {
    const existing = overlayRootEl.querySelector('[data-ov="model-drawer"]');
    if (existing) {
      layerEl = existing;
      clearNode(layerEl);
      layerEl.hidden = true;
    } else {
      layerEl = el('div', {
        className: 'ov-layer ov-layer--drawer',
        'data-ov': 'model-drawer',
        hidden: true,
      });
      overlayRootEl.appendChild(layerEl);
    }
  }
}

export function syncModelDrawer(state) {
  if (!layerEl || !state) return;

  const isOpen = state.activeOverlay === 'model-drawer';
  const lang = state.lang === 'en' ? 'en' : 'zh';
  const theme = state.theme === 'dark' ? 'dark' : 'light';
  const copy = getCopy(lang);
  const dataStatus = state.dataStatus || 'loading';

  if (!isOpen) {
    if (!layerEl.hidden || activePlaygroundEl || drawerEl) {
      teardownDrawerContent();
    }
    return;
  }

  const wasClosed = layerEl.hidden;
  const modelId = state.activeModelId || '';
  const model = modelId ? getModelById(modelId) : null;

  if (!model) {
    const kind = dataStatus === 'loading' ? 'loading' : 'not-found';
    const simpleKey = `simple|${kind}|${modelId}|${lang}|${dataStatus}`;
    lastSyncFingerprint = simpleKey;
    if (simpleKey !== lastShellKey) {
      if (kind === 'loading') {
        renderSimpleDialog(copy.dialogLoadingTitle, copy.dialogLoadingText, lang, true);
      } else {
        renderSimpleDialog(copy.dialogNotFoundTitle, copy.dialogNotFoundText(modelId || '—'), lang, false);
      }
      lastShellKey = simpleKey;
      if (wasClosed || !drawerEl || !drawerEl.contains(document.activeElement)) {
        focusDrawerEntry();
      }
    }
    return;
  }

  const hasRunner = resolveRunnerAvailable(model);
  const requestedTab = state.activeModelTab || 'overview';
  const effectiveTab = (requestedTab === 'run' && !hasRunner) ? 'overview' : (
    requestedTab === 'code' || requestedTab === 'run' ? requestedTab : 'overview'
  );

  const isSaved = Array.isArray(state.savedIds) && state.savedIds.includes(model.id);
  const compareList = Array.isArray(state.compareIds) ? state.compareIds : [];
  const isCompared = compareList.includes(model.id);

  /* Fast-path fingerprint check so unrelated state changes never touch DOM */
  const syncFingerprint = [
    state.activeOverlay,
    model.id,
    effectiveTab,
    lang,
    theme,
    isSaved ? 1 : 0,
    isCompared ? 1 : 0,
    compareList.length,
    hasRunner ? 1 : 0,
    dataStatus,
  ].join('|');
  if (!wasClosed && syncFingerprint === lastSyncFingerprint && drawerEl) {
    return;
  }
  lastSyncFingerprint = syncFingerprint;

  /* Rebuild outer drawer shell only when model or language changes */
  let pendingFocusRestore = null;
  const shellKey = `model|${model.id}|${lang}`;
  if (shellKey !== lastShellKey || !drawerEl || lastHeaderModelId !== model.id) {
    const prevFocused = document.activeElement;
    const prevFocusWasInside = Boolean(drawerEl && drawerEl.contains(prevFocused));
    if (wasClosed) {
      pendingFocusRestore = { kind: 'entry' };
    } else if (prevFocusWasInside && prevFocused) {
      if (prevFocused === saveBtnEl) {
        pendingFocusRestore = { kind: 'save' };
      } else if (prevFocused === compareBtnEl) {
        pendingFocusRestore = { kind: 'compare' };
      } else if (typeof prevFocused.getAttribute === 'function' && prevFocused.getAttribute('data-tab')) {
        pendingFocusRestore = { kind: 'tab', tab: prevFocused.getAttribute('data-tab') };
      } else if (prevFocused.id) {
        pendingFocusRestore = { kind: 'id', id: prevFocused.id };
      } else {
        pendingFocusRestore = { kind: 'entry' };
      }
    } else {
      pendingFocusRestore = { kind: 'entry' };
    }
    buildModelShell(model, copy);
    lastShellKey = shellKey;
    lastHeaderActionKey = '';
  }

  /* Update header buttons in-place (never disrupts running playground canvas) */
  const headerActionKey = `${model.id}|${lang}|${isSaved ? 1 : 0}|${isCompared ? 1 : 0}|${compareList.length}`;
  if (headerActionKey !== lastHeaderActionKey) {
    updateHeaderActionButtons(model, isSaved, isCompared, copy);
    lastHeaderActionKey = headerActionKey;
  }

  /* Update 2+1 underline tabs in-place */
  const availableTabs = getAvailableTabs(hasRunner, copy);
  syncTabs(availableTabs, effectiveTab, lang, hasRunner);

  /* Toggle tighter padding when playground tab is active */
  if (bodyEl) {
    bodyEl.classList.toggle('ov-drawer-body--flush', effectiveTab === 'run');
  }

  /* Build tab body fingerprint so bookmark/compare toggles NEVER remount playground */
  const bodyKey = `${model.id}|${effectiveTab}|${lang}|${effectiveTab === 'run' ? theme : ''}|${hasRunner ? 1 : 0}|${dataStatus}`;
  if (bodyKey === lastBodyKey) {
    if (pendingFocusRestore) {
      restoreDrawerFocus(pendingFocusRestore);
    }
    return;
  }

  /* Always unmount previous playground before swapping body or remounting */
  if (
    effectiveTab !== 'run' ||
    activePlaygroundModelId !== model.id ||
    activePlaygroundLang !== lang ||
    activePlaygroundTheme !== theme
  ) {
    unmountActivePlayground();
  }

  clearNode(bodyEl);
  if (effectiveTab === 'overview') {
    panelEl = renderOverviewTab(model, lang, copy);
  } else if (effectiveTab === 'code') {
    panelEl = renderCodeTab(model, lang, copy);
  } else {
    panelEl = renderRunTab(model, lang, theme, copy);
  }
  bodyEl.appendChild(panelEl);
  bodyEl.scrollTop = 0;
  lastBodyKey = bodyKey;

  if (pendingFocusRestore) {
    restoreDrawerFocus(pendingFocusRestore);
  }
}
