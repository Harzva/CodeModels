import {
  PILLAR_DEFS,
  PURITY_DEFS,
  DOMAIN_DEFS,
  BENCHMARK_DEFS,
  ERA_DEFS,
} from './models.js';

const DEFAULT_PILLAR_KEYS = Object.freeze([
  'code-model',
  'code-asset',
  'memory-code',
  'code-factory',
]);
const DEFAULT_PURITY_KEYS = Object.freeze([
  'tier-a-symbolic',
  'tier-b-measured-prior',
  'factory-offline',
]);
const DEFAULT_TIER_KEYS = Object.freeze(['L1_artifact', 'L2_factory']);
const DEFAULT_DOMAIN_KEYS = Object.freeze([
  'face_visual',
  'chat_rules',
  'control_games',
  'math_algo',
  'evo_factory',
  'symbolic_eq',
  'world_trace',
]);
const DEFAULT_ERA_KEYS = Object.freeze(['gen3_2026', 'gen2_llm', 'gen1_classic']);
const DEFAULT_BENCH_KEYS = Object.freeze([
  'imagenet_cifar',
  'face_svg',
  'smoltalk',
  'atari_go',
  'mujoco_gym',
  'binpack_or',
  'srbench_feynman',
  'math_bounds',
  'llvm_bbob',
  'tabular_uci',
  'world_minigrid',
]);
const DEFAULT_VERIFY_KEYS = Object.freeze([
  'benchmarked_m1max',
  'smoke_reproduced',
  'code_audited',
]);
const DEFAULT_FORMAT_KEYS = Object.freeze([
  'python',
  'c_cpp',
  'assembly',
  'webgpu_ts',
  'webgl_ts',
  'symbolic_formula',
  'rule_tree',
  'asp_logic',
  'multi_lang',
]);

const ERA_RANK = Object.freeze({
  gen3_2026: 3,
  gen2_llm: 2,
  gen1_classic: 1,
});

const VERIFY_RANK = Object.freeze({
  benchmarked_m1max: 3,
  smoke_reproduced: 2,
  code_audited: 1,
});

const PRIVATE_PATH_PATTERN =
  '(^|[\\s\'":=,(])(?:[A-Za-z]:)?(?:\\\\\\\\|\\\\/|[/\\\\])(?:Users|Volumes)(?:\\\\\\\\|\\\\/|[/\\\\])[^\\s\'"`)]+';
const PRIVATE_PATH_RE = new RegExp(PRIVATE_PATH_PATTERN, 'g');
const PRIVATE_PATH_TEST_RE = new RegExp(PRIVATE_PATH_PATTERN);
const UNSAFE_CMD_RE = /[\r\n\0`]|\$\(|\$\{|\$(?:[A-Za-z_][A-Za-z0-9_]*|[0-9?*@#!-])/;
const CONTROL_CHARS_RE = /[\x00-\x1F\x7F]+/g;

function extractDefIds(defs, fallbackKeys) {
  const seen = new Set();
  const ordered = [];
  const add = (raw) => {
    const id = typeof raw === 'string' ? raw.trim() : (raw && typeof raw.id === 'string' ? raw.id.trim() : '');
    if (id && id !== 'all' && !seen.has(id)) {
      seen.add(id);
      ordered.push(id);
    }
  };
  if (Array.isArray(defs)) {
    for (const item of defs) add(item);
  }
  for (const key of fallbackKeys) add(key);
  return ordered;
}

function createFacetBucket(knownKeys, models, getValues) {
  const bucket = { all: 0 };
  for (const key of knownKeys) {
    bucket[key] = 0;
  }
  for (const model of models) {
    if (!model) continue;
    const vals = getValues(model);
    for (const v of vals) {
      if (v && !Object.prototype.hasOwnProperty.call(bucket, v)) {
        bucket[v] = 0;
      }
    }
  }
  return bucket;
}

function normalizeSavedSet(savedIds) {
  const set = new Set();
  if (!savedIds) return set;
  if (savedIds instanceof Set) {
    for (const id of savedIds) {
      if (typeof id === 'string' && id.trim()) set.add(id.trim());
    }
    return set;
  }
  if (Array.isArray(savedIds)) {
    for (const id of savedIds) {
      if (typeof id === 'string' && id.trim()) set.add(id.trim());
    }
    return set;
  }
  if (typeof savedIds[Symbol.iterator] === 'function') {
    for (const id of savedIds) {
      if (typeof id === 'string' && id.trim()) set.add(id.trim());
    }
  }
  return set;
}

function normalizeFilterValue(val) {
  if (typeof val !== 'string') return 'all';
  const trimmed = val.trim();
  return trimmed ? trimmed : 'all';
}

function normalizeFilters(raw) {
  const f = raw && typeof raw === 'object' ? raw : {};
  const qRaw =
    typeof f.q === 'string' && f.q.length > 0
      ? f.q
      : (typeof f.search === 'string' ? f.search : '');
  const benchRaw =
    f.bench !== undefined && f.bench !== null && f.bench !== '' && f.bench !== 'all'
      ? f.bench
      : (f.benchmark !== undefined && f.benchmark !== null && f.benchmark !== '' ? f.benchmark : 'all');
  const sortRaw = typeof f.sort === 'string' && f.sort.trim() ? f.sort.trim() : 'era_hot';

  return {
    q: qRaw.trim(),
    tokens: qRaw.trim().toLowerCase().split(/\s+/).filter(Boolean),
    pillar: normalizeFilterValue(f.pillar),
    purity: normalizeFilterValue(f.purity),
    tier: normalizeFilterValue(f.tier),
    domain: normalizeFilterValue(f.domain),
    era: normalizeFilterValue(f.era),
    bench: normalizeFilterValue(benchRaw),
    verify: normalizeFilterValue(f.verify),
    format: normalizeFilterValue(f.format),
    runnableOnly: Boolean(f.runnableOnly),
    savedOnly: Boolean(f.savedOnly),
    sort: sortRaw,
  };
}

function getModelBenchmarks(model) {
  if (!model) return [];
  const raw = model.benchmarks;
  if (Array.isArray(raw)) {
    const out = [];
    const seen = new Set();
    for (const item of raw) {
      if (typeof item === 'string') {
        const s = item.trim();
        if (s && !seen.has(s)) {
          seen.add(s);
          out.push(s);
        }
      }
    }
    return out;
  }
  if (typeof raw === 'string' && raw.trim()) {
    return [raw.trim()];
  }
  return [];
}

function buildSearchHaystack(model) {
  const parts = [
    model.name,
    model.id,
    model.repo_full_name,
    model.summary_zh,
    model.summary_en,
    model.highlight_zh,
    model.highlight_en,
    Array.isArray(model.tags) ? model.tags.join(' ') : model.tags,
    Array.isArray(model.benchmarks) ? model.benchmarks.join(' ') : model.benchmarks,
    model.debut,
    model.artifact_format,
    model.language,
    model.domain,
    model.subcategory,
    model.pillar,
    model.purity_tier,
    model.compiled_by,
    model.ledger && model.ledger.compile_origin,
    model.ledger && model.ledger.runtime_label,
    model.ledger && model.ledger.prior_schema,
  ];
  return parts
    .filter((p) => typeof p === 'string' && p.length > 0)
    .join(' ')
    .toLowerCase();
}

function finiteNumberOrNull(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function compareNullableAsc(aVal, bVal) {
  const aNum = finiteNumberOrNull(aVal);
  const bNum = finiteNumberOrNull(bVal);
  if (aNum === null && bNum === null) return 0;
  if (aNum === null) return 1;
  if (bNum === null) return -1;
  return aNum - bNum;
}

function compareStarsDesc(a, b) {
  const aStars = finiteNumberOrNull(a.stars);
  const bStars = finiteNumberOrNull(b.stars);
  if (aStars === null && bStars === null) return 0;
  if (aStars === null) return 1;
  if (bStars === null) return -1;
  return bStars - aStars;
}

function compareRunnableDesc(a, b) {
  return (b.runnable === true ? 1 : 0) - (a.runnable === true ? 1 : 0);
}

function compareNameAsc(a, b) {
  return String(a.name || a.id || '').localeCompare(String(b.name || b.id || ''));
}

function compareDebutDesc(a, b) {
  const aDebut = typeof a.debut === 'string' ? a.debut : '';
  const bDebut = typeof b.debut === 'string' ? b.debut : '';
  return bDebut.localeCompare(aDebut);
}

function comparePushedDesc(a, b) {
  const aPushed = typeof a.pushed_at === 'string' ? a.pushed_at : '';
  const bPushed = typeof b.pushed_at === 'string' ? b.pushed_at : '';
  return bPushed.localeCompare(aPushed);
}

function compareEraHot(a, b) {
  const eraDiff = (ERA_RANK[b.era] || 0) - (ERA_RANK[a.era] || 0);
  if (eraDiff !== 0) return eraDiff;
  const debutDiff = compareDebutDesc(a, b);
  if (debutDiff !== 0) return debutDiff;
  const runDiff = compareRunnableDesc(a, b);
  if (runDiff !== 0) return runDiff;
  const verifyDiff = (VERIFY_RANK[b.verification_tier] || 0) - (VERIFY_RANK[a.verification_tier] || 0);
  if (verifyDiff !== 0) return verifyDiff;
  const starDiff = compareStarsDesc(a, b);
  if (starDiff !== 0) return starDiff;
  return compareNameAsc(a, b);
}

function getComparator(sortKey) {
  switch (sortKey) {
    case 'runnable_first':
      return (a, b) =>
        compareRunnableDesc(a, b) ||
        compareNullableAsc(a.m1max_latency_us, b.m1max_latency_us) ||
        compareStarsDesc(a, b) ||
        compareNameAsc(a, b);
    case 'release_desc':
      return (a, b) => {
        const aKey = (typeof a.debut === 'string' && a.debut) ? a.debut : String(a.pushed_at || '').slice(0, 7);
        const bKey = (typeof b.debut === 'string' && b.debut) ? b.debut : String(b.pushed_at || '').slice(0, 7);
        return bKey.localeCompare(aKey) || comparePushedDesc(a, b) || compareStarsDesc(a, b) || compareNameAsc(a, b);
      };
    case 'loc_asc':
      return (a, b) =>
        compareNullableAsc(a.loc_estimate, b.loc_estimate) ||
        compareStarsDesc(a, b) ||
        compareNameAsc(a, b);
    case 'stars':
      return (a, b) => compareStarsDesc(a, b) || compareNameAsc(a, b);
    case 'latency_asc':
      return (a, b) =>
        compareNullableAsc(a.m1max_latency_us, b.m1max_latency_us) ||
        compareRunnableDesc(a, b) ||
        compareStarsDesc(a, b) ||
        compareNameAsc(a, b);
    case 'name':
      return (a, b) => compareNameAsc(a, b);
    case 'era_hot':
    default:
      return compareEraHot;
  }
}

export function queryModels(models, filters = {}, savedIds = []) {
  const list = Array.isArray(models) ? models.filter((m) => m && typeof m === 'object') : [];
  const f = normalizeFilters(filters);
  const savedSet = normalizeSavedSet(savedIds);

  const pillarKeys = extractDefIds(PILLAR_DEFS, DEFAULT_PILLAR_KEYS);
  const purityKeys = extractDefIds(PURITY_DEFS, DEFAULT_PURITY_KEYS);
  const tierKeys = extractDefIds(null, DEFAULT_TIER_KEYS);
  const domainKeys = extractDefIds(DOMAIN_DEFS, DEFAULT_DOMAIN_KEYS);
  const eraKeys = extractDefIds(ERA_DEFS, DEFAULT_ERA_KEYS);
  const benchKeys = extractDefIds(BENCHMARK_DEFS, DEFAULT_BENCH_KEYS);
  const verifyKeys = extractDefIds(null, DEFAULT_VERIFY_KEYS);
  const formatKeys = extractDefIds(null, DEFAULT_FORMAT_KEYS);

  const facetCounts = {
    pillar: createFacetBucket(pillarKeys, list, (m) => (typeof m.pillar === 'string' ? [m.pillar] : [])),
    purity: createFacetBucket(purityKeys, list, (m) => (typeof m.purity_tier === 'string' ? [m.purity_tier] : [])),
    tier: createFacetBucket(tierKeys, list, (m) => (typeof m.tier === 'string' ? [m.tier] : [])),
    domain: createFacetBucket(domainKeys, list, (m) => (typeof m.domain === 'string' ? [m.domain] : [])),
    era: createFacetBucket(eraKeys, list, (m) => (typeof m.era === 'string' ? [m.era] : [])),
    bench: createFacetBucket(benchKeys, list, (m) => getModelBenchmarks(m)),
    verify: createFacetBucket(verifyKeys, list, (m) => (typeof m.verification_tier === 'string' ? [m.verification_tier] : [])),
    format: createFacetBucket(formatKeys, list, (m) => (typeof m.artifact_format === 'string' ? [m.artifact_format] : [])),
    runnable: 0,
    saved: 0,
  };

  const items = [];
  const seenSaved = new Set();

  for (const model of list) {
    if (typeof model.id === 'string' && savedSet.has(model.id) && !seenSaved.has(model.id)) {
      seenSaved.add(model.id);
    }

    const benches = getModelBenchmarks(model);

    let passSearch = true;
    if (f.tokens.length > 0) {
      const haystack = buildSearchHaystack(model);
      for (const token of f.tokens) {
        if (!haystack.includes(token)) {
          passSearch = false;
          break;
        }
      }
    }

    const passSaved = !f.savedOnly || savedSet.has(model.id);
    if (!passSearch || !passSaved) continue;

    const passPillar = f.pillar === 'all' || model.pillar === f.pillar;
    const passPurity = f.purity === 'all' || model.purity_tier === f.purity;
    const passTier = f.tier === 'all' || model.tier === f.tier;
    const passDomain = f.domain === 'all' || model.domain === f.domain;
    const passEra = f.era === 'all' || model.era === f.era;
    const passBench = f.bench === 'all' || benches.includes(f.bench);
    const passVerify = f.verify === 'all' || model.verification_tier === f.verify;
    const passFormat = f.format === 'all' || model.artifact_format === f.format;
    const passRunnable = !f.runnableOnly || model.runnable === true;

    const failedCount =
      (passPillar ? 0 : 1) +
      (passPurity ? 0 : 1) +
      (passTier ? 0 : 1) +
      (passDomain ? 0 : 1) +
      (passEra ? 0 : 1) +
      (passBench ? 0 : 1) +
      (passVerify ? 0 : 1) +
      (passFormat ? 0 : 1) +
      (passRunnable ? 0 : 1);

    if (failedCount > 1) continue;

    if (failedCount === 0) {
      items.push(model);
    }

    if (failedCount === 0 || !passPillar) {
      facetCounts.pillar.all += 1;
      if (typeof model.pillar === 'string' && model.pillar) {
        facetCounts.pillar[model.pillar] = (facetCounts.pillar[model.pillar] || 0) + 1;
      }
    }

    if (failedCount === 0 || !passPurity) {
      facetCounts.purity.all += 1;
      if (typeof model.purity_tier === 'string' && model.purity_tier) {
        facetCounts.purity[model.purity_tier] = (facetCounts.purity[model.purity_tier] || 0) + 1;
      }
    }

    if (failedCount === 0 || !passTier) {
      facetCounts.tier.all += 1;
      if (typeof model.tier === 'string' && model.tier) {
        facetCounts.tier[model.tier] = (facetCounts.tier[model.tier] || 0) + 1;
      }
    }

    if (failedCount === 0 || !passDomain) {
      facetCounts.domain.all += 1;
      if (typeof model.domain === 'string' && model.domain) {
        facetCounts.domain[model.domain] = (facetCounts.domain[model.domain] || 0) + 1;
      }
    }

    if (failedCount === 0 || !passEra) {
      facetCounts.era.all += 1;
      if (typeof model.era === 'string' && model.era) {
        facetCounts.era[model.era] = (facetCounts.era[model.era] || 0) + 1;
      }
    }

    if (failedCount === 0 || !passBench) {
      facetCounts.bench.all += 1;
      for (const b of benches) {
        facetCounts.bench[b] = (facetCounts.bench[b] || 0) + 1;
      }
    }

    if (failedCount === 0 || !passVerify) {
      facetCounts.verify.all += 1;
      if (typeof model.verification_tier === 'string' && model.verification_tier) {
        facetCounts.verify[model.verification_tier] = (facetCounts.verify[model.verification_tier] || 0) + 1;
      }
    }

    if (failedCount === 0 || !passFormat) {
      facetCounts.format.all += 1;
      if (typeof model.artifact_format === 'string' && model.artifact_format) {
        facetCounts.format[model.artifact_format] = (facetCounts.format[model.artifact_format] || 0) + 1;
      }
    }

    if ((failedCount === 0 || !passRunnable) && model.runnable === true) {
      facetCounts.runnable += 1;
    }
  }

  facetCounts.saved = seenSaved.size;
  items.sort(getComparator(f.sort));

  return {
    items,
    total: list.length,
    facetCounts,
  };
}

function stripPrivatePaths(value) {
  if (typeof value !== 'string') return '';
  return value.replace(PRIVATE_PATH_RE, '$1[redacted-path]');
}

function sanitizeComment(value) {
  if (value === null || value === undefined) return '';
  return stripPrivatePaths(String(value)).replace(CONTROL_CHARS_RE, ' ').trim();
}

function shellQuote(value) {
  return "'" + stripPrivatePaths(String(value ?? '')).replace(/'/g, "'\"'\"'") + "'";
}

function isSafeDeployCmd(rawDeploy) {
  if (!rawDeploy || typeof rawDeploy !== 'string') return false;
  if (UNSAFE_CMD_RE.test(rawDeploy) || PRIVATE_PATH_TEST_RE.test(rawDeploy)) {
    return false;
  }

  let quote = null;
  let escaped = false;
  for (let i = 0; i < rawDeploy.length; i += 1) {
    const ch = rawDeploy[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (quote === "'") {
      if (ch === "'") quote = null;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (quote === '"') {
      if (ch === '"') quote = null;
      else if (ch === '$') return false;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (ch === ';' || ch === '(' || ch === ')' || ch === '<' || ch === '>' || ch === '$') {
      return false;
    }
    if (ch === '&') {
      if (rawDeploy[i + 1] === '&') {
        i += 1;
        continue;
      }
      return false;
    }
  }
  return quote === null && !escaped;
}

function sanitizeHttpUrl(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || PRIVATE_PATH_TEST_RE.test(trimmed)) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeRepoDirName(model, idx) {
  const raw = String(model.id || model.name || `model-${idx + 1}`);
  const clean = raw.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return clean || `model-${idx + 1}`;
}

function summarizeModels(models) {
  let l1Count = 0;
  let l2Count = 0;
  let runnableCount = 0;
  for (const m of models) {
    if (m.tier === 'L1_artifact') l1Count += 1;
    else if (m.tier === 'L2_factory') l2Count += 1;
    if (m.runnable === true) runnableCount += 1;
  }
  return { l1Count, l2Count, runnableCount };
}

export function buildCollectionBashScript(models) {
  const list = Array.isArray(models) ? models.filter((m) => m && typeof m === 'object') : [];
  const { l1Count, l2Count, runnableCount } = summarizeModels(list);
  const lines = [
    '#!/usr/bin/env bash',
    `# CodeModels Saved Collection (${list.length} zero-token code models)`,
    `# Summary: L1 Pure Code = ${l1Count}, L2 Offline Factory = ${l2Count}, Browser-Runnable = ${runnableCount}`,
    '# Runtime contract: 0 neural weights, 0 API tokens at inference time.',
    'set -euo pipefail',
    '',
  ];

  if (list.length === 0) {
    lines.push("printf '%s\\n' 'No models selected for export.'");
    lines.push('exit 0');
    return lines.join('\n') + '\n';
  }

  lines.push('TARGET_DIR=${1:-"./codemodels-collection"}');
  lines.push('mkdir -p "$TARGET_DIR"');
  lines.push('cd "$TARGET_DIR"');
  lines.push('');

  list.forEach((model, idx) => {
    const label = sanitizeComment(model.name || model.id || `model-${idx + 1}`);
    const repoFull = sanitizeComment(model.repo_full_name || '');
    const commit = sanitizeComment(model.verified_commit || '').slice(0, 12);
    const tierNote =
      model.tier === 'L1_artifact'
        ? 'L1 Pure-Code Artifact (direct standalone code execution)'
        : model.tier === 'L2_factory'
          ? 'L2 Offline Factory (requires compile-time search/evolution to export L1 code)'
          : `Tier: ${sanitizeComment(model.tier || 'unspecified')}`;
    const formatNote = sanitizeComment(model.artifact_format || 'unknown');
    const domainNote = sanitizeComment(model.domain || 'general');
    const pillarNote = sanitizeComment(model.pillar || '');
    const purityNote = sanitizeComment(model.purity_tier || '');
    const runnableNote = model.runnable === true ? ' | Browser 0-Token Playground available' : '';
    const metaParts = [
      pillarNote ? `Pillar: ${pillarNote}` : '',
      purityNote ? `Purity: ${purityNote}` : '',
      `Domain: ${domainNote}`,
      `Format: ${formatNote}`,
    ].filter(Boolean);

    lines.push(`# [${idx + 1}/${list.length}] ${label}${repoFull ? ` (${repoFull}` : ''}${commit ? ` @ ${commit}` : ''}${repoFull ? ')' : ''}`);
    lines.push(`#   ${tierNote}`);
    lines.push(`#   ${metaParts.join(' | ')}${runnableNote}`);

    const banner = `[${idx + 1}/${list.length}] ${label}`;
    lines.push(`printf '%s\\n' ${shellQuote(banner)}`);

    const rawDeploy = typeof model.deploy_cmd === 'string' ? model.deploy_cmd.trim() : '';
    const repoUrl = sanitizeHttpUrl(model.repo_url);
    const dirName = sanitizeRepoDirName(model, idx);

    if (isSafeDeployCmd(rawDeploy)) {
      lines.push(`( ${rawDeploy} )`);
    } else {
      if (rawDeploy) {
        lines.push('#   Skipped deploy_cmd containing unsafe shell expansion or private path.');
      }
      if (repoUrl) {
        lines.push(`git clone --depth 1 ${shellQuote(repoUrl)} ${shellQuote(dirName)}`);
      } else {
        lines.push(`#   No valid http(s) repo_url provided for ${shellQuote(model.id || dirName)}`);
      }
    }
    lines.push('');
  });

  return lines.join('\n');
}

function sanitizeStringOrNull(value) {
  if (typeof value !== 'string') return null;
  const cleaned = stripPrivatePaths(value);
  return cleaned;
}

function sanitizeStringArray(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((item) => typeof item === 'string' && item.trim().length > 0)
    .map((item) => stripPrivatePaths(item.trim()));
}

function sanitizeModelRecord(model) {
  return {
    id: sanitizeStringOrNull(model.id),
    name: sanitizeStringOrNull(model.name),
    repo_full_name: sanitizeStringOrNull(model.repo_full_name),
    repo_url: sanitizeHttpUrl(model.repo_url),
    pillar: sanitizeStringOrNull(model.pillar),
    purity_tier: sanitizeStringOrNull(model.purity_tier),
    compiled_by: sanitizeStringOrNull(model.compiled_by),
    live_demo_url: sanitizeHttpUrl(model.live_demo_url),
    tier: sanitizeStringOrNull(model.tier),
    subcategory: sanitizeStringOrNull(model.subcategory),
    domain: sanitizeStringOrNull(model.domain),
    era: sanitizeStringOrNull(model.era),
    debut: sanitizeStringOrNull(model.debut),
    verification_tier: sanitizeStringOrNull(model.verification_tier),
    verified_commit: sanitizeStringOrNull(model.verified_commit),
    artifact_entrypoint_url: sanitizeHttpUrl(model.artifact_entrypoint_url),
    artifact_format: sanitizeStringOrNull(model.artifact_format),
    language: sanitizeStringOrNull(model.language),
    license: sanitizeStringOrNull(model.license),
    stars: finiteNumberOrNull(model.stars),
    pushed_at: sanitizeStringOrNull(model.pushed_at),
    runtime_tokens: finiteNumberOrNull(model.runtime_tokens),
    runtime_nn_weights: typeof model.runtime_nn_weights === 'boolean' ? model.runtime_nn_weights : null,
    runtime_network: typeof model.runtime_network === 'boolean' ? model.runtime_network : null,
    exports_standalone_code: typeof model.exports_standalone_code === 'boolean' ? model.exports_standalone_code : null,
    runnable: model.runnable === true,
    runner_id: sanitizeStringOrNull(model.runner_id),
    loc_estimate: finiteNumberOrNull(model.loc_estimate),
    m1max_latency_us: finiteNumberOrNull(model.m1max_latency_us),
    benchmarks: sanitizeStringArray(model.benchmarks),
    tags: sanitizeStringArray(model.tags),
    highlight_zh: sanitizeStringOrNull(model.highlight_zh),
    highlight_en: sanitizeStringOrNull(model.highlight_en),
    summary_zh: sanitizeStringOrNull(model.summary_zh),
    summary_en: sanitizeStringOrNull(model.summary_en),
    runtime_caveat: sanitizeStringOrNull(model.runtime_caveat),
    deploy_cmd: sanitizeStringOrNull(model.deploy_cmd),
  };
}

export function buildCollectionJson(models) {
  const list = Array.isArray(models) ? models.filter((m) => m && typeof m === 'object') : [];
  const summary = summarizeModels(list);
  const payload = {
    schema: 'codemodels.collection.v1',
    exportedAt: new Date().toISOString(),
    count: list.length,
    summary,
    models: list.map(sanitizeModelRecord),
  };
  return JSON.stringify(payload, null, 2);
}
