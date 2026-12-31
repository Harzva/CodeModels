/* CodeModels — Compare Tray & Side-by-Side Comparison Modal (S3)
 * Pure DOM (el()) · Text-node only rendering · Single-overlay mutex · Zero direct playground imports
 */

import {
  MAX_COMPARE,
  clearCompare,
  closeOverlay,
  getPlaygroundHost,
  openModelDrawer,
  openOverlay,
  removeCompare,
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
import { getModelById } from '../data/models.js';

const COPY = {
  zh: {
    trayAria: '模型对比栏',
    trayCountFmt: '已选 {n} / {max}',
    openCompareFmt: '展开对比 ({n})',
    clear: '清空',
    removeItem: '移出对比',
    modalTitle: '纯代码模型横向对比',
    modalCountFmt: '{n} / {max} 项',
    closeModal: '关闭对比弹窗',
    copyMd: '复制 Markdown 对比表',
    copyMdCopied: '✓ 已复制 Markdown',
    copyMdToast: '已复制 Markdown 对比表',
    exportJson: '导出 JSON',
    exportJsonToast: '已导出 codemodels-compare.json（{n} 项）',
    exportJsonFail: 'JSON 导出失败',
    dimHeader: '对比维度',
    emptyTitle: '当前没有待对比模型',
    emptyBody: '请在模型广场卡片上点击「+ 对比」（最多 4 项），即可在此横向比较各项核验指标与运行边界。',
    closeAction: '返回广场',
    dimTier: '收录层级',
    dimDebutEra: '首发与代际',
    dimDomain: '能力领域',
    dimBenchmarks: '覆盖公开榜单',
    dimFootprint: '核心代码 / 产物形态',
    dimRuntime: '运行期权重 / Token',
    dimReceipt: 'M1 Max / 核验回执',
    dimCaveat: '关键边界说明',
    dimLinks: '直达链接与操作',
    tierL1: 'L1 · 纯代码成品',
    tierL2: 'L2 · 离线工厂',
    eraGen3: '2026 Agent 无限拟合',
    eraGen2: '2023–25 LLM 代码进化',
    eraGen1: '2014–22 经典白盒基石',
    verifyM1: '✓ M1 Max 实测',
    verifySmoke: '冒烟复现',
    verifyAudit: '代码审计',
    locUnit: '行',
    weightsLabel: '权重',
    tokensLabel: 'Token',
    weightsPresent: '有权重',
    offlineTag: '断网',
    missingCaveat: '未记载额外边界说明',
    missingModelNote: '条目暂未解析（可能仍在加载或已移出目录）',
    githubLink: 'GitHub ↗',
    runBtn: '▶ 试跑',
    detailBtn: '详情 →',
    removedToast: '已移出对比：{name}',
    clearedToast: '已清空对比篮',
    noValue: '—',
  },
  en: {
    trayAria: 'Model comparison tray',
    trayCountFmt: '{n} / {max} selected',
    openCompareFmt: 'Compare ({n})',
    clear: 'Clear',
    removeItem: 'Remove from compare',
    modalTitle: 'Pure-Code Model Comparison',
    modalCountFmt: '{n} / {max}',
    closeModal: 'Close comparison modal',
    copyMd: 'Copy Markdown Table',
    copyMdCopied: '✓ Copied Markdown',
    copyMdToast: 'Copied Markdown comparison table',
    exportJson: 'Export JSON',
    exportJsonToast: 'Exported codemodels-compare.json ({n} models)',
    exportJsonFail: 'Failed to export JSON',
    dimHeader: 'Dimension',
    emptyTitle: 'No models selected for comparison',
    emptyBody: 'Click "+ Compare" on up to 4 plaza model cards to compare verification proofs and runtime caveats side by side.',
    closeAction: 'Back to Plaza',
    dimTier: 'Catalog Tier',
    dimDebutEra: 'Debut & Era',
    dimDomain: 'Skill Domain',
    dimBenchmarks: 'Public Benchmarks',
    dimFootprint: 'Core LOC / Footprint',
    dimRuntime: 'Runtime Weights / Tokens',
    dimReceipt: 'M1 Max / Verification',
    dimCaveat: 'Key Caveat',
    dimLinks: 'Links & Actions',
    tierL1: 'L1 · Pure Code',
    tierL2: 'L2 · Factory',
    eraGen3: '2026 Agent Infinite-Fit',
    eraGen2: '2023–25 LLM Evolution',
    eraGen1: '2014–22 Classic White-Box',
    verifyM1: '✓ M1 Max Benchmarked',
    verifySmoke: 'Smoke Reproduced',
    verifyAudit: 'Code Audited',
    locUnit: 'LOC',
    weightsLabel: 'weights',
    tokensLabel: 'tokens',
    weightsPresent: 'Present',
    offlineTag: 'Offline',
    missingCaveat: 'No additional runtime caveat recorded',
    missingModelNote: 'Entry not resolved (still loading or removed from catalog)',
    githubLink: 'GitHub ↗',
    runBtn: '▶ Run',
    detailBtn: 'Details →',
    removedToast: 'Removed from compare: {name}',
    clearedToast: 'Cleared comparison tray',
    noValue: '—',
  },
};

const DOMAIN_LABELS = {
  face_visual: { zh: '人脸与视觉图像', en: 'Face & Vision Code' },
  chat_rules: { zh: '对话与显式规则', en: 'Chat & Explicit Rules' },
  control_games: { zh: '游戏与机器人控制', en: 'Games & Robotics Control' },
  math_algo: { zh: '数学与系统算法', en: 'Math & Systems Algos' },
  evo_factory: { zh: '离线代码进化', en: 'Evolutionary Codegen' },
  symbolic_eq: { zh: '符号方程与树蒸馏', en: 'Symbolic & Tree Distill' },
  world_trace: { zh: '世界与轨迹编译', en: 'World & Trace Compilers' },
  other: { zh: '其他领域', en: 'Other' },
};

const BENCH_LABELS = {
  imagenet_cifar: { zh: 'ImageNet / CIFAR-100', en: 'ImageNet / CIFAR-100' },
  face_svg: { zh: '300-W 人脸 / 矢量图形', en: '300-W Face / Vector SVG' },
  smoltalk: { zh: 'SmolTalkBench 对话', en: 'SmolTalkBench Chat' },
  atari_go: { zh: 'Atari-104 / 19路围棋', en: 'Atari-104 / 19x19 Go' },
  mujoco_gym: { zh: 'MuJoCo / Gym / 人形控制', en: 'MuJoCo / Gym / Humanoid' },
  binpack_or: { zh: 'OR-Lib 装箱 / TSP', en: 'OR-Lib BinPack / TSP' },
  srbench_feynman: { zh: 'SRBench / 费曼方程', en: 'SRBench / AI Feynman' },
  math_bounds: { zh: 'Cap-Set / 数学极值界', en: 'Cap-Set / Open Math SOTA' },
  llvm_bbob: { zh: 'LLVM Sort / BBOB', en: 'LLVM Sort / BBOB' },
  tabular_uci: { zh: 'UCI / OpenML 表格量化', en: 'UCI / OpenML Tabular & Quant' },
  world_minigrid: { zh: 'MiniGrid / Sokoban 规划', en: 'MiniGrid / Sokoban Planning' },
};

const FORMAT_LABELS = {
  python: { zh: 'Python', en: 'Python' },
  c_cpp: { zh: 'C / C++', en: 'C / C++' },
  rust: { zh: 'Rust', en: 'Rust' },
  js_ts: { zh: 'JS / TS', en: 'JS / TS' },
  wasm: { zh: 'Wasm', en: 'Wasm' },
  multi_lang: { zh: '多语言', en: 'Multi-Lang' },
  assembly: { zh: '汇编指令', en: 'Assembly' },
  rule_tree: { zh: '规则树', en: 'Rule Tree' },
  symbolic_formula: { zh: '符号公式', en: 'Symbolic Formula' },
  asp_logic: { zh: 'ASP 逻辑程序', en: 'ASP Logic' },
  svg: { zh: 'SVG', en: 'SVG' },
  onnx_free: { zh: '纯代码产物', en: 'Code Artifact' },
};

let trayRootRef = null;
let overlayRootRef = null;
let trayEl = null;
let modalLayerEl = null;
let activeModalEl = null;
let unbindTrap = null;
let lastTrayFp = null;
let lastModalFp = null;
let wasModalOpen = false;
let pendingRefocusRemoveIdx = null;
let lastLang = 'zh';

function getCopy(lang) {
  return lang === 'en' ? COPY.en : COPY.zh;
}

function fmt(tpl, vars) {
  let out = String(tpl || '');
  for (const [k, v] of Object.entries(vars || {})) {
    out = out.replaceAll(`{${k}}`, String(v ?? ''));
  }
  return out;
}

function getSafeModel(id) {
  try {
    const model = getModelById(id);
    return model && typeof model === 'object' ? model : null;
  } catch {
    return null;
  }
}

function canRunInBrowser(model) {
  if (!model || model.runnable !== true) return false;
  try {
    const host = getPlaygroundHost();
    return Boolean(host && typeof host.hasRunner === 'function' && host.hasRunner(model.id));
  } catch {
    return false;
  }
}

function resolveEntries(rawIds) {
  const seen = new Set();
  const list = [];
  for (const rawId of Array.isArray(rawIds) ? rawIds : []) {
    if (typeof rawId !== 'string') continue;
    const id = rawId.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const model = getSafeModel(id);
    list.push({
      id,
      model,
      name: model && model.name ? String(model.name) : id,
      runnableNow: canRunInBrowser(model),
    });
    if (list.length >= MAX_COMPARE) break;
  }
  return list;
}

function formatTier(model, copy) {
  if (!model || !model.tier) return copy.noValue;
  if (model.tier === 'L1_artifact') return copy.tierL1;
  if (model.tier === 'L2_factory') return copy.tierL2;
  return String(model.tier);
}

function formatEra(era, copy) {
  if (!era) return '';
  if (era === 'gen3_2026') return copy.eraGen3;
  if (era === 'gen2_llm') return copy.eraGen2;
  if (era === 'gen1_classic') return copy.eraGen1;
  return String(era);
}

function formatDebutEra(model, copy) {
  if (!model) return copy.noValue;
  const debut = model.debut ? String(model.debut).trim() : '';
  const eraText = formatEra(model.era, copy);
  if (debut && eraText) return `${debut} · ${eraText}`;
  return debut || eraText || copy.noValue;
}

function formatDomain(model, lang, copy) {
  if (!model || !model.domain) return copy.noValue;
  const mapped = DOMAIN_LABELS[model.domain];
  if (mapped) return lang === 'en' ? mapped.en : mapped.zh;
  return String(model.domain);
}

function getBenchmarkList(model, lang) {
  if (!model || !Array.isArray(model.benchmarks)) return [];
  return model.benchmarks
    .map((item) => {
      if (typeof item !== 'string') return '';
      const key = item.trim();
      if (!key) return '';
      const mapped = BENCH_LABELS[key];
      return mapped ? (lang === 'en' ? mapped.en : mapped.zh) : key;
    })
    .filter(Boolean);
}

function formatFootprint(model, lang, copy) {
  if (!model) return copy.noValue;
  const loc = model.loc_estimate;
  const locText = isFiniteNum(loc) && loc > 0 ? `${formatInt(loc)} ${copy.locUnit}` : '';
  const langName = model.language ? String(model.language).trim() : '';
  const fmtRaw = model.artifact_format ? String(model.artifact_format).trim() : '';
  const fmtEntry = FORMAT_LABELS[fmtRaw];
  const fmtName = fmtEntry ? (lang === 'en' ? fmtEntry.en : fmtEntry.zh) : fmtRaw;
  const fmtEn = fmtEntry ? fmtEntry.en : fmtRaw;

  let kindText = '';
  if (langName && fmtName) {
    const normA = langName.toLowerCase().replace(/[^a-z0-9]/g, '');
    const normB = fmtEn.toLowerCase().replace(/[^a-z0-9]/g, '');
    const normLocal = fmtName.toLowerCase().replace(/[^a-z0-9]/g, '');
    const alreadyCovered = (normB && (normA === normB || normA.includes(normB)))
      || (normLocal && (normA === normLocal || normA.includes(normLocal)));
    kindText = alreadyCovered ? langName : `${langName} / ${fmtName}`;
  } else {
    kindText = langName || fmtName;
  }

  if (locText && kindText) return `${locText} · ${kindText}`;
  return locText || kindText || copy.noValue;
}

function formatRuntimePair(model, copy) {
  if (!model) return { compact: copy.noValue, detail: '' };
  let weightsText = copy.noValue;
  if (model.runtime_nn_weights === false || model.runtime_nn_weights === 0) {
    weightsText = '0';
  } else if (isFiniteNum(model.runtime_nn_weights)) {
    weightsText = formatInt(model.runtime_nn_weights);
  } else if (model.runtime_nn_weights === true) {
    weightsText = copy.weightsPresent;
  }

  let tokensText = copy.noValue;
  if (isFiniteNum(model.runtime_tokens)) {
    tokensText = formatInt(model.runtime_tokens);
  }

  const compact = `${weightsText} / ${tokensText}`;
  const offline = model.runtime_network === false ? ` · ${copy.offlineTag}` : '';
  const detail = `${copy.weightsLabel} / ${copy.tokensLabel}${offline}`;
  return { compact, detail };
}

function formatVerifyLabel(tier, copy) {
  if (!tier) return '';
  if (tier === 'benchmarked_m1max') return copy.verifyM1;
  if (tier === 'smoke_reproduced') return copy.verifySmoke;
  if (tier === 'code_audited') return copy.verifyAudit;
  return String(tier);
}

function formatReceiptParts(model, copy) {
  if (!model) return { verify: copy.noValue, latency: '', sha: '' };
  const verify = formatVerifyLabel(model.verification_tier, copy) || copy.noValue;
  const latency = isFiniteNum(model.m1max_latency_us) ? formatLatencyUs(model.m1max_latency_us) : '';
  const sha = typeof model.verified_commit === 'string' && model.verified_commit.trim().length > 0
    ? model.verified_commit.trim().slice(0, 7)
    : '';
  return { verify, latency, sha };
}

function escapeMdCell(value) {
  const clean = String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n+/g, ' ')
    .replace(/\r/g, ' ')
    .replace(/\|/g, '\\|')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return clean || '—';
}

function buildMarkdownTable(entries, lang) {
  const copy = getCopy(lang);
  const header = [copy.dimHeader, ...entries.map((e) => e.name)].map(escapeMdCell);
  const sep = header.map(() => ':---');

  const rows = [
    [copy.dimTier, ...entries.map((e) => escapeMdCell(formatTier(e.model, copy)))],
    [copy.dimDebutEra, ...entries.map((e) => escapeMdCell(formatDebutEra(e.model, copy)))],
    [copy.dimDomain, ...entries.map((e) => escapeMdCell(formatDomain(e.model, lang, copy)))],
    [copy.dimBenchmarks, ...entries.map((e) => {
      const benches = getBenchmarkList(e.model, lang);
      return escapeMdCell(benches.length > 0 ? benches.join(', ') : copy.noValue);
    })],
    [copy.dimFootprint, ...entries.map((e) => escapeMdCell(formatFootprint(e.model, lang, copy)))],
    [copy.dimRuntime, ...entries.map((e) => {
      const rt = formatRuntimePair(e.model, copy);
      return escapeMdCell(rt.detail ? `${rt.compact} (${rt.detail})` : rt.compact);
    })],
    [copy.dimReceipt, ...entries.map((e) => {
      const r = formatReceiptParts(e.model, copy);
      const parts = [r.verify, r.latency, r.sha ? `\`${r.sha}\`` : ''].filter((p) => p && p !== copy.noValue);
      return escapeMdCell(parts.length > 0 ? parts.join(' · ') : copy.noValue);
    })],
    [copy.dimCaveat, ...entries.map((e) => {
      if (!e.model) return escapeMdCell(copy.missingModelNote);
      return escapeMdCell(e.model.runtime_caveat || copy.missingCaveat);
    })],
    [copy.dimLinks, ...entries.map((e) => {
      const url = e.model ? safeUrl(e.model.repo_url) : null;
      if (!url) return escapeMdCell(copy.noValue);
      return `[GitHub](${url.replace(/\|/g, '%7C').replace(/\)/g, '%29')})`;
    })],
  ];

  return [
    `| ${header.join(' | ')} |`,
    `| ${sep.join(' | ')} |`,
    ...rows.map((cells) => `| ${cells.join(' | ')} |`),
  ].join('\n');
}

function exportCompareJson(entries, lang) {
  const copy = getCopy(lang);
  const payload = {
    schema: 'codemodels.compare.v1',
    exported_at: new Date().toISOString(),
    count: entries.length,
    models: entries.map((entry) => {
      const m = entry.model;
      return {
        id: entry.id,
        name: entry.name,
        resolved: Boolean(m),
        repo_full_name: m && m.repo_full_name ? String(m.repo_full_name) : null,
        repo_url: m ? safeUrl(m.repo_url) : null,
        artifact_entrypoint_url: m ? safeUrl(m.artifact_entrypoint_url) : null,
        tier: m && m.tier ? String(m.tier) : null,
        debut: m && m.debut ? String(m.debut) : null,
        era: m && m.era ? String(m.era) : null,
        domain: m && m.domain ? String(m.domain) : null,
        benchmarks: m && Array.isArray(m.benchmarks) ? [...m.benchmarks] : [],
        loc_estimate: m && isFiniteNum(m.loc_estimate) ? m.loc_estimate : null,
        artifact_format: m && m.artifact_format ? String(m.artifact_format) : null,
        language: m && m.language ? String(m.language) : null,
        runtime_nn_weights: m
          ? (m.runtime_nn_weights === false ? 0 : m.runtime_nn_weights)
          : null,
        runtime_tokens: m && isFiniteNum(m.runtime_tokens) ? m.runtime_tokens : null,
        runtime_network: m && typeof m.runtime_network === 'boolean' ? m.runtime_network : null,
        verification_tier: m && m.verification_tier ? String(m.verification_tier) : null,
        m1max_latency_us: m && isFiniteNum(m.m1max_latency_us) ? m.m1max_latency_us : null,
        verified_commit: m && m.verified_commit ? String(m.verified_commit) : null,
        runtime_caveat: m && m.runtime_caveat ? String(m.runtime_caveat) : null,
        runnable: m ? Boolean(m.runnable) : false,
      };
    }),
  };

  try {
    const jsonStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = el('a', {
      href: url,
      download: 'codemodels-compare.json',
      hidden: true,
    });
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore revoke errors
      }
    }, 1500);
    showToast(fmt(copy.exportJsonToast, { n: entries.length }));
  } catch {
    showToast(copy.exportJsonFail);
  }
}

function detachTrap() {
  if (typeof unbindTrap === 'function') {
    unbindTrap();
    unbindTrap = null;
  }
}

function handleRemove(entry, idxFromModal, lang) {
  const copy = getCopy(lang);
  if (typeof idxFromModal === 'number') {
    pendingRefocusRemoveIdx = idxFromModal;
  }
  removeCompare(entry.id);
  showToast(fmt(copy.removedToast, { name: entry.name }));
}

function handleClear(lang) {
  const copy = getCopy(lang);
  pendingRefocusRemoveIdx = null;
  clearCompare();
  showToast(copy.clearedToast);
}

function renderBenchmarksCell(model, lang, copy) {
  const benches = getBenchmarkList(model, lang);
  if (benches.length === 0) {
    return el('span', { className: 'ov-hint', text: copy.noValue });
  }
  return el(
    'div',
    { className: 'ov-tags' },
    ...benches.map((b) => el('span', { className: 'ov-tag', text: b }))
  );
}

function renderRuntimeCell(model, copy) {
  const rt = formatRuntimePair(model, copy);
  return el(
    'div',
    { className: 'tabular-nums' },
    el('div', { text: rt.compact }),
    rt.detail ? el('div', { className: 'ov-hint', text: rt.detail }) : null
  );
}

function renderReceiptCell(model, copy) {
  const r = formatReceiptParts(model, copy);
  const parts = [];
  parts.push(el('div', { text: r.verify }));
  if (r.latency || r.sha) {
    const meta = el('div', { className: 'ov-kv-row tabular-nums' });
    if (r.latency) {
      meta.appendChild(el('span', { className: 'ov-hint', text: r.latency }));
    }
    if (r.sha) {
      meta.appendChild(el('code', { className: 'ov-sha', text: r.sha }));
    }
    parts.push(meta);
  }
  return el('div', { className: 'ov-kv-row' }, ...parts);
}

function renderCaveatCell(model, copy) {
  if (!model) {
    return el('span', { className: 'ov-hint', text: copy.missingModelNote });
  }
  if (!model.runtime_caveat) {
    return el('span', { className: 'ov-hint', text: copy.missingCaveat });
  }
  return el('div', { className: 'ov-notice ov-notice--amber', text: String(model.runtime_caveat) });
}

function renderLinksCell(entry, copy) {
  const m = entry.model;
  const repoHref = m ? safeUrl(m.repo_url) : null;
  const nodes = [];

  if (repoHref) {
    nodes.push(
      el('a', {
        className: 'ov-link',
        href: repoHref,
        target: '_blank',
        rel: 'noopener noreferrer',
        text: copy.githubLink,
      })
    );
  }

  if (m && entry.runnableNow) {
    nodes.push(
      el('button', {
        type: 'button',
        className: 'ov-btn ov-btn--subtle ov-btn--sm',
        text: copy.runBtn,
        onClick: (e) => {
          openModelDrawer(m.id, 'run', e.currentTarget);
        },
      })
    );
  }

  if (m) {
    nodes.push(
      el('button', {
        type: 'button',
        className: 'ov-btn ov-btn--sm',
        text: copy.detailBtn,
        onClick: (e) => {
          openModelDrawer(m.id, 'overview', e.currentTarget);
        },
      })
    );
  }

  if (nodes.length === 0) {
    return el('span', { className: 'ov-hint', text: copy.noValue });
  }
  return el('div', { className: 'ov-links-row' }, ...nodes);
}

function buildComparisonRows(entries, lang) {
  const copy = getCopy(lang);
  return [
    {
      key: 'tier',
      label: copy.dimTier,
      render: (entry) => (
        entry.model && entry.model.tier
          ? el('span', { className: 'ov-tag ov-tag--tier', text: formatTier(entry.model, copy) })
          : el('span', { className: 'ov-hint', text: copy.noValue })
      ),
    },
    {
      key: 'debut',
      label: copy.dimDebutEra,
      render: (entry) => el('span', { className: 'tabular-nums', text: formatDebutEra(entry.model, copy) }),
    },
    {
      key: 'domain',
      label: copy.dimDomain,
      render: (entry) => el('span', { text: formatDomain(entry.model, lang, copy) }),
    },
    {
      key: 'benchmarks',
      label: copy.dimBenchmarks,
      render: (entry) => renderBenchmarksCell(entry.model, lang, copy),
    },
    {
      key: 'footprint',
      label: copy.dimFootprint,
      render: (entry) => el('span', { className: 'tabular-nums', text: formatFootprint(entry.model, lang, copy) }),
    },
    {
      key: 'runtime',
      label: copy.dimRuntime,
      render: (entry) => renderRuntimeCell(entry.model, copy),
    },
    {
      key: 'receipt',
      label: copy.dimReceipt,
      render: (entry) => renderReceiptCell(entry.model, copy),
    },
    {
      key: 'caveat',
      label: copy.dimCaveat,
      render: (entry) => renderCaveatCell(entry.model, copy),
    },
    {
      key: 'links',
      label: copy.dimLinks,
      render: (entry) => renderLinksCell(entry, copy),
    },
  ];
}

function renderTray(state, entries) {
  if (!trayEl) return;
  const lang = state.lang === 'en' ? 'en' : 'zh';
  const copy = getCopy(lang);
  const showTray = entries.length > 0 && state.activeOverlay === null;
  const fp = [
    showTray ? '1' : '0',
    lang,
    entries.map((e) => `${e.id}:${e.name}`).join('|'),
  ].join('::');

  if (fp === lastTrayFp) return;
  lastTrayFp = fp;

  if (!showTray) {
    trayEl.hidden = true;
    clearNode(trayEl);
    return;
  }

  trayEl.setAttribute('aria-label', copy.trayAria);
  const metaEl = el('span', {
    className: 'ov-tray-meta tabular-nums',
    text: fmt(copy.trayCountFmt, { n: entries.length, max: MAX_COMPARE }),
  });

  const chipsWrap = el(
    'div',
    { className: 'ov-tray-chips' },
    ...entries.map((entry) =>
      el(
        'span',
        { className: 'ov-chip', title: entry.name },
        el('span', { className: 'ov-chip-label', text: entry.name }),
        el('button', {
          type: 'button',
          className: 'ov-chip-remove',
          'aria-label': `${copy.removeItem}: ${entry.name}`,
          text: '×',
          onClick: () => handleRemove(entry, null, lang),
        })
      )
    )
  );

  const openBtn = el('button', {
    type: 'button',
    className: 'ov-btn ov-btn--primary ov-tray-open tabular-nums',
    text: fmt(copy.openCompareFmt, { n: entries.length }),
    onClick: (e) => {
      openOverlay('compare-modal', e.currentTarget);
    },
  });

  const clearBtn = el('button', {
    type: 'button',
    className: 'ov-btn ov-tray-clear',
    text: copy.clear,
    onClick: () => handleClear(lang),
  });

  const inner = el(
    'div',
    { className: 'ov-tray-inner' },
    metaEl,
    chipsWrap,
    el('div', { className: 'ov-tray-actions' }, openBtn, clearBtn)
  );

  clearNode(trayEl);
  trayEl.appendChild(inner);
  trayEl.hidden = false;
}

function buildCompareThumb(entry, isMobile = false) {
  const preview = entry && entry.model && entry.model.preview;
  if (!preview || preview.kind !== 'thumb' || typeof preview.src !== 'string') return null;
  const src = preview.src.trim();
  if (!/^(?:\.\/)?assets\/thumbs\/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:svg|webp)$/i.test(src) || src.includes('..')) {
    return null;
  }
  const w = isMobile ? 80 : 96;
  const h = isMobile ? 45 : 54;
  return el('img', {
    className: `ov-compare-thumb${/\.svg$/i.test(src) ? ' is-svg' : ''}`,
    src,
    alt: preview.alt || entry.name || entry.id || '',
    width: String(w),
    height: String(h),
    loading: 'lazy',
    decoding: 'async',
  });
}

function buildDesktopTable(entries, rows, lang, copy) {
  const headRow = el(
    'tr',
    { className: 'ov-compare-tr' },
    el('th', { scope: 'col', className: 'ov-compare-th ov-compare-col-dim', text: copy.dimHeader }),
    ...entries.map((entry, idx) =>
      el(
        'th',
        { scope: 'col', className: 'ov-compare-th' },
        el(
          'div',
          { className: 'ov-compare-col-head' },
          buildCompareThumb(entry, false),
          el(
            'div',
            { className: 'ov-compare-col-title' },
            el('span', { className: 'ov-compare-model-name', text: entry.name }),
            el('span', {
              className: 'ov-compare-model-repo',
              text: entry.model && entry.model.repo_full_name ? entry.model.repo_full_name : entry.id,
            })
          ),
          el('button', {
            type: 'button',
            className: 'ov-icon-btn',
            'data-compare-remove-idx': String(idx),
            'aria-label': `${copy.removeItem}: ${entry.name}`,
            text: '×',
            onClick: () => handleRemove(entry, idx, lang),
          })
        )
      )
    )
  );

  const bodyRows = rows.map((row) =>
    el(
      'tr',
      { className: 'ov-compare-tr' },
      el('th', { scope: 'row', className: 'ov-compare-th ov-compare-col-dim', text: row.label }),
      ...entries.map((entry) => el('td', { className: 'ov-compare-td' }, row.render(entry)))
    )
  );

  return el(
    'div',
    { className: 'ov-table-scroll' },
    el(
      'table',
      { className: 'ov-compare-table' },
      el('thead', null, headRow),
      el('tbody', null, ...bodyRows)
    )
  );
}

function buildMobileCards(entries, rows, lang, copy) {
  return el(
    'div',
    { className: 'ov-compare-cards' },
    ...entries.map((entry, idx) =>
      el(
        'article',
        { className: 'ov-compare-card' },
        el(
          'div',
          { className: 'ov-compare-card-head' },
          buildCompareThumb(entry, true),
          el(
            'div',
            { className: 'ov-compare-col-title' },
            el('h3', { className: 'ov-compare-model-name', text: entry.name }),
            el('span', {
              className: 'ov-compare-model-repo',
              text: entry.model && entry.model.repo_full_name ? entry.model.repo_full_name : entry.id,
            })
          ),
          el('button', {
            type: 'button',
            className: 'ov-icon-btn',
            'data-compare-remove-idx': String(idx),
            'aria-label': `${copy.removeItem}: ${entry.name}`,
            text: '×',
            onClick: () => handleRemove(entry, idx, lang),
          })
        ),
        el(
          'div',
          { className: 'ov-compare-card-grid' },
          ...rows.map((row) =>
            el(
              'div',
              { className: 'ov-compare-card-row' },
              el('div', { className: 'ov-compare-card-key', text: row.label }),
              el('div', { className: 'ov-compare-card-val' }, row.render(entry))
            )
          )
        )
      )
    )
  );
}

function restoreModalFocus(justOpened) {
  if (!activeModalEl) return;
  const closeBtn = activeModalEl.querySelector('#close-compare-modal');
  if (justOpened) {
    pendingRefocusRemoveIdx = null;
    if (closeBtn && typeof closeBtn.focus === 'function') {
      try {
        closeBtn.focus({ preventScroll: true });
      } catch {
        closeBtn.focus();
      }
    }
    return;
  }
  if (pendingRefocusRemoveIdx !== null) {
    const idx = pendingRefocusRemoveIdx;
    pendingRefocusRemoveIdx = null;
    const visibleRemoveBtns = [...activeModalEl.querySelectorAll('[data-compare-remove-idx]')].filter((node) => {
      if (node.hidden) return false;
      return window.getComputedStyle(node).display !== 'none' && node.offsetParent !== null;
    });
    const target = visibleRemoveBtns[Math.min(idx, visibleRemoveBtns.length - 1)] || closeBtn;
    if (target && typeof target.focus === 'function') {
      try {
        target.focus({ preventScroll: true });
      } catch {
        target.focus();
      }
    }
  }
}

function renderModal(state, entries) {
  if (!modalLayerEl) return;
  const lang = state.lang === 'en' ? 'en' : 'zh';
  const copy = getCopy(lang);
  const isOpen = state.activeOverlay === 'compare-modal';
  const fp = [
    isOpen ? '1' : '0',
    lang,
    entries.map((e) => `${e.id}:${e.name}:${e.model ? '1' : '0'}:${e.runnableNow ? '1' : '0'}`).join('|'),
  ].join('::');

  if (!isOpen) {
    if (wasModalOpen || lastModalFp !== fp) {
      detachTrap();
      activeModalEl = null;
      wasModalOpen = false;
      pendingRefocusRemoveIdx = null;
      modalLayerEl.hidden = true;
      clearNode(modalLayerEl);
      lastModalFp = fp;
    }
    return;
  }

  if (fp === lastModalFp && wasModalOpen) return;
  const justOpened = !wasModalOpen;
  lastModalFp = fp;

  detachTrap();

  const backdrop = el('div', {
    className: 'ov-backdrop',
    'data-ov-backdrop': 'compare-modal',
    onClick: () => closeOverlay(),
  });

  const mdBtn = el('button', {
    type: 'button',
    className: 'ov-btn ov-btn--subtle',
    disabled: entries.length === 0,
    text: copy.copyMd,
    onClick: (e) => {
      const md = buildMarkdownTable(entries, lastLang);
      copyText(md, e.currentTarget, copy.copyMdToast, copy.copyMdCopied);
    },
  });

  const jsonBtn = el('button', {
    type: 'button',
    className: 'ov-btn ov-btn--subtle',
    disabled: entries.length === 0,
    text: copy.exportJson,
    onClick: () => {
      exportCompareJson(entries, lastLang);
    },
  });

  const clearAllBtn = el('button', {
    type: 'button',
    className: 'ov-btn ov-btn--danger ov-btn--sm',
    disabled: entries.length === 0,
    text: copy.clear,
    onClick: () => handleClear(lastLang),
  });

  const closeBtn = el('button', {
    id: 'close-compare-modal',
    type: 'button',
    className: 'ov-close-btn',
    'aria-label': copy.closeModal,
    text: '×',
    onClick: () => closeOverlay(),
  });

  const header = el(
    'div',
    { className: 'ov-header' },
    el(
      'div',
      { className: 'ov-header-main' },
      el('h2', { id: 'ov-compare-title', className: 'ov-title', text: copy.modalTitle }),
      el('p', {
        className: 'ov-subtitle tabular-nums',
        text: fmt(copy.modalCountFmt, { n: entries.length, max: MAX_COMPARE }),
      })
    ),
    el('div', { className: 'ov-header-actions' }, closeBtn)
  );

  let bodyContent;
  if (entries.length === 0) {
    bodyContent = el(
      'div',
      { className: 'ov-state' },
      el('h3', { className: 'ov-state-title', text: copy.emptyTitle }),
      el('p', { className: 'ov-state-text', text: copy.emptyBody }),
      el('button', {
        type: 'button',
        className: 'ov-btn ov-btn--primary',
        text: copy.closeAction,
        onClick: () => closeOverlay(),
      })
    );
  } else {
    const toolbar = el(
      'div',
      { className: 'ov-toolbar' },
      el('div', { className: 'ov-toolbar-group' }, mdBtn, jsonBtn),
      el('div', { className: 'ov-toolbar-group' }, clearAllBtn)
    );
    const rows = buildComparisonRows(entries, lang);
    bodyContent = [
      toolbar,
      buildDesktopTable(entries, rows, lang, copy),
      buildMobileCards(entries, rows, lang, copy),
    ];
  }

  const body = el('div', { className: 'ov-modal-body' }, bodyContent);

  const modalEl = el(
    'div',
    {
      id: 'compare-modal',
      className: 'ov-modal ov-modal--compare',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'ov-compare-title',
      tabindex: '-1',
    },
    header,
    body
  );

  clearNode(modalLayerEl);
  modalLayerEl.appendChild(backdrop);
  modalLayerEl.appendChild(modalEl);
  modalLayerEl.hidden = false;

  activeModalEl = modalEl;
  wasModalOpen = true;
  unbindTrap = bindFocusTrap(modalEl, () => closeOverlay());
  restoreModalFocus(justOpened);
}

export function mountCompare(trayRootEl, overlayRootEl) {
  if (trayRootEl instanceof Node) {
    if (trayRootRef !== trayRootEl || !trayEl || !trayRootEl.contains(trayEl)) {
      const existingTray = trayRootEl.querySelector('#compare-tray');
      trayEl = existingTray || el('div', {
        id: 'compare-tray',
        className: 'ov-tray',
        role: 'region',
        'aria-label': COPY.zh.trayAria,
        hidden: true,
      });
      if (!existingTray) {
        trayRootEl.appendChild(trayEl);
      }
      trayRootRef = trayRootEl;
      lastTrayFp = null;
    }
  }

  if (overlayRootEl instanceof Node) {
    if (overlayRootRef !== overlayRootEl || !modalLayerEl || !overlayRootEl.contains(modalLayerEl)) {
      const existingLayer = overlayRootEl.querySelector('.ov-layer[data-ov="compare-modal"]');
      modalLayerEl = existingLayer || el('div', {
        className: 'ov-layer ov-layer--modal',
        'data-ov': 'compare-modal',
        hidden: true,
      });
      if (!existingLayer) {
        overlayRootEl.appendChild(modalLayerEl);
      }
      overlayRootRef = overlayRootEl;
      lastModalFp = null;
      wasModalOpen = false;
    }
  }
}

export function syncCompare(state) {
  if (!state || typeof state !== 'object') return;
  if (!trayEl && !modalLayerEl) return;
  lastLang = state.lang === 'en' ? 'en' : 'zh';
  const entries = resolveEntries(state.compareIds);
  renderTray(state, entries);
  renderModal(state, entries);
}
