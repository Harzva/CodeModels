#!/usr/bin/env node
/**
 * CodeModels v4 — Cold-Start Gate 4 Live Browser, Chaos & Screenshot Verifier.
 *
 * Self-contained Node ESM script (zero private local paths):
 * 1. Serves ../docs under /CodeModels/ and ../contracts under /contracts/ on 127.0.0.1:0.
 * 2. Intercepts and aborts all external requests at BrowserContext level (blocks Worker + Page leaks).
 * 3. Verifies in headless Chromium:
 *    a) Dual-Ledger Proof Card (#model/nobody-webgpu): VLM-Baked, 33% DLR, 5 edit axes,
 *       prior_schema, live_demo_url link, and 16:9 thumbnail complete && naturalWidth > 0.
 *    b) nobody-webgpu/run (Parametric Procedural Studio): Weights: 0 B telemetry, slider -> textarea
 *       live sync, standalone HTML export (0 external URLs), chaos while(true){} + Worker 50ms
 *       timeout kill-switch (obfuscated loop), and fetch('https://example.com') CSP block.
 *    c) worldcoder/run (Trajectory-to-Reflex Compiler): switching profiles yields distinct JS reflex
 *       code, Compile & Test executes in Worker, 0 Tokens & >= 80% held-out pass rate, chaos
 *       while(true){} 50ms termination + rollback, and fetch('https://example.com') block.
 *    d) #firewall: 4-Pillar Taxonomy, Blender/DCC boundary, Tier-A/Tier-B DLR redlines,
 *       Heuristic Learning callout, 10 excluded categories, 0 overflow at 320px and 1440px.
 *    e) 8 full-window v4_*.png screenshots when --screenshots-dir is provided.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const DOCS_DIR = path.join(REPO_ROOT, 'docs');
const CONTRACTS_DIR = path.join(REPO_ROOT, 'contracts');
const SUBPATH = '/CodeModels/';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

const argv = process.argv.slice(2);
const hasFlag = (name) => argv.includes(name);
const getOpt = (name) => {
  const idx = argv.indexOf(name);
  return idx >= 0 && idx + 1 < argv.length && !argv[idx + 1].startsWith('--') ? argv[idx + 1] : null;
};
const asJson = hasFlag('--json');
const screenshotsDir = getOpt('--screenshots-dir');

function resolvePlaywright() {
  const localReq = createRequire(import.meta.url);
  const attempts = [];
  if (process.env.PLAYWRIGHT_PATH) {
    attempts.push(() => localReq(process.env.PLAYWRIGHT_PATH));
    attempts.push(() => createRequire(path.join(process.env.PLAYWRIGHT_PATH, 'package.json'))('playwright'));
    attempts.push(() => createRequire(path.join(process.env.PLAYWRIGHT_PATH, 'package.json'))('playwright-core'));
  }
  attempts.push(() => localReq('playwright'));
  attempts.push(() => localReq('playwright-core'));
  for (const base of (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean)) {
    attempts.push(() => createRequire(path.join(base, 'package.json'))('playwright'));
    attempts.push(() => createRequire(path.join(base, 'package.json'))('playwright-core'));
  }
  for (const fn of attempts) {
    try {
      const mod = fn();
      if (mod?.chromium) return mod;
      if (mod?.default?.chromium) return mod.default;
    } catch {}
  }
  throw new Error('Playwright not found. Set PLAYWRIGHT_PATH or NODE_PATH.');
}

function safeJoin(rootDir, relPath) {
  const decoded = decodeURIComponent(relPath.replace(/\0/g, ''));
  const normalized = path.normalize(decoded).replace(/^([/\\])+/, '');
  const resolved = path.resolve(rootDir, normalized);
  return resolved === rootDir || resolved.startsWith(rootDir + path.sep) ? resolved : null;
}

function isAllowedUrl(rawUrl, origin) {
  if (/^(?:data:|blob:|about:)/i.test(rawUrl)) return true;
  if (rawUrl.startsWith(origin)) return true;
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
  } catch {
    return false;
  }
}

function startStaticServer() {
  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = reqUrl.pathname;
    if (pathname === '/CodeModels') {
      res.writeHead(302, { Location: SUBPATH + reqUrl.search });
      res.end();
      return;
    }
    let mountRoot = null;
    let relPath = null;
    if (pathname.startsWith(SUBPATH)) {
      mountRoot = DOCS_DIR;
      relPath = pathname.slice(SUBPATH.length) || 'index.html';
    } else if (pathname.startsWith('/contracts/')) {
      mountRoot = CONTRACTS_DIR;
      relPath = pathname.slice('/contracts/'.length);
    } else {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    if (relPath.endsWith('/')) relPath += 'index.html';
    const filePath = safeJoin(mountRoot, relPath);
    if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        server,
        port,
        origin: `http://127.0.0.1:${port}`,
        baseUrl: `http://127.0.0.1:${port}${SUBPATH}`,
      });
    });
  });
}

async function createGuardedContext(browser, serverInfo, opts) {
  const ctx = await browser.newContext({
    viewport: { width: opts.width, height: opts.height },
    colorScheme: opts.theme,
    acceptDownloads: Boolean(opts.acceptDownloads),
    hasTouch: opts.width < 768,
    isMobile: opts.width < 768,
  });
  await ctx.addInitScript(({ theme, lang }) => {
    localStorage.setItem('zth-theme', theme);
    localStorage.setItem('zth-lang', lang || 'zh');
  }, { theme: opts.theme, lang: opts.lang || 'zh' });

  const telemetry = {
    externalRequests: [],
    consoleErrors: [],
    pageErrors: [],
    httpErrors: [],
  };

  await ctx.route('**/*', (route) => {
    const u = route.request().url();
    if (isAllowedUrl(u, serverInfo.origin)) return route.continue();
    telemetry.externalRequests.push(u);
    return route.abort();
  });

  const page = await ctx.newPage();
  page.on('request', (req) => {
    const u = req.url();
    if (!isAllowedUrl(u, serverInfo.origin) && !telemetry.externalRequests.includes(u)) {
      telemetry.externalRequests.push(u);
    }
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') telemetry.consoleErrors.push(msg.text().slice(0, 240));
  });
  page.on('pageerror', (err) => {
    telemetry.pageErrors.push(String(err));
  });
  page.on('response', (res) => {
    if (res.status() >= 400) telemetry.httpErrors.push(`${res.status()} ${res.url()}`);
  });

  return { ctx, page, telemetry };
}

async function saveShot(page, name, shots) {
  if (!screenshotsDir) return null;
  const out = path.join(screenshotsDir, name);
  await page.screenshot({ path: out, fullPage: false });
  shots.push(out);
  return out;
}

async function run() {
  const startedAt = Date.now();
  if (screenshotsDir) fs.mkdirSync(screenshotsDir, { recursive: true });

  const checks = [];
  const shots = [];
  const record = (scope, id, passed, evidence) => {
    checks.push({ scope, id, status: passed ? 'PASS' : 'FAIL', evidence });
  };

  const serverInfo = await startStaticServer();
  const pw = resolvePlaywright();
  const chromePath = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const browser = await pw.chromium.launch({
    headless: true,
    ...(fs.existsSync(chromePath) ? { executablePath: chromePath } : {}),
  });

  try {
    // 1. Catalog screenshots (1440 light, 1440 dark, 375 light)
    for (const spec of [
      { width: 1440, height: 900, theme: 'light', shot: 'v4_catalog_1440_light.png' },
      { width: 1440, height: 900, theme: 'dark', shot: 'v4_catalog_1440_dark.png' },
      { width: 375, height: 812, theme: 'light', shot: 'v4_catalog_375_light.png' },
    ]) {
      const { ctx, page, telemetry } = await createGuardedContext(browser, serverInfo, spec);
      await page.goto(`${serverInfo.baseUrl}#catalog`, { waitUntil: 'networkidle' });
      await page.waitForSelector('#catalog-list > *', { timeout: 6000 });
      await page.waitForTimeout(200);
      await saveShot(page, spec.shot, shots);
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        cards: document.querySelectorAll('#catalog-list > *').length,
      }));
      record(
        `catalog:${spec.width}x${spec.height}:${spec.theme}`,
        'clean_render_no_overflow',
        overflow.cards === 43 &&
          overflow.scrollWidth <= overflow.innerWidth + 1 &&
          telemetry.externalRequests.length === 0 &&
          telemetry.consoleErrors.length === 0 &&
          telemetry.pageErrors.length === 0 &&
          telemetry.httpErrors.length === 0,
        { overflow, telemetry }
      );
      await ctx.close();
    }

    // 2. Dual-Ledger Proof Card (#model/nobody-webgpu) + Parametric Procedural Studio (nobody-webgpu/run)
    {
      const { ctx, page, telemetry } = await createGuardedContext(browser, serverInfo, {
        width: 1440,
        height: 900,
        theme: 'light',
        acceptDownloads: true,
      });

      await page.goto(`${serverInfo.baseUrl}#model/nobody-webgpu`, { waitUntil: 'networkidle' });
      await page.waitForSelector('#model-card-drawer .ov-ledger-card', { timeout: 6000 });
      await page.waitForTimeout(250);

      const overviewProbe = await page.evaluate(() => {
        const dr = document.getElementById('model-card-drawer');
        const txt = dr ? dr.innerText : '';
        const img = dr ? dr.querySelector('.ov-preview-img') : null;
        const imgRect = img ? img.getBoundingClientRect() : null;
        const axes = dr ? [...dr.querySelectorAll('.ov-axis-tag')].map((n) => n.textContent?.trim() || '') : [];
        const priorCard = dr ? dr.querySelector('.ov-prior-card') : null;
        const liveLink = dr ? [...dr.querySelectorAll('a[href]')].find((a) => /lab\.edizegemercan\.com\/play\/nobody/i.test(a.getAttribute('href') || '')) : null;
        const dlrBar = dr ? dr.querySelector('.ov-dlr-bar') : null;
        return {
          open: Boolean(dr && !dr.hidden),
          hasVlmBaked: /VLM-Baked/i.test(txt),
          hasDlr33: /33(?:\.0)?%/.test(txt),
          dlrAriaNow: dlrBar ? dlrBar.getAttribute('aria-valuenow') : null,
          axesCount: axes.length,
          axes,
          hasPriorSchema: Boolean(priorCard && priorCard.innerText.trim().length > 20),
          liveDemoHref: liveLink ? liveLink.getAttribute('href') : null,
          thumb: img
            ? {
                src: img.getAttribute('src'),
                complete: img.complete,
                naturalWidth: img.naturalWidth,
                naturalHeight: img.naturalHeight,
                ratio: img.naturalHeight > 0 ? Number((img.naturalWidth / img.naturalHeight).toFixed(2)) : 0,
                renderedW: Math.round(imgRect?.width || 0),
                renderedH: Math.round(imgRect?.height || 0),
              }
            : null,
        };
      });

      await saveShot(page, 'v4_nobody_overview_1440_light.png', shots);

      const is16by9 = Boolean(
        overviewProbe.thumb &&
          overviewProbe.thumb.complete &&
          overviewProbe.thumb.naturalWidth > 0 &&
          Math.abs(overviewProbe.thumb.ratio - 16 / 9) < 0.08
      );
      record(
        'nobody_overview',
        'dual_ledger_proof_card',
        overviewProbe.open &&
          overviewProbe.hasVlmBaked &&
          overviewProbe.hasDlr33 &&
          overviewProbe.axesCount === 5 &&
          overviewProbe.hasPriorSchema &&
          Boolean(overviewProbe.liveDemoHref) &&
          is16by9,
        overviewProbe
      );

      // 2b. Navigate to #model/nobody-webgpu/run
      await page.goto(`${serverInfo.baseUrl}#model/nobody-webgpu/run`, { waitUntil: 'networkidle' });
      await page.waitForSelector('.pga-root .pga-code-editor', { timeout: 6000 });
      await page.waitForTimeout(250);

      const telemetryText = await page.locator('.pga-telemetry').innerText();
      const hasZeroWeights = /Weights:\s*0\s*B/i.test(telemetryText);
      const canvasOk = await page.evaluate(() => {
        const c = document.querySelector('.pga-canvas');
        return Boolean(c && c.width > 0 && c.height > 0);
      });

      const codeBefore = await page.locator('.pga-code-editor').inputValue();
      const ageSlider = page.locator('.pga-sliders input.pga-range').first();
      await ageSlider.evaluate((el) => {
        el.value = '82';
        el.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await page.waitForTimeout(100);
      const codeAfter = await page.locator('.pga-code-editor').inputValue();
      const sliderUpdatedCode = codeBefore !== codeAfter && /age:\s*82/.test(codeAfter);

      await saveShot(page, 'v4_nobody_run_1440_light.png', shots);

      record(
        'nobody_run',
        'telemetry_canvas_and_slider_sync',
        hasZeroWeights && canvasOk && sliderUpdatedCode,
        { hasZeroWeights, telemetryText: telemetryText.replace(/\s+/g, ' ').trim(), canvasOk, sliderUpdatedCode }
      );

      // 2c. Standalone HTML export check (zero external URLs)
      const exportBtn = page.locator('.pga-code-actions button').filter({ hasText: /导出离线 HTML|Export Offline HTML/i });
      const exportExists = (await exportBtn.count()) > 0;
      let exportCheck = { exportExists };
      if (exportExists) {
        const [download] = await Promise.all([
          page.waitForEvent('download', { timeout: 4000 }),
          exportBtn.click(),
        ]);
        const dlPath = await download.path();
        const htmlContent = dlPath ? fs.readFileSync(dlPath, 'utf8') : '';
        const extUrlMatches = htmlContent.match(/https?:\/\/[^\s"'<>)]+/gi) || [];
        exportCheck = {
          exportExists,
          filename: download.suggestedFilename(),
          bytes: Buffer.byteLength(htmlContent, 'utf8'),
          hasCanvas: /<canvas\b/i.test(htmlContent),
          extUrlMatches,
        };
      }
      record(
        'nobody_run',
        'standalone_html_export_offline',
        Boolean(exportCheck.exportExists && exportCheck.bytes > 500 && exportCheck.hasCanvas && exportCheck.extUrlMatches.length === 0),
        exportCheck
      );

      // 2d. Chaos: direct while(true){} blocked & rolls back cleanly
      const runBtn = page.locator('.pga-code-actions button').filter({ hasText: /运行自定义代码|Run Edited Code/i });
      await page.fill('.pga-code-editor', `${codeAfter}\nwhile(true){}`);
      await runBtn.click();
      await page.waitForTimeout(120);
      const pgaDirectStatus = (await page.locator('.pga-status').textContent())?.trim() || '';
      const pgaDirectResp = await page.evaluate(() => 1 + 1);
      const pgaDirectRolledBack = (await page.locator('.pga-code-editor').inputValue()).includes('age: 82') &&
        !(await page.locator('.pga-code-editor').inputValue()).includes('while(true)');
      record(
        'nobody_run',
        'chaos_while_true_direct',
        pgaDirectResp === 2 && pgaDirectRolledBack && /拦截|Blocked|infinite|循环|Timeout|超时/i.test(pgaDirectStatus),
        { pgaDirectResp, pgaDirectRolledBack, pgaDirectStatus }
      );

      // 2e. Chaos: obfuscated infinite loop exercises real 50ms Blob Web Worker kill-switch
      const obfLoopCode = `${codeAfter}\nlet _z = 1; while (_z > 0) { _z = 1; }`;
      await page.fill('.pga-code-editor', obfLoopCode);
      const tKill0 = Date.now();
      await runBtn.click();
      await page.waitForTimeout(250);
      const killElapsedMs = Date.now() - tKill0;
      const pgaWorkerStatus = (await page.locator('.pga-status').textContent())?.trim() || '';
      const pgaWorkerResp = await page.evaluate(() => 1 + 1);
      const pgaWorkerRolledBack = !(await page.locator('.pga-code-editor').inputValue()).includes('while (_z > 0)');
      record(
        'nobody_run',
        'chaos_worker_50ms_kill_switch',
        pgaWorkerResp === 2 && pgaWorkerRolledBack && killElapsedMs < 2000 && /超时|Timeout|terminated|终止/i.test(pgaWorkerStatus),
        { pgaWorkerResp, pgaWorkerRolledBack, killElapsedMs, pgaWorkerStatus }
      );

      // 2f. CSP/Security: inject fetch('https://example.com')
      const extBefore = telemetry.externalRequests.length;
      await page.fill('.pga-code-editor', `${codeAfter}\nfetch('https://example.com');`);
      await runBtn.click();
      await page.waitForTimeout(150);
      const pgaFetchStatus = (await page.locator('.pga-status').textContent())?.trim() || '';
      const pgaFetchRolledBack = !(await page.locator('.pga-code-editor').inputValue()).includes('example.com');
      const extDelta = telemetry.externalRequests.length - extBefore;
      record(
        'nobody_run',
        'security_fetch_blocked_zero_egress',
        extDelta === 0 && pgaFetchRolledBack && /拦截|Blocked|fetch/i.test(pgaFetchStatus),
        { extDelta, pgaFetchRolledBack, pgaFetchStatus, externalRequests: telemetry.externalRequests }
      );

      record(
        'nobody_run',
        'zero_runtime_errors_and_egress',
        telemetry.externalRequests.length === 0 && telemetry.consoleErrors.length === 0 && telemetry.pageErrors.length === 0 && telemetry.httpErrors.length === 0,
        telemetry
      );
      await ctx.close();
    }

    // 3. Trajectory-to-Reflex Compiler (#model/worldcoder/run)
    {
      const { ctx, page, telemetry } = await createGuardedContext(browser, serverInfo, {
        width: 1440,
        height: 900,
        theme: 'light',
      });
      await page.goto(`${serverInfo.baseUrl}#model/worldcoder/run`, { waitUntil: 'networkidle' });
      await page.waitForSelector('.pgm-root .pgm-code-editor', { timeout: 6000 });
      await page.waitForTimeout(250);

      const compileBtn = page.locator('.pgm-btn-primary').filter({ hasText: /编译并测试|Compile & Test/i });
      const profiles = ['corridor_detour', 'hazard_belt', 'corner_switch'];
      const profileResults = {};

      for (const pid of profiles) {
        await page.click(`.pgm-profile-btn[data-pid="${pid}"]`);
        await page.waitForTimeout(100);
        const code = await page.locator('.pgm-code-editor').inputValue();
        await compileBtn.click();
        await page.waitForTimeout(180);
        const alertText = (await page.locator('.pgm-compile-alert').textContent())?.trim() || '';
        const step3Text = await page.evaluate(() => {
          const cards = document.querySelectorAll('.pgm-step-card');
          return cards[cards.length - 1]?.innerText || '';
        });
        const passMatch = step3Text.match(/(\d+)\s*\/\s*(\d+)/);
        const passedN = passMatch ? Number(passMatch[1]) : 0;
        const totalN = passMatch ? Number(passMatch[2]) : 0;
        const passRate = totalN > 0 ? passedN / totalN : 0;
        profileResults[pid] = {
          codeHashLen: code.length,
          code,
          alertText,
          passedN,
          totalN,
          passRate: Number(passRate.toFixed(3)),
          hasZeroTokens: /0\s*Tokens/i.test(step3Text),
        };
      }

      const distinctCodes = new Set(profiles.map((p) => profileResults[p].code)).size;
      const allPass80 = profiles.every((p) => profileResults[p].totalN >= 12 && profileResults[p].passRate >= 0.8 && profileResults[p].hasZeroTokens);

      await saveShot(page, 'v4_worldcoder_run_1440_light.png', shots);

      record(
        'worldcoder_run',
        'profiles_distinct_compile_and_heldout_pass',
        distinctCodes === 3 && allPass80,
        {
          distinctCodes,
          profiles: Object.fromEntries(
            profiles.map((p) => [
              p,
              {
                codeLen: profileResults[p].codeHashLen,
                passedN: profileResults[p].passedN,
                totalN: profileResults[p].totalN,
                passRate: profileResults[p].passRate,
                hasZeroTokens: profileResults[p].hasZeroTokens,
                alertText: profileResults[p].alertText,
              },
            ])
          ),
        }
      );

      // 3b. Chaos: while(true){} inside reflexPolicy -> Worker 50ms kill-switch + rollback
      const savedGoodCode = profileResults.corner_switch.code;
      await page.fill('.pgm-code-editor', 'function reflexPolicy(obs) {\n  while (true) {}\n  return "E";\n}');
      const tKill0 = Date.now();
      await compileBtn.click();
      await page.waitForTimeout(260);
      const killElapsedMs = Date.now() - tKill0;
      const wcLoopAlert = (await page.locator('.pgm-compile-alert').textContent())?.trim() || '';
      const wcLoopResp = await page.evaluate(() => 1 + 1);
      const wcLoopRolledBack = (await page.locator('.pgm-code-editor').inputValue()) === savedGoodCode;
      record(
        'worldcoder_run',
        'chaos_while_true_50ms_kill_switch',
        wcLoopResp === 2 && wcLoopRolledBack && killElapsedMs < 2000 && /timeout|killed|50ms|回滚|rolled back/i.test(wcLoopAlert),
        { wcLoopResp, wcLoopRolledBack, killElapsedMs, wcLoopAlert }
      );

      // 3c. CSP/Security: fetch('https://example.com') inside reflexPolicy -> blocked & 0 egress
      const extBefore = telemetry.externalRequests.length;
      await page.fill('.pgm-code-editor', 'function reflexPolicy(obs) {\n  fetch("https://example.com");\n  return "E";\n}');
      await compileBtn.click();
      await page.waitForTimeout(150);
      const wcFetchAlert = (await page.locator('.pgm-compile-alert').textContent())?.trim() || '';
      const wcFetchRolledBack = (await page.locator('.pgm-code-editor').inputValue()) === savedGoodCode;
      const extDelta = telemetry.externalRequests.length - extBefore;
      record(
        'worldcoder_run',
        'security_fetch_blocked_zero_egress',
        extDelta === 0 && wcFetchRolledBack && /Blocked|fetch|拦截/i.test(wcFetchAlert),
        { extDelta, wcFetchRolledBack, wcFetchAlert, externalRequests: telemetry.externalRequests }
      );

      record(
        'worldcoder_run',
        'zero_runtime_errors_and_egress',
        telemetry.externalRequests.length === 0 && telemetry.consoleErrors.length === 0 && telemetry.pageErrors.length === 0 && telemetry.httpErrors.length === 0,
        telemetry
      );
      await ctx.close();
    }

    // 4. Firewall view (#firewall) at 1440x900 and 320x568
    for (const spec of [
      { width: 1440, height: 900, theme: 'light', shot: 'v4_firewall_1440_light.png' },
      { width: 320, height: 568, theme: 'light', shot: 'v4_firewall_320_light.png' },
    ]) {
      const { ctx, page, telemetry } = await createGuardedContext(browser, serverInfo, spec);
      await page.goto(`${serverInfo.baseUrl}#firewall`, { waitUntil: 'networkidle' });
      await page.waitForSelector('#firewall-list .sec-firewall-item', { timeout: 6000 });
      await page.waitForTimeout(200);
      await saveShot(page, spec.shot, shots);

      const fwProbe = await page.evaluate(() => {
        const root = document.getElementById('view-firewall');
        const txt = root ? root.innerText : '';
        const items = root ? root.querySelectorAll('#firewall-list .sec-firewall-item').length : 0;
        return {
          visible: Boolean(root && !root.hidden),
          hasP1: /Code-as-Model/.test(txt),
          hasP2: /Code-as-Asset/.test(txt),
          hasP3: /Memory-as-Code/.test(txt),
          hasP4: /Code-Factory/.test(txt),
          hasBlenderDccBoundary: /Blender/i.test(txt) && /DCC/i.test(txt),
          hasTierATierB: /Tier-A/.test(txt) && /Tier-B/.test(txt) && /DLR/.test(txt) && /15%/.test(txt) && /50%/.test(txt),
          hasHeuristicLearning: /启发式学习|Heuristic Learning/i.test(txt),
          excludedCount: items,
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        };
      });

      record(
        `firewall:${spec.width}x${spec.height}`,
        'taxonomy_redlines_excluded10_no_overflow',
        fwProbe.visible &&
          fwProbe.hasP1 &&
          fwProbe.hasP2 &&
          fwProbe.hasP3 &&
          fwProbe.hasP4 &&
          fwProbe.hasBlenderDccBoundary &&
          fwProbe.hasTierATierB &&
          fwProbe.hasHeuristicLearning &&
          fwProbe.excludedCount === 10 &&
          fwProbe.scrollWidth <= fwProbe.innerWidth + 1 &&
          telemetry.externalRequests.length === 0 &&
          telemetry.consoleErrors.length === 0 &&
          telemetry.pageErrors.length === 0 &&
          telemetry.httpErrors.length === 0,
        { fwProbe, telemetry }
      );
      await ctx.close();
    }
  } finally {
    await browser.close();
    await new Promise((r) => serverInfo.server.close(r));
  }

  const durationMs = Date.now() - startedAt;
  const failures = checks.filter((c) => c.status === 'FAIL');
  const summary = {
    status: failures.length === 0 ? 'PASS' : 'FAIL',
    durationMs,
    total: checks.length,
    passed: checks.length - failures.length,
    failed: failures.length,
    failures,
    screenshots: shots,
    checks,
  };

  if (asJson) console.log(JSON.stringify(summary, null, 2));
  else {
    for (const f of failures) console.log(`FAIL [${f.scope}] ${f.id}:`, f.evidence);
    console.log(`${summary.status}: ${summary.passed}/${summary.total} checks passed (${summary.failed} failed) in ${durationMs}ms`);
  }
  process.exit(failures.length === 0 ? 0 : 1);
}

run().catch((err) => {
  console.error(err);
  process.exit(2);
});
