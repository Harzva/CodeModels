/* CodeModels — Community Pure-Code Model Submission Validator Drawer
 * Zero-backend structured guardrail validator, live Markdown generator,
 * and safe GitHub Issue prefill launcher.
 * Pure DOM (el()), zero untrusted innerHTML, strict relative .js imports.
 */

import { closeOverlay } from '../core/state.js';
import {
  bindFocusTrap,
  clearNode,
  copyText,
  el,
  safeUrl,
  showToast,
} from '../core/dom.js';

const ISSUE_BASE_URL = 'https://github.com/Harzva/CodeModels/issues/new';
const ISSUE_TEMPLATE = 'submit-code-model.yml';
const MAX_ENCODED_BODY_LEN = 6000;
const MAX_FULL_URL_LEN = 7500;
const SLUG_RE = /^[A-Za-z0-9._-]+$/;
const INT_RE = /^\d+$/;

const TIER_VALUES = Object.freeze(['L1_artifact', 'L2_factory']);

const DOMAIN_OPTIONS = Object.freeze([
  { value: 'face_visual', zh: '人脸与视觉图像 (face_visual)', en: 'Face & Vision Code (face_visual)' },
  { value: 'chat_rules', zh: '对话与显式规则 (chat_rules)', en: 'Chat & Explicit Rules (chat_rules)' },
  { value: 'control_games', zh: '游戏与机器人控制 (control_games)', en: 'Games & Robotics Control (control_games)' },
  { value: 'math_algo', zh: '数学与系统算法 (math_algo)', en: 'Math & Systems Algos (math_algo)' },
  { value: 'evo_factory', zh: '离线代码进化 (evo_factory)', en: 'Evolutionary Codegen (evo_factory)' },
  { value: 'symbolic_eq', zh: '符号方程与树蒸馏 (symbolic_eq)', en: 'Symbolic & Tree Distill (symbolic_eq)' },
  { value: 'world_trace', zh: '世界与轨迹编译 (world_trace)', en: 'World & Trace Compilers (world_trace)' },
  { value: 'other', zh: '其他纯代码领域 (other)', en: 'Other Pure-Code Domain (other)' },
]);

const DOMAIN_VALUES = new Set(DOMAIN_OPTIONS.map((d) => d.value));

const CHECKBOX_KEYS = Object.freeze([
  { key: 'chkNoWeights', id: 'submit-chk-no-weights' },
  { key: 'chkNoNetwork', id: 'submit-chk-no-network' },
  { key: 'chkOpenSource', id: 'submit-chk-open-source' },
  { key: 'chkNotRunner', id: 'submit-chk-not-runner' },
]);

const COPY = Object.freeze({
  zh: {
    dialogTitle: '提交纯代码模型',
    dialogSubtitle: '零后端本地校验 · 生成结构化 GitHub Issue',
    closeLabel: '关闭提交弹窗',
    intro: '所有投稿均需通过「运行期 0 权重 · 0 Token · 源码公开」核验红线。填写后实时生成可审计 Markdown 模板，不会向任何第三方发送数据。',
    fieldsLegend: '模型元数据与核验凭据',
    repoLabel: '仓库地址（GitHub HTTPS）',
    repoPlaceholder: 'https://github.com/owner/repo',
    repoHint: '仅接受 https://github.com/<owner>/<repo>',
    nameLabel: '模型名称',
    namePlaceholder: '例如：FunSearch Bin Packing',
    nameHint: '至少 2 个字符，建议与仓库主项目一致',
    tierLabel: '模型层级',
    tierPlaceholder: '请选择层级',
    tierL1: 'L1_artifact — 可直接运行的纯代码成品',
    tierL2: 'L2_factory — 离线炼制/进化代码工厂',
    domainLabel: '能力领域',
    domainPlaceholder: '请选择领域',
    locLabel: '核心代码行数（LOC）',
    locPlaceholder: '例如：44',
    locHint: '正整数（>= 1），统计核心推理逻辑行数',
    entrypointLabel: '成品入口 URL（HTTPS）',
    entrypointPlaceholder: 'https://github.com/owner/repo/blob/main/solver.py',
    entrypointHint: '须为公开可访问的 https:// 源码或入口链接',
    proofLabel: '基准测试 / 指标复现证明',
    proofPlaceholder: '描述公开数据集、实测延迟或误差指标、复现命令及 commit/receipt 证据（至少 10 个字符）…',
    proofHint: '至少 10 个字符，便于维护者按证据独立复现',
    checklistLegend: '4 项强制核验红线（必须全部勾选）',
    chkNoWeights: '运行期零神经网络权重（不含 .pt / .safetensors / .gguf / .onnx 权重推理）',
    chkNoNetwork: '运行期零 API Token 与零外网请求（可断网审计与本地执行）',
    chkOpenSource: '源码完全公开且可本地复现（含清晰入口文件与复现说明）',
    chkNotRunner: '非本地 GGUF / Ollama / vLLM 推理封装器（结果由纯代码逻辑产出）',
    validationReadyTitle: '全部核验项已通过，可提交 GitHub Issue',
    validationReadyNote: '点击下方按钮将打开预填好的 GitHub Issue 页面，或先复制下方 Markdown 模板备存。',
    validationPendingTitle: (n) => `尚有 ${n} 项待补全或修正（完成后解锁 GitHub 提交）：`,
    urlTruncatedWarning: '提示：生成的 Markdown 超过 GitHub URL 预填长度上限（约 6,000 字符）。链接已安全截断摘要，请务必先点击「复制 Markdown 模板」，并在打开的 Issue 中粘贴完整内容。',
    submitCta: '在 GitHub 提交 Issue ↗',
    submitBlockedHint: '提交前请先修正上方列出的红线项。',
    copyBtn: '复制 Markdown 模板',
    copiedBtn: '✓ 已复制',
    copyToast: '已复制 Markdown 投稿模板',
    resetBtn: '清空草稿',
    resetToast: '已清空投稿草稿',
    previewTitle: '实时 Markdown 预览',
    missingToast: (n) => `尚有 ${n} 项核验未通过，请先补全`,
    err: {
      repo_required: '请填写 GitHub 仓库地址（https://github.com/owner/repo）',
      repo_invalid_url: '仓库地址格式无效，请使用完整的 https://github.com/owner/repo',
      repo_protocol: '仓库地址必须使用 https:// 协议（拒绝 http://、javascript: 等协议）',
      repo_credentials: '仓库地址不得包含用户名或密码信息',
      repo_host: '仓库地址主机名必须是 github.com',
      repo_path: '仓库地址路径必须严格为 /owner/repo 格式',
      name_required: '请填写模型名称',
      name_min: '模型名称至少需要 2 个字符',
      tier_required: '请选择模型层级（L1_artifact 或 L2_factory）',
      domain_required: '请选择能力领域',
      loc_required: '请填写核心代码行数（LOC）',
      loc_invalid: '核心代码行数必须为大于等于 1 的有限正整数',
      entry_required: '请填写成品入口 URL（https://…）',
      entry_invalid_url: '成品入口 URL 格式无效',
      entry_protocol: '成品入口 URL 必须使用 https:// 协议（拒绝 http://、javascript: 等协议）',
      entry_credentials: '成品入口 URL 不得包含用户名或密码信息',
      entry_host: '成品入口 URL 主机名无效',
      proof_required: '请填写基准测试或指标复现证明',
      proof_min: '基准测试 / 指标复现证明至少需要 10 个字符',
      chkNoWeights: '必须勾选红线 1：运行期零神经网络权重',
      chkNoNetwork: '必须勾选红线 2：运行期零 API Token 与零外网请求',
      chkOpenSource: '必须勾选红线 3：源码完全公开且可本地复现',
      chkNotRunner: '必须勾选红线 4：非本地 GGUF / Ollama / vLLM 推理封装器',
    },
  },
  en: {
    dialogTitle: 'Submit Pure-Code Model',
    dialogSubtitle: 'Zero-backend validator · Generates structured GitHub Issue',
    closeLabel: 'Close submission dialog',
    intro: 'Every submission must pass the runtime firewall (0 weights, 0 API tokens, open reproducible source). Validation runs locally in your browser and never sends data to third parties.',
    fieldsLegend: 'Model Metadata & Proof',
    repoLabel: 'Repository URL (GitHub HTTPS)',
    repoPlaceholder: 'https://github.com/owner/repo',
    repoHint: 'Only https://github.com/<owner>/<repo> is accepted',
    nameLabel: 'Model Name',
    namePlaceholder: 'e.g. FunSearch Bin Packing',
    nameHint: 'At least 2 characters, matching the upstream project',
    tierLabel: 'Tier',
    tierPlaceholder: 'Select tier',
    tierL1: 'L1_artifact — Directly runnable pure-code artifact',
    tierL2: 'L2_factory — Offline code-evolution / distillation factory',
    domainLabel: 'Domain',
    domainPlaceholder: 'Select domain',
    locLabel: 'Core LOC',
    locPlaceholder: 'e.g. 44',
    locHint: 'Positive integer (>= 1) for the core inference logic',
    entrypointLabel: 'Artifact Entrypoint URL (HTTPS)',
    entrypointPlaceholder: 'https://github.com/owner/repo/blob/main/solver.py',
    entrypointHint: 'Must be a valid public https:// source or entrypoint link',
    proofLabel: 'Benchmark / Metric Proof',
    proofPlaceholder: 'Describe public dataset, measured latency or error metric, repro command, and commit/receipt evidence (min 10 chars)...',
    proofHint: 'At least 10 characters so reviewers can reproduce independently',
    checklistLegend: '4 Mandatory Firewall Checks (all required)',
    chkNoWeights: 'Zero runtime neural weights (no .pt / .safetensors / .gguf / .onnx inference)',
    chkNoNetwork: 'Zero runtime API tokens & zero outbound network calls (offline-auditable)',
    chkOpenSource: 'Open, fully reproducible source code (clear entrypoint & repro steps)',
    chkNotRunner: 'Not a local GGUF / Ollama / vLLM runner wrapper (outputs come from pure code)',
    validationReadyTitle: 'All guardrails passed — ready to open GitHub Issue',
    validationReadyNote: 'Click the button below to open a prefilled GitHub Issue, or copy the Markdown template below.',
    validationPendingTitle: (n) => `${n} guardrail item${n === 1 ? '' : 's'} remaining before GitHub submission:`,
    urlTruncatedWarning: 'Notice: The generated Markdown exceeds GitHub’s URL prefill limit (~6,000 encoded chars). The link body is safely truncated — click "Copy Markdown Template" and paste the full body into the Issue.',
    submitCta: 'Submit Issue on GitHub ↗',
    submitBlockedHint: 'Fix the listed guardrail items above to enable the GitHub Issue link.',
    copyBtn: 'Copy Markdown Template',
    copiedBtn: '✓ Copied',
    copyToast: 'Copied Markdown submission template',
    resetBtn: 'Clear Draft',
    resetToast: 'Cleared submission draft',
    previewTitle: 'Live Markdown Preview',
    missingToast: (n) => `${n} guardrail item${n === 1 ? '' : 's'} still need attention`,
    err: {
      repo_required: 'Repository URL is required (https://github.com/owner/repo)',
      repo_invalid_url: 'Repository URL is invalid; use https://github.com/owner/repo',
      repo_protocol: 'Repository URL must use https:// (http://, javascript:, etc. are rejected)',
      repo_credentials: 'Repository URL must not contain embedded credentials',
      repo_host: 'Repository URL host must be github.com',
      repo_path: 'Repository URL path must match /owner/repo',
      name_required: 'Model name is required',
      name_min: 'Model name must be at least 2 characters',
      tier_required: 'Please select a tier (L1_artifact or L2_factory)',
      domain_required: 'Please select a domain',
      loc_required: 'Core LOC is required',
      loc_invalid: 'Core LOC must be a finite positive integer >= 1',
      entry_required: 'Artifact entrypoint URL is required (https://...)',
      entry_invalid_url: 'Artifact entrypoint URL is invalid',
      entry_protocol: 'Artifact entrypoint URL must use https:// (http://, javascript:, etc. are rejected)',
      entry_credentials: 'Artifact entrypoint URL must not contain embedded credentials',
      entry_host: 'Artifact entrypoint URL host is invalid',
      proof_required: 'Benchmark / metric proof is required',
      proof_min: 'Benchmark / metric proof must be at least 10 characters',
      chkNoWeights: 'Check guardrail 1: Zero runtime neural weights',
      chkNoNetwork: 'Check guardrail 2: Zero runtime API tokens / network',
      chkOpenSource: 'Check guardrail 3: Open reproducible source',
      chkNotRunner: 'Check guardrail 4: Not a local GGUF / Ollama / vLLM runner',
    },
  },
});

const INITIAL_DRAFT = Object.freeze({
  repoUrl: '',
  modelName: '',
  tier: '',
  domain: '',
  coreLoc: '',
  entrypointUrl: '',
  proof: '',
  chkNoWeights: false,
  chkNoNetwork: false,
  chkOpenSource: false,
  chkNotRunner: false,
});

let draft = { ...INITIAL_DRAFT };
let touched = {};
let layerEl = null;
let dialogEl = null;
let backdropEl = null;
let unbindTrap = null;
let currentLang = 'zh';
let isOpen = false;
let refs = null;

function sanitizeInline(val) {
  return String(val ?? '').replace(/[\r\n]+/g, ' ').trim();
}

function getCopy(lang) {
  return lang === 'en' ? COPY.en : COPY.zh;
}

function validateGithubRepoUrl(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return { ok: false, code: 'repo_required', normalized: '' };
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, code: 'repo_invalid_url', normalized: '' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, code: 'repo_protocol', normalized: '' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, code: 'repo_credentials', normalized: '' };
  }
  if (parsed.hostname.toLowerCase() !== 'github.com') {
    return { ok: false, code: 'repo_host', normalized: '' };
  }
  const parts = parsed.pathname.split('/').filter(Boolean);
  if (parts.length !== 2) {
    return { ok: false, code: 'repo_path', normalized: '' };
  }
  const owner = parts[0];
  const rawRepo = parts[1].replace(/\.git$/i, '');
  if (
    !owner ||
    !rawRepo ||
    owner === '.' ||
    owner === '..' ||
    rawRepo === '.' ||
    rawRepo === '..' ||
    !SLUG_RE.test(owner) ||
    !SLUG_RE.test(rawRepo)
  ) {
    return { ok: false, code: 'repo_path', normalized: '' };
  }
  const normalized = safeUrl(`https://github.com/${owner}/${rawRepo}`);
  if (!normalized) {
    return { ok: false, code: 'repo_invalid_url', normalized: '' };
  }
  return { ok: true, code: null, normalized };
}

function validateHttpsUrl(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return { ok: false, code: 'entry_required', normalized: '' };
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, code: 'entry_invalid_url', normalized: '' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, code: 'entry_protocol', normalized: '' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, code: 'entry_credentials', normalized: '' };
  }
  if (!parsed.hostname || !parsed.hostname.includes('.')) {
    return { ok: false, code: 'entry_host', normalized: '' };
  }
  const normalized = safeUrl(parsed.href);
  if (!normalized) {
    return { ok: false, code: 'entry_invalid_url', normalized: '' };
  }
  return { ok: true, code: null, normalized };
}

function validateDraft(d, lang) {
  const copy = getCopy(lang);
  const fieldErrors = {};
  const items = [];

  const pushError = (fieldKey, code, targetId) => {
    const message = copy.err[code] || code;
    fieldErrors[fieldKey] = message;
    items.push({ fieldKey, message, targetId });
  };

  const repoCheck = validateGithubRepoUrl(d.repoUrl);
  if (!repoCheck.ok) {
    pushError('repoUrl', repoCheck.code, 'submit-repo-url');
  }

  const cleanName = sanitizeInline(d.modelName);
  if (!cleanName) {
    pushError('modelName', 'name_required', 'submit-model-name');
  } else if (cleanName.length < 2) {
    pushError('modelName', 'name_min', 'submit-model-name');
  }

  if (!TIER_VALUES.includes(d.tier)) {
    pushError('tier', 'tier_required', 'submit-tier');
  }

  if (!DOMAIN_VALUES.has(d.domain)) {
    pushError('domain', 'domain_required', 'submit-domain');
  }

  const rawLoc = String(d.coreLoc ?? '').trim();
  let normalizedLoc = rawLoc;
  if (!rawLoc) {
    pushError('coreLoc', 'loc_required', 'submit-core-loc');
  } else if (!INT_RE.test(rawLoc)) {
    pushError('coreLoc', 'loc_invalid', 'submit-core-loc');
  } else {
    const locNum = Number(rawLoc);
    if (!Number.isFinite(locNum) || !Number.isSafeInteger(locNum) || locNum < 1) {
      pushError('coreLoc', 'loc_invalid', 'submit-core-loc');
    } else {
      normalizedLoc = String(locNum);
    }
  }

  const entryCheck = validateHttpsUrl(d.entrypointUrl);
  if (!entryCheck.ok) {
    pushError('entrypointUrl', entryCheck.code, 'submit-entrypoint-url');
  }

  const cleanProof = String(d.proof ?? '').trim();
  if (!cleanProof) {
    pushError('proof', 'proof_required', 'submit-proof');
  } else if (cleanProof.length < 10) {
    pushError('proof', 'proof_min', 'submit-proof');
  }

  for (const chk of CHECKBOX_KEYS) {
    if (!d[chk.key]) {
      pushError(chk.key, chk.key, chk.id);
    }
  }

  return {
    valid: items.length === 0,
    fieldErrors,
    items,
    normalizedRepoUrl: repoCheck.ok ? repoCheck.normalized : sanitizeInline(d.repoUrl),
    normalizedEntryUrl: entryCheck.ok ? entryCheck.normalized : sanitizeInline(d.entrypointUrl),
    normalizedLoc,
  };
}

function buildMarkdown(d, validation) {
  const name = sanitizeInline(d.modelName) || '<model-name>';
  const repo = validation.normalizedRepoUrl || '<https://github.com/owner/repo>';
  const tier = d.tier || '<L1_artifact | L2_factory>';
  const domain = d.domain || '<domain>';
  const loc = validation.normalizedLoc || '<positive integer>';
  const entry = validation.normalizedEntryUrl || '<https://...>';
  const proof = String(d.proof ?? '').trim() || '<benchmark / dataset / reproducible receipt>';
  const mark = (v) => (v ? 'x' : ' ');

  return [
    '### Model Name',
    name,
    '',
    '### Repository URL',
    repo,
    '',
    '### Tier',
    tier,
    '',
    '### Domain',
    domain,
    '',
    '### Core LOC',
    loc,
    '',
    '### Artifact Entrypoint URL',
    entry,
    '',
    '### Benchmark / Metric Proof',
    proof,
    '',
    '### Mandatory Firewall Checklist',
    `- [${mark(d.chkNoWeights)}] Zero runtime neural weights (运行期零神经网络权重)`,
    `- [${mark(d.chkNoNetwork)}] Zero runtime API tokens / outbound network (运行期零 API Token 与零外网请求)`,
    `- [${mark(d.chkOpenSource)}] Open, reproducible source code (源码完全公开且可本地复现)`,
    `- [${mark(d.chkNotRunner)}] Not a local GGUF / Ollama / vLLM runner wrapper (非本地 GGUF / Ollama / vLLM 推理封装器)`,
    '',
    '<!-- Generated locally by CodeModels Submission Validator (0 backend calls) -->',
  ].join('\n');
}

function sliceByCodePoints(str, maxLen) {
  const points = Array.from(str);
  return points.slice(0, maxLen).join('');
}

function buildSafeIssueUrl(title, markdownBody) {
  const safeTitle = sliceByCodePoints(sanitizeInline(title) || '[Model Submission]', 180);
  const basePrefix = `${ISSUE_BASE_URL}?template=${encodeURIComponent(ISSUE_TEMPLATE)}&title=${encodeURIComponent(safeTitle)}&body=`;
  const fullEncodedBody = encodeURIComponent(markdownBody);
  const fullUrl = `${basePrefix}${fullEncodedBody}`;

  if (fullEncodedBody.length <= MAX_ENCODED_BODY_LEN && fullUrl.length <= MAX_FULL_URL_LEN) {
    return {
      href: safeUrl(fullUrl),
      truncated: false,
    };
  }

  const notice = '\n\n> [Truncated to fit GitHub URL limit (~6,000 encoded chars). Paste the full Markdown copied from CodeModels.]';
  const budget = Math.max(0, Math.min(MAX_ENCODED_BODY_LEN, MAX_FULL_URL_LEN - basePrefix.length));
  const points = Array.from(markdownBody);

  let lo = 0;
  let hi = points.length;
  let best = notice;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const candidate = `${points.slice(0, mid).join('')}${notice}`;
    if (encodeURIComponent(candidate).length <= budget) {
      best = candidate;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  const truncatedUrl = `${basePrefix}${encodeURIComponent(best)}`;
  return {
    href: safeUrl(truncatedUrl) || safeUrl(`${ISSUE_BASE_URL}?template=${encodeURIComponent(ISSUE_TEMPLATE)}`),
    truncated: true,
  };
}

function focusFieldById(id) {
  if (!id || !dialogEl) return;
  const node = dialogEl.querySelector(`#${id}`);
  if (node && typeof node.focus === 'function') {
    node.focus();
    if (typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ block: 'nearest' });
    }
  }
}

function markAllTouched() {
  touched = {
    repoUrl: true,
    modelName: true,
    tier: true,
    domain: true,
    coreLoc: true,
    entrypointUrl: true,
    proof: true,
    chkNoWeights: true,
    chkNoNetwork: true,
    chkOpenSource: true,
    chkNotRunner: true,
  };
}

function applyLocaleText() {
  if (!refs) return;
  const copy = getCopy(currentLang);
  refs.title.textContent = copy.dialogTitle;
  refs.subtitle.textContent = copy.dialogSubtitle;
  refs.closeBtn.setAttribute('aria-label', copy.closeLabel);
  refs.closeBtn.title = copy.closeLabel;
  refs.intro.textContent = copy.intro;
  refs.fieldsLegend.textContent = copy.fieldsLegend;

  refs.repoLabelText.textContent = copy.repoLabel;
  refs.repoInput.placeholder = copy.repoPlaceholder;
  refs.repoHint.textContent = copy.repoHint;

  refs.nameLabelText.textContent = copy.nameLabel;
  refs.nameInput.placeholder = copy.namePlaceholder;
  refs.nameHint.textContent = copy.nameHint;

  refs.tierLabelText.textContent = copy.tierLabel;
  refs.tierPlaceholderOpt.textContent = copy.tierPlaceholder;
  refs.tierL1Opt.textContent = copy.tierL1;
  refs.tierL2Opt.textContent = copy.tierL2;

  refs.domainLabelText.textContent = copy.domainLabel;
  refs.domainPlaceholderOpt.textContent = copy.domainPlaceholder;
  for (const item of DOMAIN_OPTIONS) {
    const opt = refs.domainOpts[item.value];
    if (opt) opt.textContent = currentLang === 'en' ? item.en : item.zh;
  }

  refs.locLabelText.textContent = copy.locLabel;
  refs.locInput.placeholder = copy.locPlaceholder;
  refs.locHint.textContent = copy.locHint;

  refs.entryLabelText.textContent = copy.entrypointLabel;
  refs.entryInput.placeholder = copy.entrypointPlaceholder;
  refs.entryHint.textContent = copy.entrypointHint;

  refs.proofLabelText.textContent = copy.proofLabel;
  refs.proofInput.placeholder = copy.proofPlaceholder;
  refs.proofHint.textContent = copy.proofHint;

  refs.checklistLegend.textContent = copy.checklistLegend;
  refs.chkTexts.chkNoWeights.textContent = copy.chkNoWeights;
  refs.chkTexts.chkNoNetwork.textContent = copy.chkNoNetwork;
  refs.chkTexts.chkOpenSource.textContent = copy.chkOpenSource;
  refs.chkTexts.chkNotRunner.textContent = copy.chkNotRunner;

  refs.copyBtn.textContent = copy.copyBtn;
  delete refs.copyBtn.dataset.origCopyLabel;
  refs.resetBtn.textContent = copy.resetBtn;
  refs.previewTitle.textContent = copy.previewTitle;
  refs.previewSection.setAttribute('aria-label', copy.previewTitle);
}

function updateValidationAndPreview() {
  if (!refs) return;
  const copy = getCopy(currentLang);
  const validation = validateDraft(draft, currentLang);
  const markdown = buildMarkdown(draft, validation);

  // Update per-field error messages & aria-invalid without replacing inputs
  const controlMap = {
    repoUrl: { input: refs.repoInput, err: refs.repoErr },
    modelName: { input: refs.nameInput, err: refs.nameErr },
    tier: { input: refs.tierInput, err: refs.tierErr },
    domain: { input: refs.domainInput, err: refs.domainErr },
    coreLoc: { input: refs.locInput, err: refs.locErr },
    entrypointUrl: { input: refs.entryInput, err: refs.entryErr },
    proof: { input: refs.proofInput, err: refs.proofErr },
  };
  for (const [key, pair] of Object.entries(controlMap)) {
    const errMsg = validation.fieldErrors[key] || '';
    const show = Boolean(touched[key] && errMsg);
    pair.input.classList.toggle('is-invalid', show);
    if (show) {
      pair.input.setAttribute('aria-invalid', 'true');
      pair.err.textContent = errMsg;
      pair.err.hidden = false;
    } else {
      pair.input.removeAttribute('aria-invalid');
      pair.err.textContent = '';
      pair.err.hidden = true;
    }
  }

  let uncheckedTouchedCount = 0;
  for (const chk of CHECKBOX_KEYS) {
    const box = refs.chkInputs[chk.key];
    const show = Boolean(touched[chk.key] && validation.fieldErrors[chk.key]);
    if (show) {
      uncheckedTouchedCount += 1;
      box.setAttribute('aria-invalid', 'true');
    } else {
      box.removeAttribute('aria-invalid');
    }
  }
  if (uncheckedTouchedCount > 0) {
    refs.checksErr.textContent = copy.err[CHECKBOX_KEYS.find((c) => !draft[c.key])?.key] || '';
    refs.checksErr.hidden = false;
  } else {
    refs.checksErr.textContent = '';
    refs.checksErr.hidden = true;
  }

  // Always update live inline validation summary (never silently hide why blocked)
  clearNode(refs.validationBox);
  refs.validationBox.classList.toggle('ov-notice--danger', !validation.valid);

  if (validation.valid) {
    refs.validationBox.appendChild(
      el('span', { className: 'ov-notice-title', text: copy.validationReadyTitle })
    );
    refs.validationBox.appendChild(
      el('span', { className: 'ov-hint', text: copy.validationReadyNote })
    );
  } else {
    refs.validationBox.appendChild(
      el('span', {
        className: 'ov-notice-title',
        text: copy.validationPendingTitle(validation.items.length),
      })
    );
    const list = el('ul', { className: 'ov-notice-list' });
    for (const item of validation.items) {
      list.appendChild(
        el(
          'li',
          null,
          el('a', {
            className: 'ov-link',
            href: `#${item.targetId}`,
            text: item.message,
            onClick: (e) => {
              e.preventDefault();
              touched[item.fieldKey] = true;
              updateValidationAndPreview();
              focusFieldById(item.targetId);
            },
          })
        )
      );
    }
    refs.validationBox.appendChild(list);
  }

  // Update Markdown preview (strict textContent, zero innerHTML)
  refs.previewCode.textContent = markdown;
  refs.currentMarkdown = markdown;

  // Update GitHub Issue CTA and URL-length guard warning
  let issueInfo = { href: null, truncated: false };
  if (validation.valid) {
    const issueTitle = `[Model Submission] ${sanitizeInline(draft.modelName)}`;
    issueInfo = buildSafeIssueUrl(issueTitle, markdown);
  }

  refs.truncNotice.hidden = !(validation.valid && issueInfo.truncated);
  refs.truncNotice.textContent = copy.urlTruncatedWarning;
  refs.blockedHint.hidden = validation.valid;
  refs.blockedHint.textContent = copy.submitBlockedHint;

  const desiredTag = validation.valid && issueInfo.href ? 'a' : 'button';
  const currentTag = refs.ctaNode ? refs.ctaNode.tagName.toLowerCase() : '';
  const hadFocus = refs.ctaNode && document.activeElement === refs.ctaNode;

  if (currentTag !== desiredTag) {
    let nextCta;
    if (desiredTag === 'a') {
      nextCta = el('a', {
        id: 'submit-github-cta',
        className: 'ov-btn ov-btn--primary',
        href: issueInfo.href,
        target: '_blank',
        rel: 'noopener noreferrer',
        text: copy.submitCta,
      });
    } else {
      nextCta = el('button', {
        id: 'submit-github-cta',
        type: 'button',
        className: 'ov-btn ov-btn--primary',
        'aria-disabled': 'true',
        'aria-describedby': 'submit-validation-summary',
        text: copy.submitCta,
        onClick: () => {
          markAllTouched();
          const cur = validateDraft(draft, currentLang);
          updateValidationAndPreview();
          showToast(getCopy(currentLang).missingToast(cur.items.length));
          if (cur.items[0]) {
            focusFieldById(cur.items[0].targetId);
          }
        },
      });
    }
    if (refs.ctaNode && refs.ctaNode.parentNode) {
      refs.ctaNode.parentNode.replaceChild(nextCta, refs.ctaNode);
    } else {
      refs.ctaSlot.appendChild(nextCta);
    }
    refs.ctaNode = nextCta;
    if (hadFocus) nextCta.focus();
  } else if (desiredTag === 'a') {
    refs.ctaNode.setAttribute('href', issueInfo.href);
    refs.ctaNode.textContent = copy.submitCta;
  } else {
    refs.ctaNode.textContent = copy.submitCta;
  }
}

function makeField({
  fieldKey,
  id,
  labelNode,
  control,
  hintId,
  errId,
  full = false,
  showHint = true,
}) {
  const hint = el('span', { id: hintId, className: 'ov-hint', hidden: !showHint });
  const err = el('span', { id: errId, className: 'ov-field-error', hidden: true });
  control.setAttribute('aria-describedby', showHint ? `${hintId} ${errId}` : errId);
  const wrapper = el(
    'div',
    { className: full ? 'ov-field ov-field--full' : 'ov-field' },
    el('label', { className: 'ov-label', for: id }, labelNode, el('span', { className: 'ov-required', 'aria-hidden': 'true', text: '*' })),
    control,
    hint,
    err
  );
  return { wrapper, hint, err, fieldKey };
}

function buildDialog() {
  backdropEl = el('div', {
    className: 'ov-backdrop',
    onClick: () => closeOverlay(),
  });

  const titleEl = el('h2', { id: 'ov-submit-title', className: 'ov-title' });
  const subtitleEl = el('p', { className: 'ov-subtitle' });
  const closeBtn = el('button', {
    id: 'close-submit-modal',
    type: 'button',
    className: 'ov-close-btn',
    text: '×',
    onClick: () => closeOverlay(),
  });

  const header = el(
    'header',
    { className: 'ov-header' },
    el('div', { className: 'ov-header-main' }, titleEl, subtitleEl),
    el('div', { className: 'ov-header-actions' }, closeBtn)
  );

  const intro = el('p', { className: 'ov-summary' });
  const fieldsLegend = el('h3', { id: 'submit-meta-heading', className: 'ov-section-title' });

  const repoLabelText = document.createTextNode('');
  const repoInput = el('input', {
    id: 'submit-repo-url',
    className: 'ov-input',
    type: 'url',
    inputmode: 'url',
    autocomplete: 'off',
    spellcheck: 'false',
    required: true,
    value: draft.repoUrl,
    onInput: (e) => {
      draft.repoUrl = e.target.value;
      updateValidationAndPreview();
    },
    onBlur: () => {
      touched.repoUrl = true;
      updateValidationAndPreview();
    },
  });
  const repoField = makeField({
    fieldKey: 'repoUrl',
    id: 'submit-repo-url',
    labelNode: repoLabelText,
    control: repoInput,
    hintId: 'submit-repo-hint',
    errId: 'submit-repo-err',
    full: true,
  });

  const nameLabelText = document.createTextNode('');
  const nameInput = el('input', {
    id: 'submit-model-name',
    className: 'ov-input',
    type: 'text',
    autocomplete: 'off',
    maxlength: '120',
    required: true,
    value: draft.modelName,
    onInput: (e) => {
      draft.modelName = e.target.value;
      updateValidationAndPreview();
    },
    onBlur: () => {
      touched.modelName = true;
      updateValidationAndPreview();
    },
  });
  const nameField = makeField({
    fieldKey: 'modelName',
    id: 'submit-model-name',
    labelNode: nameLabelText,
    control: nameInput,
    hintId: 'submit-name-hint',
    errId: 'submit-name-err',
  });

  const locLabelText = document.createTextNode('');
  const locInput = el('input', {
    id: 'submit-core-loc',
    className: 'ov-input tabular-nums',
    type: 'number',
    min: '1',
    step: '1',
    inputmode: 'numeric',
    required: true,
    value: draft.coreLoc,
    onInput: (e) => {
      draft.coreLoc = e.target.value;
      updateValidationAndPreview();
    },
    onBlur: () => {
      touched.coreLoc = true;
      updateValidationAndPreview();
    },
  });
  const locField = makeField({
    fieldKey: 'coreLoc',
    id: 'submit-core-loc',
    labelNode: locLabelText,
    control: locInput,
    hintId: 'submit-loc-hint',
    errId: 'submit-loc-err',
  });

  const tierLabelText = document.createTextNode('');
  const tierPlaceholderOpt = el('option', { value: '' });
  const tierL1Opt = el('option', { value: 'L1_artifact' });
  const tierL2Opt = el('option', { value: 'L2_factory' });
  const tierInput = el(
    'select',
    {
      id: 'submit-tier',
      className: 'ov-select',
      required: true,
      onChange: (e) => {
        draft.tier = e.target.value;
        touched.tier = true;
        updateValidationAndPreview();
      },
      onBlur: () => {
        touched.tier = true;
        updateValidationAndPreview();
      },
    },
    tierPlaceholderOpt,
    tierL1Opt,
    tierL2Opt
  );
  tierInput.value = draft.tier;
  const tierField = makeField({
    fieldKey: 'tier',
    id: 'submit-tier',
    labelNode: tierLabelText,
    control: tierInput,
    hintId: 'submit-tier-hint',
    errId: 'submit-tier-err',
    full: true,
    showHint: false,
  });

  const domainLabelText = document.createTextNode('');
  const domainPlaceholderOpt = el('option', { value: '' });
  const domainOpts = {};
  const domainInput = el(
    'select',
    {
      id: 'submit-domain',
      className: 'ov-select',
      required: true,
      onChange: (e) => {
        draft.domain = e.target.value;
        touched.domain = true;
        updateValidationAndPreview();
      },
      onBlur: () => {
        touched.domain = true;
        updateValidationAndPreview();
      },
    },
    domainPlaceholderOpt
  );
  for (const item of DOMAIN_OPTIONS) {
    const opt = el('option', { value: item.value });
    domainOpts[item.value] = opt;
    domainInput.appendChild(opt);
  }
  domainInput.value = draft.domain;
  const domainField = makeField({
    fieldKey: 'domain',
    id: 'submit-domain',
    labelNode: domainLabelText,
    control: domainInput,
    hintId: 'submit-domain-hint',
    errId: 'submit-domain-err',
    full: true,
    showHint: false,
  });

  const entryLabelText = document.createTextNode('');
  const entryInput = el('input', {
    id: 'submit-entrypoint-url',
    className: 'ov-input',
    type: 'url',
    inputmode: 'url',
    autocomplete: 'off',
    spellcheck: 'false',
    required: true,
    value: draft.entrypointUrl,
    onInput: (e) => {
      draft.entrypointUrl = e.target.value;
      updateValidationAndPreview();
    },
    onBlur: () => {
      touched.entrypointUrl = true;
      updateValidationAndPreview();
    },
  });
  const entryField = makeField({
    fieldKey: 'entrypointUrl',
    id: 'submit-entrypoint-url',
    labelNode: entryLabelText,
    control: entryInput,
    hintId: 'submit-entry-hint',
    errId: 'submit-entry-err',
    full: true,
  });

  const proofLabelText = document.createTextNode('');
  const proofInput = el('textarea', {
    id: 'submit-proof',
    className: 'ov-textarea',
    rows: '4',
    required: true,
    onInput: (e) => {
      draft.proof = e.target.value;
      updateValidationAndPreview();
    },
    onBlur: () => {
      touched.proof = true;
      updateValidationAndPreview();
    },
  });
  proofInput.value = draft.proof;
  const proofField = makeField({
    fieldKey: 'proof',
    id: 'submit-proof',
    labelNode: proofLabelText,
    control: proofInput,
    hintId: 'submit-proof-hint',
    errId: 'submit-proof-err',
    full: true,
  });

  const checklistLegend = el('h3', { id: 'submit-checklist-heading', className: 'ov-section-title' });
  const checklist = el('div', {
    className: 'ov-checks',
    role: 'group',
    'aria-labelledby': 'submit-checklist-heading',
  });
  const chkInputs = {};
  const chkTexts = {};
  for (const chk of CHECKBOX_KEYS) {
    const input = el('input', {
      id: chk.id,
      type: 'checkbox',
      className: 'ov-checkbox',
      checked: Boolean(draft[chk.key]),
      onChange: (e) => {
        draft[chk.key] = Boolean(e.target.checked);
        touched[chk.key] = true;
        updateValidationAndPreview();
      },
    });
    const textSpan = el('span', { className: 'ov-check-text' });
    const row = el('label', { className: 'ov-check-row', for: chk.id }, input, textSpan);
    chkInputs[chk.key] = input;
    chkTexts[chk.key] = textSpan;
    checklist.appendChild(row);
  }
  const checksErr = el('span', { id: 'submit-checks-err', className: 'ov-field-error', hidden: true });
  const checklistSection = el('section', { className: 'ov-section' }, checklistLegend, checklist, checksErr);

  const metaSection = el(
    'section',
    { className: 'ov-section', 'aria-labelledby': 'submit-meta-heading' },
    fieldsLegend,
    el(
      'div',
      { className: 'ov-form-grid' },
      repoField.wrapper,
      nameField.wrapper,
      locField.wrapper,
      tierField.wrapper,
      domainField.wrapper,
      entryField.wrapper,
      proofField.wrapper
    )
  );

  const validationBox = el('div', {
    id: 'submit-validation-summary',
    className: 'ov-notice',
    role: 'status',
    'aria-live': 'polite',
  });

  const truncNotice = el('div', {
    className: 'ov-notice ov-notice--amber',
    role: 'note',
    hidden: true,
  });

  const blockedHint = el('span', {
    className: 'ov-hint',
    hidden: true,
  });

  const previewTitle = el('span', { className: 'ov-preview-title' });
  const copyBtn = el('button', {
    id: 'submit-copy-md',
    type: 'button',
    className: 'ov-btn ov-btn--subtle',
    onClick: () => {
      const copy = getCopy(currentLang);
      copyText(refs.currentMarkdown, copyBtn, copy.copyToast, copy.copiedBtn);
    },
  });
  const resetBtn = el('button', {
    id: 'submit-reset-draft',
    type: 'button',
    className: 'ov-btn',
    onClick: () => {
      draft = { ...INITIAL_DRAFT };
      touched = {};
      refs.repoInput.value = '';
      refs.nameInput.value = '';
      refs.tierInput.value = '';
      refs.domainInput.value = '';
      refs.locInput.value = '';
      refs.entryInput.value = '';
      refs.proofInput.value = '';
      for (const chk of CHECKBOX_KEYS) {
        refs.chkInputs[chk.key].checked = false;
      }
      updateValidationAndPreview();
      showToast(getCopy(currentLang).resetToast);
      refs.repoInput.focus();
    },
  });

  const previewCode = el('code');
  const previewPre = el('pre', { className: 'ov-preview-pre' }, previewCode);

  const previewSection = el(
    'section',
    { className: 'ov-preview', 'aria-label': 'Markdown preview' },
    el('div', { className: 'ov-preview-head' }, previewTitle),
    previewPre
  );

  const form = el(
    'form',
    {
      className: 'ov-form',
      novalidate: true,
      onSubmit: (e) => {
        e.preventDefault();
        markAllTouched();
        const cur = validateDraft(draft, currentLang);
        updateValidationAndPreview();
        if (!cur.valid) {
          showToast(getCopy(currentLang).missingToast(cur.items.length));
          if (cur.items[0]) focusFieldById(cur.items[0].targetId);
        }
      },
    },
    metaSection,
    checklistSection,
    validationBox,
    truncNotice
  );

  const secondaryGroup = el('div', { className: 'ov-toolbar-group' }, resetBtn, copyBtn);
  const ctaSlot = el('div', { className: 'ov-submit-actions' }, secondaryGroup);
  const footer = el(
    'footer',
    { className: 'ov-footer' },
    blockedHint,
    ctaSlot
  );

  const body = el('div', { className: 'ov-drawer-body' }, intro, form, previewSection);

  dialogEl = el(
    'section',
    {
      id: 'submit-modal',
      className: 'ov-drawer ov-drawer--submit',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'ov-submit-title',
      tabindex: '-1',
    },
    header,
    body,
    footer
  );

  refs = {
    title: titleEl,
    subtitle: subtitleEl,
    closeBtn,
    intro,
    fieldsLegend,
    repoLabelText,
    repoInput,
    repoHint: repoField.hint,
    repoErr: repoField.err,
    nameLabelText,
    nameInput,
    nameHint: nameField.hint,
    nameErr: nameField.err,
    tierLabelText,
    tierPlaceholderOpt,
    tierL1Opt,
    tierL2Opt,
    tierInput,
    tierErr: tierField.err,
    domainLabelText,
    domainPlaceholderOpt,
    domainOpts,
    domainInput,
    domainErr: domainField.err,
    locLabelText,
    locInput,
    locHint: locField.hint,
    locErr: locField.err,
    entryLabelText,
    entryInput,
    entryHint: entryField.hint,
    entryErr: entryField.err,
    proofLabelText,
    proofInput,
    proofHint: proofField.hint,
    proofErr: proofField.err,
    checklistLegend,
    chkInputs,
    chkTexts,
    checksErr,
    validationBox,
    truncNotice,
    blockedHint,
    previewSection,
    previewTitle,
    previewCode,
    copyBtn,
    resetBtn,
    ctaSlot,
    ctaNode: null,
    currentMarkdown: '',
  };

  applyLocaleText();
  updateValidationAndPreview();

  clearNode(layerEl);
  layerEl.appendChild(backdropEl);
  layerEl.appendChild(dialogEl);
}

function openDialog(lang) {
  currentLang = lang === 'en' ? 'en' : 'zh';
  buildDialog();
  layerEl.hidden = false;
  isOpen = true;
  if (unbindTrap) {
    unbindTrap();
    unbindTrap = null;
  }
  unbindTrap = bindFocusTrap(dialogEl, () => closeOverlay());
  // Focus close button so keyboard navigation lands inside dialog cleanly
  // without triggering mobile virtual keyboard unexpectedly.
  if (refs && refs.closeBtn && typeof refs.closeBtn.focus === 'function') {
    try {
      refs.closeBtn.focus({ preventScroll: true });
    } catch {
      refs.closeBtn.focus();
    }
  }
}

function closeDialog() {
  if (unbindTrap) {
    unbindTrap();
    unbindTrap = null;
  }
  if (layerEl) {
    layerEl.hidden = true;
    clearNode(layerEl);
  }
  dialogEl = null;
  backdropEl = null;
  refs = null;
  isOpen = false;
}

export function mountSubmitModal(overlayRootEl) {
  if (!overlayRootEl) return null;
  const existing = overlayRootEl.querySelector(':scope > [data-ov="submit-drawer"]');
  if (existing) {
    layerEl = existing;
  } else {
    layerEl = el('div', {
      className: 'ov-layer',
      'data-ov': 'submit-drawer',
      hidden: true,
    });
    overlayRootEl.appendChild(layerEl);
  }
  return layerEl;
}

export function syncSubmitModal(state) {
  if (!layerEl || !state) return;
  const shouldOpen = state.activeOverlay === 'submit-drawer';
  const nextLang = state.lang === 'en' ? 'en' : 'zh';

  if (!shouldOpen) {
    currentLang = nextLang;
    if (isOpen) {
      closeDialog();
    } else if (!layerEl.hidden) {
      layerEl.hidden = true;
    }
    return;
  }

  if (!isOpen || !dialogEl) {
    openDialog(nextLang);
    return;
  }

  // Update copy in-place when language changes so user draft & focus stay intact
  if (nextLang !== currentLang) {
    currentLang = nextLang;
    applyLocaleText();
    updateValidationAndPreview();
  }
}
