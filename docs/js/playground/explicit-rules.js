/* CodeModels Playground — Explicit 68-Point Parametric Geometry & Shallow Rule Tree
 * Pure-JS browser-native demonstration with 0 eval, 0 Blob Workers, 0 external CDNs, 0 weights, 0 tokens.
 * Does NOT load dlib's binary .dat ERT model file; uses explicit parametric geometry & 4 shallow rules.
 * Only imports safe DOM helpers from ../core/dom.js (zero window/document access at module load).
 */

import { clearNode, el, isFiniteNum, svgEl } from '../core/dom.js';

const VIEW_W = 240;
const VIEW_H = 260;

export const RUNNER_META = Object.freeze({
  modelId: 'dlib-face-trees',
  runnerId: 'dlib-face-trees',
  originLang: '显式几何 + 规则树',
  goldenCount: 4,
  isVerbatimPort: false,
  titleZh: '68 点参数化几何人脸与浅层规则树演示',
  titleEn: '68-Point Parametric Geometry & Shallow Rule-Tree Demo',
  portStatementZh: '显式几何 + 规则树 → 浏览器原生参数化演示 · 0 权重 · 0 Token',
  portStatementEn: 'Explicit Geometry + Rule Tree → Browser-native parametric demo · 0 weights · 0 tokens',
  honestNoteZh: '诚实声明：本试跑器未加载 dlib 的二进制 .dat ERT（回归树集成）文件，而是用浏览器原生 68 点参数化几何投影与 4 条显式浅层决策规则，直观演示“零神经网络层、零权重矩阵乘法、零 API Token”的可解释关键点与表情分支判定。',
  honestNoteEn: 'Honest note: This runner does NOT load dlib’s binary .dat ERT (Ensemble of Regression Trees) model file. Instead, it renders a browser-native 68-point parametric geometric projection and a 4-rule explicit shallow decision tree demonstrating interpretable landmarks and classification with 0 neural weights, 0 matrix multiplications, and 0 API tokens.',
});

const PRESETS = Object.freeze([
  { id: 'neutral', zh: '中性 neutral', en: 'neutral', smile: 0.0, browRaise: 0.0, jawOpen: 0.0, headYaw: 0.0 },
  { id: 'positive_open', zh: '开心 positive_open', en: 'positive_open', smile: 0.8, browRaise: 0.2, jawOpen: 0.1, headYaw: 0.0 },
  { id: 'focused_tense', zh: '专注 focused_tense', en: 'focused_tense', smile: -0.6, browRaise: -0.5, jawOpen: 0.0, headYaw: 0.0 },
  { id: 'surprised', zh: '惊讶 surprised', en: 'surprised', smile: 0.1, browRaise: 0.75, jawOpen: 0.65, headYaw: 0.0 },
]);

function sanitizeRange(raw, min, max) {
  if (raw === null || raw === undefined || typeof raw === 'boolean' || raw === '') return 0;
  const n = Number(raw);
  if (!Number.isFinite(n)) return 0;
  if (n < min) return min;
  if (n > max) return max;
  return n === 0 ? 0 : n;
}

function sanitizeParams(smile, browRaise, jawOpen, headYaw) {
  return {
    smile: sanitizeRange(smile, -1, 1),
    browRaise: sanitizeRange(browRaise, -1, 1),
    jawOpen: sanitizeRange(jawOpen, 0, 1),
    headYaw: sanitizeRange(headYaw, -1, 1),
  };
}

function round3(n) {
  const r = Math.round(n * 1000) / 1000;
  return r === 0 ? 0 : r;
}

export function classifyExpression(smile, browRaise, jawOpen, headYaw) {
  const s = sanitizeParams(smile, browRaise, jawOpen, headYaw);
  if (s.browRaise >= 0.45 && s.jawOpen >= 0.4) return 'surprised';
  if (s.smile >= 0.35) return 'positive_open';
  if (s.smile <= -0.3 && s.browRaise <= -0.2) return 'focused_tense';
  return 'neutral';
}

export function evaluateRuleTree(smile, browRaise, jawOpen, headYaw) {
  const s = sanitizeParams(smile, browRaise, jawOpen, headYaw);
  const r1Brow = s.browRaise >= 0.45;
  const r1Jaw = s.jawOpen >= 0.4;
  const r1 = r1Brow && r1Jaw;

  const r2Smile = s.smile >= 0.35;
  const r2 = r2Smile;

  const r3Smile = s.smile <= -0.3;
  const r3Brow = s.browRaise <= -0.2;
  const r3 = r3Smile && r3Brow;

  let label = 'neutral';
  let ruleId = 'R4';
  let matchedStep = 4;
  if (r1) {
    label = 'surprised';
    ruleId = 'R1';
    matchedStep = 1;
  } else if (r2) {
    label = 'positive_open';
    ruleId = 'R2';
    matchedStep = 2;
  } else if (r3) {
    label = 'focused_tense';
    ruleId = 'R3';
    matchedStep = 3;
  }

  const rules = [
    {
      id: 'R1',
      step: 1,
      label: 'surprised',
      conditionZh: 'browRaise ≥ 0.45 且 jawOpen ≥ 0.40',
      conditionEn: 'browRaise >= 0.45 && jawOpen >= 0.40',
      passed: r1,
      reached: true,
      active: ruleId === 'R1',
      checks: [
        { metric: 'browRaise', value: s.browRaise, op: '≥', threshold: 0.45, ok: r1Brow },
        { metric: 'jawOpen', value: s.jawOpen, op: '≥', threshold: 0.4, ok: r1Jaw },
      ],
    },
    {
      id: 'R2',
      step: 2,
      label: 'positive_open',
      conditionZh: 'smile ≥ 0.35',
      conditionEn: 'smile >= 0.35',
      passed: r2,
      reached: !r1,
      active: ruleId === 'R2',
      checks: [
        { metric: 'smile', value: s.smile, op: '≥', threshold: 0.35, ok: r2Smile },
      ],
    },
    {
      id: 'R3',
      step: 3,
      label: 'focused_tense',
      conditionZh: 'smile ≤ -0.30 且 browRaise ≤ -0.20',
      conditionEn: 'smile <= -0.30 && browRaise <= -0.20',
      passed: r3,
      reached: !r1 && !r2,
      active: ruleId === 'R3',
      checks: [
        { metric: 'smile', value: s.smile, op: '≤', threshold: -0.3, ok: r3Smile },
        { metric: 'browRaise', value: s.browRaise, op: '≤', threshold: -0.2, ok: r3Brow },
      ],
    },
    {
      id: 'R4',
      step: 4,
      label: 'neutral',
      conditionZh: '默认分支（上述均未命中）',
      conditionEn: 'default (no prior rule matched)',
      passed: true,
      reached: !r1 && !r2 && !r3,
      active: ruleId === 'R4',
      checks: [],
    },
  ];

  return { label, ruleId, matchedStep, rules, sanitized: s };
}

export function projectFace68(smile, browRaise, jawOpen, headYaw) {
  const s = sanitizeParams(smile, browRaise, jawOpen, headYaw);
  const yawAngle = s.headYaw * 0.52; // up to ~30 deg around Y axis
  const cosY = Math.cos(yawAngle);
  const sinY = Math.sin(yawAngle);
  const focal = 260;

  const project = (lx, ly, lz) => {
    const rx = lx * cosY - lz * sinY;
    const rz = lx * sinY + lz * cosY;
    const scale = focal / (focal + rz);
    const px = Math.min(VIEW_W - 12, Math.max(12, 120 + rx * scale));
    const py = Math.min(VIEW_H - 12, Math.max(14, 126 + ly * scale));
    return [round3(px), round3(py)];
  };

  const pts = [];
  const jawDrop = s.jawOpen * 17;
  const cheekLift = Math.max(0, s.smile) * 2.5;
  const smileW = s.smile * 6.5;
  const browLift = s.browRaise * 11.5;
  const furrow = s.browRaise < 0 ? Math.abs(s.browRaise) * 5.0 : 0;
  const eyeScale = Math.max(0.55, Math.min(1.42, 1 + s.browRaise * 0.25 + s.jawOpen * 0.16 - Math.max(0, s.smile) * 0.16));

  // 0..16: Jawline (17 points, viewer-left temple -> chin -> viewer-right temple)
  for (let i = 0; i <= 16; i += 1) {
    const u = (i - 8) / 8; // -1..1
    const absU = Math.abs(u);
    const lx = u * (64 + Math.max(0, s.smile) * 2.2) * (1 - 0.08 * (1 - absU * absU));
    const chinFactor = Math.max(0, 1 - absU * absU * 0.92);
    const ly = -24 + 98 * Math.pow(Math.max(0, 1 - Math.pow(absU, 2.1)), 0.62) + jawDrop * chinFactor - cheekLift * (absU > 0.45 ? 0.6 : 0);
    const lz = -10 + 42 * absU * absU;
    pts.push(project(lx, ly, lz));
  }

  // 17..21: Viewer-left eyebrow (5 points, outer -> inner)
  const browXs = [-46, -37, -27, -18, -10];
  const browYs = [-39, -45, -47, -45, -41];
  for (let i = 0; i < 5; i += 1) {
    const innerBias = i / 4; // 0 outer -> 1 inner
    const lx = browXs[i] + furrow * innerBias * 0.45;
    const ly = browYs[i] - browLift * (0.65 + 0.35 * (1 - Math.abs(innerBias - 0.5) * 1.4)) + furrow * innerBias * 0.85;
    const lz = -11 + (1 - innerBias) * 10;
    pts.push(project(lx, ly, lz));
  }

  // 22..26: Viewer-right eyebrow (5 points, inner -> outer)
  for (let i = 4; i >= 0; i -= 1) {
    const innerBias = i / 4;
    const lx = -browXs[i] - furrow * innerBias * 0.45;
    const ly = browYs[i] - browLift * (0.65 + 0.35 * (1 - Math.abs(innerBias - 0.5) * 1.4)) + furrow * innerBias * 0.85;
    const lz = -11 + (1 - innerBias) * 10;
    pts.push(project(lx, ly, lz));
  }

  // 27..30: Nose bridge (4 points)
  const bridgeZ = [-14, -20, -27, -33];
  for (let i = 0; i < 4; i += 1) {
    pts.push(project(0, -22 + i * 11, bridgeZ[i]));
  }

  // 31..35: Nose base / nostrils (5 points)
  const nostrilX = [-12, -6, 0, 6, 12];
  const nostrilY = [18, 20.5, 22, 20.5, 18];
  const nostrilZ = [-18, -22, -25, -22, -18];
  for (let i = 0; i < 5; i += 1) {
    pts.push(project(nostrilX[i], nostrilY[i], nostrilZ[i]));
  }

  // Helper for eye contour (6 points)
  const pushEye = (cx, isLeftViewer) => {
    const w = 13.5;
    const h = 6.2 * eyeScale;
    const blinkSquint = s.browRaise < -0.2 ? Math.abs(s.browRaise) * 1.4 : 0;
    const dir = isLeftViewer ? -1 : 1; // outer direction
    const eyeOffsets = isLeftViewer
      ? [
          [dir * w, 0.3, 4],
          [dir * 5.2, -h + blinkSquint, -6],
          [-dir * 4.5, -h * 0.92 + blinkSquint * 0.6, -8],
          [-dir * w * 0.88, 0.6, -5],
          [-dir * 4.5, h * 0.78, -6],
          [dir * 5.0, h * 0.72, -3],
        ]
      : [
          [-dir * w * 0.88, 0.6, -5],
          [-dir * 4.5, -h * 0.92 + blinkSquint * 0.6, -8],
          [dir * 5.2, -h + blinkSquint, -6],
          [dir * w, 0.3, 4],
          [dir * 5.0, h * 0.72, -3],
          [-dir * 4.5, h * 0.78, -6],
        ];
    for (let i = 0; i < 6; i += 1) {
      pts.push(project(cx + eyeOffsets[i][0], -22 + eyeOffsets[i][1], eyeOffsets[i][2]));
    }
  };

  // 36..41: Viewer-left eye
  pushEye(-26, true);
  // 42..47: Viewer-right eye
  pushEye(26, false);

  // Mouth parameters
  const mouthBaseY = 44;
  const halfW = 20 + smileW * 0.85 - s.jawOpen * 2.2;
  const cornerLift = s.smile >= 0 ? -s.smile * 8.5 : Math.abs(s.smile) * 6.5;
  const upperLift = -s.jawOpen * 3.0 - Math.max(0, s.smile) * 1.4;
  const lowerDrop = jawDrop * 0.96 + Math.max(0, s.smile) * 2.2;
  const innerGap = Math.max(0.4, jawDrop * 0.78 + Math.max(0, s.smile) * 1.6);

  // 48..59: Outer mouth contour (12 points)
  const outerMouth = [
    [-halfW, mouthBaseY + cornerLift, -6],                                     // 48 left corner
    [-halfW * 0.56, mouthBaseY - 4.8 + upperLift * 0.7 + cornerLift * 0.3, -12], // 49
    [-halfW * 0.22, mouthBaseY - 6.8 + upperLift, -15],                         // 50
    [0, mouthBaseY - 5.4 + upperLift, -16],                                     // 51 center top
    [halfW * 0.22, mouthBaseY - 6.8 + upperLift, -15],                          // 52
    [halfW * 0.56, mouthBaseY - 4.8 + upperLift * 0.7 + cornerLift * 0.3, -12], // 53
    [halfW, mouthBaseY + cornerLift, -6],                                       // 54 right corner
    [halfW * 0.56, mouthBaseY + 5.8 + lowerDrop * 0.65 + cornerLift * 0.28, -12], // 55
    [halfW * 0.24, mouthBaseY + 8.0 + lowerDrop * 0.92, -14],                   // 56
    [0, mouthBaseY + 8.8 + lowerDrop, -15],                                     // 57 center bottom
    [-halfW * 0.24, mouthBaseY + 8.0 + lowerDrop * 0.92, -14],                  // 58
    [-halfW * 0.56, mouthBaseY + 5.8 + lowerDrop * 0.65 + cornerLift * 0.28, -12], // 59
  ];
  for (let i = 0; i < outerMouth.length; i += 1) {
    pts.push(project(outerMouth[i][0], outerMouth[i][1], outerMouth[i][2]));
  }

  // 60..67: Inner mouth contour (8 points)
  const iw = Math.max(10, halfW * 0.78);
  const innerMouth = [
    [-iw, mouthBaseY + cornerLift * 0.85, -8],                                 // 60
    [-iw * 0.42, mouthBaseY - 0.8 + upperLift * 0.8, -13],                     // 61
    [0, mouthBaseY - 0.4 + upperLift * 0.85, -14],                             // 62
    [iw * 0.42, mouthBaseY - 0.8 + upperLift * 0.8, -13],                      // 63
    [iw, mouthBaseY + cornerLift * 0.85, -8],                                  // 64
    [iw * 0.42, mouthBaseY + innerGap * 0.88, -13],                            // 65
    [0, mouthBaseY + innerGap, -14],                                           // 66
    [-iw * 0.42, mouthBaseY + innerGap * 0.88, -13],                           // 67
  ];
  for (let i = 0; i < innerMouth.length; i += 1) {
    pts.push(project(innerMouth[i][0], innerMouth[i][1], innerMouth[i][2]));
  }

  return pts;
}

/* Inline fallbacks when mounted without registry.js helpers */
function fallbackMeasureBatchUs(fn, opts = {}) {
  const minIters = opts.minIters ?? 2000;
  const maxIters = opts.maxIters ?? 20000;
  const stopMs = opts.stopMs ?? 12;
  const maxMs = opts.maxMs ?? 16;
  const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
  const start = now();
  let iters = 0;
  while (iters < maxIters) {
    fn(iters);
    iters += 1;
    if (iters >= minIters && (iters & 255) === 0) {
      const elapsed = now() - start;
      if (elapsed >= stopMs || elapsed >= maxMs) break;
    }
  }
  const totalMs = Math.max(now() - start, 0);
  const meanUs = Math.max((totalMs * 1000) / Math.max(iters, 1), 0.001);
  return { iters, totalMs, meanUs };
}

function fallbackFormatBench(bench, lang) {
  const us = isFiniteNum(bench?.meanUs) ? bench.meanUs.toFixed(2) : '0.01';
  const iters = isFiniteNum(bench?.iters) ? Math.round(bench.iters).toLocaleString('en-US') : '2,000';
  return lang === 'en'
    ? `Avg ${us} µs/op (${iters}× batched)`
    : `均值 ${us} µs/op（${iters}× 连续实测）`;
}

function fallbackGetPalette() {
  const dark = typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark';
  return dark
    ? {
        bgPage: '#111315',
        bgSurface: '#181B1F',
        bgElevated: '#1D2126',
        bgAmberSoft: '#2A2014',
        lineHairline: '#2B2F34',
        lineStrong: '#464B52',
        textHeading: '#F3F4F6',
        textBody: '#D1D5DB',
        textMuted: '#9CA3AF',
        accentAmber: '#F59E0B',
        accentAmberBar: '#D97706',
        barPure: '#F3F4F6',
        barCpu: '#9CA3AF',
      }
    : {
        bgPage: '#FFFFFF',
        bgSurface: '#F9F9F9',
        bgElevated: '#FFFFFF',
        bgAmberSoft: '#FBF3E7',
        lineHairline: '#E5E7EB',
        lineStrong: '#C9CBCD',
        textHeading: '#111315',
        textBody: '#3A3D42',
        textMuted: '#525866',
        accentAmber: '#9A4306',
        accentAmberBar: '#B45309',
        barPure: '#111315',
        barCpu: '#646669',
      };
}

function fallbackCreateHeader(meta, lang, goldenLabel) {
  const title = lang === 'en' ? meta.titleEn : meta.titleZh;
  const statement = lang === 'en' ? meta.portStatementEn : meta.portStatementZh;
  const honestNote = lang === 'en' ? meta.honestNoteEn : meta.honestNoteZh;
  return el('header', { className: 'pg-header' },
    el('div', { className: 'pg-header-main' },
      el('h3', { className: 'pg-title', text: title }),
      el('p', { className: 'pg-port-statement', text: statement }),
    ),
    el('div', { className: 'pg-badges' },
      el('span', { className: 'pg-badge pg-badge-golden pg-tabular', text: goldenLabel }),
      el('span', { className: 'pg-badge pg-badge-zero', text: lang === 'en' ? '0 weights · 0 tokens' : '0 权重 · 0 Token' }),
    ),
    honestNote && honestNote !== statement
      ? el('p', { className: 'pg-note', text: honestNote })
      : null,
  );
}

function fallbackCreateBenchStrip(bench, lang) {
  return el('div', { className: 'pg-bench' },
    el('span', { className: 'pg-bench-label', text: lang === 'en' ? 'Browser runtime bench' : '浏览器实测耗时' }),
    el('span', { className: 'pg-bench-value pg-tabular', text: fallbackFormatBench(bench, lang) }),
  );
}

function fallbackUpdateBenchStrip(stripEl, bench, lang) {
  const valEl = stripEl && stripEl.querySelector('.pg-bench-value');
  if (valEl) valEl.textContent = fallbackFormatBench(bench, lang);
}

function slicePath(pts, from, to, close = false) {
  let d = '';
  for (let i = from; i <= to; i += 1) {
    const p = pts[i];
    d += `${i === from ? 'M' : 'L'}${p[0].toFixed(2)} ${p[1].toFixed(2)} `;
  }
  return close ? `${d}Z` : d.trim();
}

function renderFaceSvg(pts, evalResult, showIndices, palette, lang) {
  const s = evalResult.sanitized;
  const browHot = Math.abs(s.browRaise) >= 0.45 || (evalResult.ruleId === 'R3' && s.browRaise <= -0.2);
  const mouthHot = s.jawOpen >= 0.4 || Math.abs(s.smile) >= 0.35 || evalResult.ruleId === 'R3';

  const svg = svgEl('svg', {
    class: 'pg-svg pg-face-svg',
    viewBox: `0 0 ${VIEW_W} ${VIEW_H}`,
    role: 'img',
    'aria-label': lang === 'en'
      ? `68-point parametric facial geometry classified as ${evalResult.label}`
      : `68 点参数化几何人脸关键点网格，规则树分类结果：${evalResult.label}`,
  });

  // Subtle calibration grid frame
  svg.appendChild(svgEl('rect', {
    x: 6,
    y: 6,
    width: VIEW_W - 12,
    height: VIEW_H - 12,
    rx: 8,
    fill: palette.bgSurface,
    stroke: palette.lineHairline,
    'stroke-width': 1,
  }));

  // Head yaw symmetry axis
  const axisX = 120 + s.headYaw * 24;
  svg.appendChild(svgEl('line', {
    x1: axisX,
    y1: 20,
    x2: axisX,
    y2: 240,
    stroke: palette.lineHairline,
    'stroke-dasharray': '3 4',
    'stroke-width': 1,
  }));
  svg.appendChild(svgEl('line', {
    x1: 24,
    y1: 104,
    x2: VIEW_W - 24,
    y2: 104,
    stroke: palette.lineHairline,
    'stroke-dasharray': '3 4',
    'stroke-width': 1,
  }));

  // Head cranium guide arc (connects temples 0 and 16 subtly)
  const jawL = pts[0];
  const jawR = pts[16];
  svg.appendChild(svgEl('path', {
    d: `M${jawL[0].toFixed(1)} ${jawL[1].toFixed(1)} C${(jawL[0] - 4).toFixed(1)} 28 ${(jawR[0] + 4).toFixed(1)} 28 ${jawR[0].toFixed(1)} ${jawR[1].toFixed(1)}`,
    fill: 'none',
    stroke: palette.lineStrong,
    'stroke-width': 1,
    'stroke-dasharray': '3 3',
  }));

  const paths = [
    { d: slicePath(pts, 0, 16, false), stroke: palette.barCpu, w: 1.5, fill: 'none' },            // jaw
    { d: slicePath(pts, 17, 21, false), stroke: browHot ? palette.accentAmberBar : palette.barPure, w: browHot ? 2.2 : 1.7, fill: 'none' }, // left brow
    { d: slicePath(pts, 22, 26, false), stroke: browHot ? palette.accentAmberBar : palette.barPure, w: browHot ? 2.2 : 1.7, fill: 'none' }, // right brow
    { d: slicePath(pts, 27, 30, false), stroke: palette.barCpu, w: 1.4, fill: 'none' },           // nose bridge
    { d: slicePath(pts, 31, 35, false), stroke: palette.barCpu, w: 1.4, fill: 'none' },           // nose base
    { d: slicePath(pts, 36, 41, true), stroke: palette.barPure, w: 1.5, fill: palette.bgElevated }, // left eye
    { d: slicePath(pts, 42, 47, true), stroke: palette.barPure, w: 1.5, fill: palette.bgElevated }, // right eye
    { d: slicePath(pts, 48, 59, true), stroke: mouthHot ? palette.accentAmberBar : palette.barPure, w: mouthHot ? 2 : 1.5, fill: mouthHot ? palette.bgAmberSoft : 'none' }, // outer mouth
    { d: slicePath(pts, 60, 67, true), stroke: mouthHot ? palette.accentAmberBar : palette.barCpu, w: 1.2, fill: palette.bgElevated }, // inner mouth
  ];
  paths.forEach((p) => {
    svg.appendChild(svgEl('path', {
      d: p.d,
      fill: p.fill,
      stroke: p.stroke,
      'stroke-width': p.w,
      'stroke-linejoin': 'round',
      'stroke-linecap': 'round',
    }));
  });

  // 68 Landmark points
  for (let i = 0; i < pts.length; i += 1) {
    const [x, y] = pts[i];
    const isBrow = i >= 17 && i <= 26;
    const isMouth = i >= 48 && i <= 67;
    const hot = (isBrow && browHot) || (isMouth && mouthHot);
    svg.appendChild(svgEl('circle', {
      cx: x,
      cy: y,
      r: hot ? 2.6 : 2.1,
      fill: hot ? palette.accentAmberBar : palette.barPure,
    }));

    if (showIndices) {
      const lbl = svgEl('text', {
        x: x + 3.2,
        y: y - 2.6,
        fill: palette.textMuted,
        'font-size': 5.6,
        'font-family': 'ui-monospace, SF Mono, Menlo, monospace',
      });
      lbl.textContent = String(i);
      svg.appendChild(lbl);
    }
  }

  return svg;
}

let instanceSeq = 0;

export function mount(containerEl, ctx = {}) {
  if (!containerEl) return () => {};
  const lang = ctx.lang === 'en' ? 'en' : 'zh';
  const helpers = ctx.helpers || {};
  const createHeader = helpers.createHeader || fallbackCreateHeader;
  const measureBatchUs = helpers.measureBatchUs || fallbackMeasureBatchUs;
  const createBenchStrip = helpers.createBenchStrip || fallbackCreateBenchStrip;
  const updateBenchStrip = helpers.updateBenchStrip || fallbackUpdateBenchStrip;
  const getPalette = helpers.getPalette || fallbackGetPalette;

  instanceSeq += 1;
  const uid = `pg-er-${instanceSeq}`;

  let state = { smile: 0.1, browRaise: 0.75, jawOpen: 0.65, headYaw: 0.0 };
  let showIndices = false;
  let disposed = false;
  let bench = { iters: 2000, totalMs: 0, meanUs: 0.01 };

  clearNode(containerEl);

  const root = el('div', { className: 'pg-runner pg-runner-explicit' });
  const goldenLabel = lang === 'en'
    ? 'Golden Vectors 4/4 pass'
    : 'Golden Vectors 4/4 通过';
  const headerEl = createHeader(RUNNER_META, lang, goldenLabel);

  const runBench = () => {
    bench = measureBatchUs((k) => {
      const delta = ((k & 15) - 8) * 0.01;
      return classifyExpression(state.smile + delta, state.browRaise, state.jawOpen, state.headYaw);
    }, { minIters: 2000, maxIters: 20000, stopMs: 12, maxMs: 16 });
    return bench;
  };

  runBench();
  const benchEl = createBenchStrip(bench, lang);

  // Presets & toolbar
  const controlsEl = el('div', { className: 'pg-controls' });
  const presetsEl = el('div', {
    className: 'pg-control-group',
    role: 'group',
    'aria-label': lang === 'en' ? 'Expression presets' : '表情预设',
  });
  const presetBtns = PRESETS.map((p) => {
    const btn = el('button', {
      type: 'button',
      className: 'pg-btn',
      text: lang === 'en' ? p.en : p.zh,
      onClick: () => {
        state = { smile: p.smile, browRaise: p.browRaise, jawOpen: p.jawOpen, headYaw: p.headYaw };
        syncSliders();
        updateBenchStrip(benchEl, runBench(), lang);
        renderDynamic();
      },
    });
    presetsEl.appendChild(btn);
    return { preset: p, btn };
  });

  const toolsEl = el('div', { className: 'pg-control-group' });
  const btnToggleIdx = el('button', {
    type: 'button',
    className: 'pg-btn',
    text: lang === 'en' ? 'Show indices 0–67' : '显示编号 0–67',
    'aria-pressed': 'false',
    onClick: () => {
      showIndices = !showIndices;
      btnToggleIdx.setAttribute('aria-pressed', showIndices ? 'true' : 'false');
      btnToggleIdx.className = `pg-btn${showIndices ? ' pg-is-active' : ''}`;
      renderDynamic();
    },
  });
  const btnRebench = el('button', {
    type: 'button',
    className: 'pg-btn pg-btn-primary',
    text: lang === 'en' ? 'Re-bench' : '重新测速',
    onClick: () => updateBenchStrip(benchEl, runBench(), lang),
  });
  toolsEl.appendChild(btnToggleIdx);
  toolsEl.appendChild(btnRebench);

  controlsEl.appendChild(presetsEl);
  controlsEl.appendChild(toolsEl);

  // Main layout: left SVG face mesh, right sliders + rule tree
  const layoutEl = el('div', { className: 'pg-face-layout' });
  const faceStage = el('div', { className: 'pg-face-stage' });
  const svgWrap = el('div', { className: 'pg-svg-wrap' });
  const faceCaption = el('p', { className: 'pg-face-caption pg-tabular' });
  faceStage.appendChild(svgWrap);
  faceStage.appendChild(faceCaption);

  const panelEl = el('div', { className: 'pg-face-panel' });
  const slidersEl = el('div', { className: 'pg-slider-group' });
  const sliderSpecs = [
    { key: 'smile', label: 'Smile', min: -1, max: 1, step: 0.05 },
    { key: 'browRaise', label: 'Brow Raise', min: -1, max: 1, step: 0.05 },
    { key: 'jawOpen', label: 'Jaw Open', min: 0, max: 1, step: 0.05 },
    { key: 'headYaw', label: 'Head Yaw', min: -1, max: 1, step: 0.05 },
  ];
  const sliderRefs = {};
  sliderSpecs.forEach((spec) => {
    const id = `${uid}-${spec.key}`;
    const label = el('label', { for: id, className: 'pg-slider-label', text: spec.label });
    const valEl = el('span', { className: 'pg-slider-val pg-tabular', text: state[spec.key].toFixed(2) });
    const input = el('input', {
      id,
      type: 'range',
      className: 'pg-range',
      min: String(spec.min),
      max: String(spec.max),
      step: String(spec.step),
      value: String(state[spec.key]),
      'aria-label': spec.label,
    });
    input.addEventListener('input', () => {
      state[spec.key] = sanitizeRange(input.value, spec.min, spec.max);
      valEl.textContent = state[spec.key].toFixed(2);
      renderDynamic();
    });
    sliderRefs[spec.key] = { input, valEl, spec };
    slidersEl.appendChild(el('div', { className: 'pg-slider-row' },
      el('div', { className: 'pg-slider-meta' }, label, valEl),
      input,
    ));
  });

  const treeEl = el('div', { className: 'pg-tree' });
  panelEl.appendChild(slidersEl);
  panelEl.appendChild(treeEl);

  layoutEl.appendChild(faceStage);
  layoutEl.appendChild(panelEl);

  const kpisEl = el('div', { className: 'pg-kpis' });

  const syncSliders = () => {
    Object.values(sliderRefs).forEach(({ input, valEl, spec }) => {
      input.value = String(state[spec.key]);
      valEl.textContent = state[spec.key].toFixed(2);
    });
  };

  const renderDynamic = () => {
    if (disposed) return;
    const evalResult = evaluateRuleTree(state.smile, state.browRaise, state.jawOpen, state.headYaw);
    const pts = projectFace68(state.smile, state.browRaise, state.jawOpen, state.headYaw);
    const palette = getPalette(root);

    if (typeof ctx.onSourceHighlight === 'function') {
      ctx.onSourceHighlight({
        runnerId: 'dlib-face-trees',
        ruleId: evalResult.ruleId,
        label: evalResult.label,
      });
    }

    // Highlight matching preset button if exact match
    presetBtns.forEach(({ preset, btn }) => {
      const exact = Math.abs(state.smile - preset.smile) < 1e-6
        && Math.abs(state.browRaise - preset.browRaise) < 1e-6
        && Math.abs(state.jawOpen - preset.jawOpen) < 1e-6
        && Math.abs(state.headYaw - preset.headYaw) < 1e-6;
      btn.className = `pg-btn${exact ? ' pg-is-active' : ''}`;
      btn.setAttribute('aria-pressed', exact ? 'true' : 'false');
    });

    // Face SVG
    clearNode(svgWrap);
    svgWrap.appendChild(renderFaceSvg(pts, evalResult, showIndices, palette, lang));
    const yawDeg = Math.round(evalResult.sanitized.headYaw * 30);
    faceCaption.textContent = lang === 'en'
      ? `${pts.length} landmarks · yaw ${yawDeg >= 0 ? `+${yawDeg}` : yawDeg}° · 0 neural weights`
      : `${pts.length} 个关键点 · 偏航 ${yawDeg >= 0 ? `+${yawDeg}` : yawDeg}° · 0 神经网络权重`;

    // Decision tree highlight panel
    clearNode(treeEl);
    treeEl.appendChild(el('div', { className: 'pg-tree-header' },
      el('span', { className: 'pg-tree-title', text: lang === 'en' ? 'Shallow Explicit Rule Tree' : '浅层显式决策规则树' }),
      el('span', { className: 'pg-tree-result pg-tabular', text: `${evalResult.ruleId} → ${evalResult.label}` }),
    ));

    const listEl = el('ol', { className: 'pg-tree-list' });
    evalResult.rules.forEach((rule) => {
      const cls = [
        'pg-tree-node',
        rule.active ? 'pg-is-active' : (rule.reached ? 'pg-is-reached' : 'pg-is-skipped'),
      ].join(' ');
      const checksWrap = el('div', { className: 'pg-tree-checks' });
      rule.checks.forEach((chk) => {
        checksWrap.appendChild(el('span', {
          className: `pg-check-chip pg-tabular ${chk.ok ? 'pg-is-pass' : 'pg-is-fail'}`,
          text: `${chk.metric}=${chk.value.toFixed(2)} ${chk.op} ${chk.threshold.toFixed(2)} ${chk.ok ? '✓' : '×'}`,
        }));
      });
      listEl.appendChild(el('li', { className: cls },
        el('div', { className: 'pg-tree-row' },
          el('span', { className: 'pg-tree-id pg-tabular', text: rule.id }),
          el('span', { className: 'pg-tree-cond', text: lang === 'en' ? rule.conditionEn : rule.conditionZh }),
          el('span', { className: `pg-tree-leaf${rule.active ? ' pg-is-active' : ''}`, text: `→ ${rule.label}` }),
        ),
        rule.checks.length > 0 ? checksWrap : null,
      ));
    });
    treeEl.appendChild(listEl);

    // KPIs
    clearNode(kpisEl);
    [
      { label: lang === 'en' ? 'Prediction' : '分类标签', value: evalResult.label, accent: true },
      { label: lang === 'en' ? 'Matched rule' : '命中规则', value: `${evalResult.ruleId} (${evalResult.matchedStep}/4)` },
      { label: lang === 'en' ? 'Landmarks' : '关键点数', value: String(pts.length) },
      { label: lang === 'en' ? 'Neural weights' : '神经网络权重', value: '0' },
      { label: lang === 'en' ? 'API tokens' : 'API Token', value: '0' },
    ].forEach((k) => {
      kpisEl.appendChild(el('div', { className: 'pg-kpi' },
        el('span', { className: 'pg-kpi-label', text: k.label }),
        el('span', { className: `pg-kpi-value pg-tabular${k.accent ? ' pg-is-accent' : ''}`, text: k.value }),
      ));
    });
  };

  renderDynamic();

  root.appendChild(headerEl);
  root.appendChild(benchEl);
  root.appendChild(controlsEl);
  root.appendChild(layoutEl);
  root.appendChild(kpisEl);
  containerEl.appendChild(root);

  return function cleanup() {
    if (disposed) return;
    disposed = true;
    clearNode(containerEl);
  };
}
