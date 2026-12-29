/* CodeModels — Phase 0 Frozen Core DOM & Safe Utilities
 * Zero raw innerHTML on untrusted strings · Explicit escaping · Accessible focus & clipboard helpers
 */

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function clamp(num, min, max) {
  const n = Number(num);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export function isFiniteNum(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

export function safeUrl(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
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

export function clearNode(node) {
  if (!node) return;
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

export function el(tag, attrs, ...children) {
  const node = document.createElement(tag);
  if (attrs && typeof attrs === 'object') {
    for (const [k, val] of Object.entries(attrs)) {
      if (val === undefined || val === null || val === false) continue;
      if (k === 'className') {
        node.className = String(val);
      } else if (k === 'text') {
        node.textContent = String(val);
      } else if (k === 'hidden') {
        node.hidden = Boolean(val);
      } else if (k === 'disabled') {
        node.disabled = Boolean(val);
      } else if (k === 'checked') {
        node.checked = Boolean(val);
      } else if (k === 'open') {
        node.open = Boolean(val);
      } else if (k === 'value') {
        node.value = String(val);
      } else if (k.startsWith('on') && typeof val === 'function') {
        node.addEventListener(k.slice(2).toLowerCase(), val);
      } else {
        node.setAttribute(k, val === true ? '' : String(val));
      }
    }
  }
  const appendChildItem = (item) => {
    if (item === undefined || item === null || item === false) return;
    if (Array.isArray(item)) {
      item.forEach(appendChildItem);
    } else if (item instanceof Node) {
      node.appendChild(item);
    } else {
      node.appendChild(document.createTextNode(String(item)));
    }
  };
  children.forEach(appendChildItem);
  return node;
}

export function svgEl(tag, attrs, ...children) {
  const NS = 'http://www.w3.org/2000/svg';
  const node = document.createElementNS(NS, tag);
  if (attrs && typeof attrs === 'object') {
    for (const [k, val] of Object.entries(attrs)) {
      if (val === undefined || val === null || val === false) continue;
      node.setAttribute(k, String(val));
    }
  }
  for (const child of children) {
    if (child instanceof Node) node.appendChild(child);
  }
  return node;
}

export function prefersReducedMotion() {
  return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

let toastTimer = null;
export function showToast(msg) {
  const toastEl = document.getElementById('toast');
  if (!toastEl || !msg) return;
  if (toastTimer) {
    window.clearTimeout(toastTimer);
  }
  toastEl.textContent = String(msg);
  toastEl.hidden = false;
  toastTimer = window.setTimeout(() => {
    toastEl.hidden = true;
    toastTimer = null;
  }, 2200);
}

function fallbackCopy(text) {
  const prevFocus = document.activeElement;
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.top = '-9999px';
  ta.style.left = '-9999px';
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(ta);
  if (prevFocus && typeof prevFocus.focus === 'function') {
    try {
      prevFocus.focus({ preventScroll: true });
    } catch {
      prevFocus.focus();
    }
  }
  return ok;
}

export function copyText(text, btn, toastMsg = '已复制', copiedLabel = '✓ 已复制') {
  if (!text) return Promise.resolve(false);
  const finish = (ok) => {
    if (btn) {
      const orig = btn.dataset.origCopyLabel || btn.textContent;
      if (!btn.dataset.origCopyLabel) btn.dataset.origCopyLabel = orig;
      if (btn._copyTimer) window.clearTimeout(btn._copyTimer);
      btn.textContent = ok ? copiedLabel : '复制失败';
      btn._copyTimer = window.setTimeout(() => {
        btn.textContent = btn.dataset.origCopyLabel || orig;
        delete btn.dataset.origCopyLabel;
        btn._copyTimer = null;
      }, 1700);
    }
    showToast(ok ? toastMsg : '复制失败');
    return ok;
  };
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    return navigator.clipboard.writeText(String(text)).then(
      () => finish(true),
      () => finish(fallbackCopy(String(text)))
    );
  }
  return Promise.resolve(finish(fallbackCopy(String(text))));
}

export function getFocusableElements(container) {
  if (!container) return [];
  const sel = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
  return [...container.querySelectorAll(sel)].filter((node) => {
    if (node.hidden) return false;
    const style = window.getComputedStyle(node);
    return style.display !== 'none' && style.visibility !== 'hidden';
  });
}

export function bindFocusTrap(container, onEscape) {
  if (!container) return () => {};
  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (typeof onEscape === 'function') onEscape();
      return;
    }
    if (e.key !== 'Tab') return;
    const focusables = getFocusableElements(container);
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };
  container.addEventListener('keydown', onKeyDown);
  return () => container.removeEventListener('keydown', onKeyDown);
}

/* Numeric & telemetry formatters */
export function formatInt(n) {
  if (!isFiniteNum(n)) return '—';
  return Math.round(n).toLocaleString('en-US');
}

export function formatCompactTokens(n) {
  if (!isFiniteNum(n)) return '—';
  const abs = Math.abs(n);
  if (abs >= 1e12) return (n / 1e12).toFixed(2) + 'T';
  if (abs >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (abs >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (abs >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return Math.round(n).toLocaleString('en-US');
}

export function formatUsd(n) {
  if (!isFiniteNum(n)) return '—';
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  const decimals = abs >= 10000 ? 0 : (abs >= 100 ? 2 : (abs >= 0.01 || abs === 0 ? 2 : 4));
  return sign + '$' + abs.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatUnitCostUsd(n) {
  if (!isFiniteNum(n)) return '—';
  const abs = Math.abs(n);
  if (abs === 0 || abs >= 0.01) return formatUsd(n);
  const sign = n < 0 ? '-' : '';
  const formatted = abs.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
  if (!/[1-9]/.test(formatted)) return sign + '<$0.000001';
  return sign + '$' + formatted;
}

export function formatLatencyUs(us) {
  if (!isFiniteNum(us)) return '—';
  if (us < 1000) return (us < 10 ? us.toFixed(2).replace(/0$/, '') : Math.round(us).toString()) + ' µs';
  if (us < 1000000) {
    const ms = us / 1000;
    return (ms < 10 ? ms.toFixed(2) : ms.toFixed(1)) + ' ms';
  }
  return (us / 1000000).toFixed(2) + ' s';
}

export function formatMs(ms) {
  if (!isFiniteNum(ms)) return '—';
  return (ms < 100 ? ms.toFixed(1) : Math.round(ms).toLocaleString('en-US')) + ' ms';
}

export function formatMb(mb) {
  if (!isFiniteNum(mb)) return '—';
  return mb.toFixed(1) + ' MB';
}
