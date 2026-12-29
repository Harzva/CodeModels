/* CodeModels — Inclusion Firewall & Anti-Confusion Boundary View (#view-firewall)
 * Exports: mountFirewall(containerEl), updateFirewall(state)
 * Pure DOM creation (zero innerHTML) · Neutral Codex tones + Amber warning badges
 */

import { getState, openOverlay, navigateView } from '../core/state.js';
import { clearNode, el } from '../core/dom.js';
import { t } from '../data/i18n.js';
import { getDisqualified } from '../data/models.js';

const FALLBACK_I18N = Object.freeze({
  zh: {
    firewall_title: '核验红线与排除边界防火墙',
    firewall_lead: 'CodeModels 严格区分「运行期零权重纯代码模型」与「本地量化推理 / 神经网络策略」。以下 10 类项目不予收录。',
    firewall_excluded_badge: '不予收录',
    firewall_included_badge: '收录标准',
    firewall_fallback_reason: '0 云端 API 账单不等于 0 神经网络推理：运行期仍需加载数 GB 黑盒权重并执行十亿级浮点矩阵乘。',
    firewall_unavailable: '未能加载排除边界数据，请检查 ./data/disqualified.json。',
    firewall_dist_aria: 'CodeModels 与 Ollama / GGUF 架构对比',
    firewall_pure_title: 'CodeModels（编译期 AI · 运行期纯代码）',
    firewall_excl_title: 'Ollama / GGUF / Local LLM（本地运行神经网络权重）',
    firewall_matrix_aria: '目录外 10 类排除边界矩阵',
    firewall_matrix_count: '项排除边界',
    firewall_cta_submit: '+ 提交符合红线的纯代码模型',
    firewall_cta_plaza: '← 返回模型广场',
  },
  en: {
    firewall_title: 'Verification Redlines & Exclusion Firewall',
    firewall_lead: 'CodeModels strictly separates zero-weight pure-code models from local quantized serving and neural policies. The 10 categories below are excluded.',
    firewall_excluded_badge: 'Excluded',
    firewall_included_badge: 'Included',
    firewall_fallback_reason: '$0 cloud API bill != 0 neural weights. Local serving still loads GBs of opaque weights and executes billions of matrix ops per query.',
    firewall_unavailable: 'Could not load exclusion boundary data. Check ./data/disqualified.json.',
    firewall_dist_aria: 'Architecture comparison: CodeModels vs Ollama / GGUF',
    firewall_pure_title: 'CodeModels (Compile-Time AI · Runtime Pure Code)',
    firewall_excl_title: 'Ollama / GGUF / Local LLM (Local Neural Weights)',
    firewall_matrix_aria: '10 excluded category boundary matrix',
    firewall_matrix_count: 'excluded categories',
    firewall_cta_submit: '+ Submit a Pure-Code Model',
    firewall_cta_plaza: '← Back to Model Plaza',
  },
});

const DISTINCTION_ROWS = Object.freeze([
  {
    keyZh: '运行期权重',
    keyEn: 'Runtime Weights',
    pureZh: '0 B — 无 .gguf / .pt / .npz 权重文件',
    pureEn: '0 B — no .gguf / .pt / .npz weight blobs',
    exclZh: '数 GB 量化浮点权重（.gguf / .safetensors / .bin）',
    exclEn: 'GBs of quantized weights (.gguf / .safetensors / .bin)',
  },
  {
    keyZh: '单次计算',
    keyEn: 'Compute / Call',
    pureZh: '显式控制流、闭式公式或浅层可审规则树',
    pureEn: 'Explicit control flow, closed-form math, or shallow rule trees',
    exclZh: '十亿级浮点矩阵乘（Transformer / MLP 前向推理）',
    exclEn: 'Billions of floating-point matmuls (neural forward pass)',
  },
  {
    keyZh: 'Token 与网络',
    keyEn: 'Tokens / Network',
    pureZh: '0 Tokens · 编译后完全断网离线执行',
    pureEn: '0 Tokens · fully air-gapped offline execution',
    exclZh: '$0 云端 API 账单 ≠ 0 神经网络推理算力',
    exclEn: '$0 cloud API bill ≠ 0 neural compute',
  },
  {
    keyZh: '可审计性',
    keyEn: 'Auditability',
    pureZh: '人类逐行可读、AST 断网校验、确定性复现',
    pureEn: 'Human line-by-line review, AST verified, deterministic',
    exclZh: '黑盒参数矩阵，无法逐行解释或静态证明',
    exclEn: 'Opaque parameter matrices; not line-by-line auditable',
  },
  {
    keyZh: '冷启动 / RSS',
    keyEn: 'Cold Start / RSS',
    pureZh: '~41–48 ms · ~9.9–10.0 MB（M1 Max 实测）',
    pureEn: '~41–48 ms · ~9.9–10.0 MB (M1 Max measured)',
    exclZh: '数秒冷启动 · 数百 MB 至数 GB 内存/显存占用',
    exclEn: 'Multi-second startup · hundreds of MBs to GBs of RAM/VRAM',
  },
]);

function tr(key, lang) {
  const safeLang = lang === 'en' ? 'en' : 'zh';
  const resolved = t(key, safeLang);
  if (typeof resolved === 'string' && resolved !== key) {
    return resolved;
  }
  const dict = FALLBACK_I18N[safeLang];
  return Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : (FALLBACK_I18N.zh[key] || key);
}

let refs = null;

function buildDistinctionCard(isPure, lang) {
  const badgeClass = isPure ? 'sec-badge sec-badge-ink' : 'sec-badge sec-badge-amber';
  const badgeText = tr(isPure ? 'firewall_included_badge' : 'firewall_excluded_badge', lang);
  const titleText = tr(isPure ? 'firewall_pure_title' : 'firewall_excl_title', lang);

  const listEl = el('dl', { className: 'sec-dist-list' });
  for (const row of DISTINCTION_ROWS) {
    listEl.appendChild(el('div', { className: 'sec-dist-row' },
      el('dt', { text: lang === 'en' ? row.keyEn : row.keyZh }),
      el('dd', { className: 'tabular-nums', text: lang === 'en' ? (isPure ? row.pureEn : row.exclEn) : (isPure ? row.pureZh : row.exclZh) })
    ));
  }

  return el('article', { className: `sec-dist-card ${isPure ? 'is-pure' : 'is-excluded'}` },
    el('div', { className: 'sec-firewall-meta' },
      el('span', { className: badgeClass, text: badgeText })
    ),
    el('h2', { className: 'sec-dist-title', text: titleText }),
    listEl
  );
}

function buildFirewallItem(item, isFeatured, lang) {
  const reason = lang === 'en'
    ? (item.reason_en || item.reason_zh || tr('firewall_fallback_reason', lang))
    : (item.reason_zh || item.reason_en || tr('firewall_fallback_reason', lang));

  return el('article', { className: `sec-firewall-item${isFeatured ? ' is-featured' : ''}` },
    el('div', { className: 'sec-firewall-meta' },
      el('span', { className: 'sec-badge sec-badge-amber', text: tr('firewall_excluded_badge', lang) }),
      item.category ? el('span', { className: 'sec-firewall-category', text: item.category }) : null
    ),
    el('h3', { className: 'sec-firewall-examples', text: item.examples || item.id || '' }),
    el('p', { className: 'sec-firewall-reason', text: reason })
  );
}

export function mountFirewall(containerEl) {
  if (!containerEl) return;
  clearNode(containerEl);

  refs = {
    container: containerEl,
    heading: el('h1', { id: 'firewall-heading', className: 'sec-title' }),
    subtitle: el('p', { className: 'sec-subtitle' }),
    metaRow: el('div', { className: 'sec-meta-row' }),
    distinction: el('section', { className: 'sec-distinction' }),
    grid: el('div', { id: 'firewall-list', className: 'sec-firewall-grid' }),
    submitBtn: null,
    plazaBtn: null,
  };

  refs.submitBtn = el('button', {
    className: 'sec-btn-primary',
    type: 'button',
    onClick: () => openOverlay('submit-drawer', refs.submitBtn),
  });
  refs.plazaBtn = el('button', {
    className: 'sec-btn-ghost',
    type: 'button',
    onClick: () => navigateView('plaza'),
  });

  const head = el('header', { className: 'sec-head' }, refs.heading, refs.subtitle, refs.metaRow);

  const ctaBar = el('div', { className: 'sec-cta-bar' }, refs.submitBtn, refs.plazaBtn);

  const section = el('section', { className: 'sec-view sec-firewall', 'aria-labelledby': 'firewall-heading' },
    head,
    refs.distinction,
    refs.grid,
    ctaBar
  );

  containerEl.appendChild(section);
  updateFirewall(getState());
}

export function updateFirewall(state) {
  if (!refs || !refs.container) return;
  const st = state || getState();
  const lang = st.lang === 'en' ? 'en' : 'zh';

  refs.heading.textContent = tr('firewall_title', lang);
  refs.subtitle.textContent = tr('firewall_lead', lang);
  refs.distinction.setAttribute('aria-label', tr('firewall_dist_aria', lang));
  refs.grid.setAttribute('aria-label', tr('firewall_matrix_aria', lang));
  refs.submitBtn.textContent = tr('firewall_cta_submit', lang);
  refs.plazaBtn.textContent = tr('firewall_cta_plaza', lang);

  // Anti-confusion panel: CodeModels vs Ollama / GGUF
  clearNode(refs.distinction);
  refs.distinction.appendChild(buildDistinctionCard(true, lang));
  refs.distinction.appendChild(buildDistinctionCard(false, lang));

  // Disqualified category matrix
  clearNode(refs.metaRow);
  clearNode(refs.grid);

  const data = getDisqualified();
  const items = data && Array.isArray(data.items) ? data.items : null;

  if (!items || items.length === 0) {
    refs.grid.appendChild(el('p', { className: 'sec-fallback', text: tr('firewall_unavailable', lang) }));
    return;
  }

  refs.metaRow.appendChild(el('span', {
    className: 'sec-meta-chip tabular-nums',
    text: `${items.length} ${tr('firewall_matrix_count', lang)}`,
  }));
  if (data.schema) {
    refs.metaRow.appendChild(el('span', {
      className: 'sec-meta-chip',
      text: data.schema,
    }));
  }

  const isOdd = items.length % 2 === 1;
  items.forEach((item, idx) => {
    refs.grid.appendChild(buildFirewallItem(item, isOdd && idx === 0, lang));
  });
}
