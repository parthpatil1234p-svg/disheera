/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { chromium } = createRequire('c:/Users/PARTH/OneDrive/Documents/hackethon/Hack 2 ignite/CareerPath AI/disheera-promo/package.json')('playwright');

const BASE_URL = 'http://localhost:5500';
const OUT_DIR = path.resolve(__dirname, 'client-after');
fs.mkdirSync(OUT_DIR, { recursive: true });

const ROUTES = [
  'index.html',
  'login.html',
  'register.html',
  'reset-password.html',
  'tpo-login.html',
  'tpo-dashboard.html',
  'dashboard.html',
  'assessment.html',
  'quiz.html',
  'recommendations.html',
  'roadmap.html',
  'passport.html',
  'resume-builder.html',
  'jobs.html',
  'recruiter-dashboard.html',
  'razorpay-checkout.html',
  'verify.html',
  'privacy.html',
  'terms.html',
  'security.html',
  'support.html',
  '404.html',
];

async function checkRoute(browser, file, viewport, saveShot) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await page.goto(`${BASE_URL}/${file}`, { waitUntil: 'networkidle', timeout: 25000 }).catch(() => {});
  await page.waitForTimeout(450);

  const metrics = await page.evaluate(() => {
    const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
    const scrollW = document.documentElement.scrollWidth;
    const innerW = window.innerWidth;
    const brokenImages = Array.from(document.querySelectorAll('img')).filter(
      (img) => !img.complete || img.naturalWidth === 0
    ).length;
    const hasVuiCss = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some((l) =>
      (l.getAttribute('href') || '').includes('vui-light-upgrade.css')
    );
    const hasVuiDock = Boolean(document.getElementById('vui-role-dock'));
    const bodyBg = getComputedStyle(document.body).backgroundColor;
    const title = document.title;
    return { overflow, scrollW, innerW, brokenImages, hasVuiCss, hasVuiDock, bodyBg, title };
  });

  if (saveShot) {
    const slug = file.replace('.html', '');
    await page.screenshot({ path: path.join(OUT_DIR, `${slug}.png`), fullPage: false }).catch(() => {});
  }

  const finalUrl = page.url();
  if (finalUrl.startsWith('chrome-error://')) {
    consoleErrors.push(`Navigation failed: ${finalUrl}`);
  }
  await ctx.close();
  return { file, viewport: `${viewport.width}x${viewport.height}`, finalUrl, consoleErrors, pageErrors, ...metrics };
}

async function testInteractiveFlows(browser) {
  const results = [];

  // 1. TPO Login tab switching (Light-Theme tab switch verification)
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/tpo-login.html`, { waitUntil: 'networkidle' });
    await page.click('#tabBtnRegister');
    await page.waitForTimeout(150);
    const regVisible = await page.evaluate(() => !document.getElementById('viewRegister').classList.contains('hidden'));
    await page.click('#tabBtnLogin');
    await page.waitForTimeout(150);
    const loginVisible = await page.evaluate(() => !document.getElementById('viewLogin').classList.contains('hidden'));
    results.push({ test: 'tpo-login tabs', pass: regVisible && loginVisible, detail: `regVisible=${regVisible}, loginVisible=${loginVisible}` });
    await ctx.close();
  }

  // 2. Quiz 94-skill chip load + Code Chamber tab switch
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/quiz.html`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    const skillCount = await page.locator('#skillSelectorTabs button, #skillSelectorTabs .skill-tab-btn').count();
    let chamberOk = false;
    if (await page.locator('#btnModeCodeChamber').count()) {
      await page.click('#btnModeCodeChamber');
      await page.waitForTimeout(200);
      chamberOk = await page.evaluate(() => {
        const panel = document.getElementById('codeChamberWrapper') || document.getElementById('codeChamberScreen');
        return panel ? !panel.classList.contains('d-none') : document.getElementById('btnModeCodeChamber').classList.contains('active');
      });
    }
    results.push({ test: 'quiz skills + code chamber', pass: skillCount >= 80 && chamberOk, detail: `skillCount=${skillCount}, chamberOk=${chamberOk}` });
    await ctx.close();
  }

  // 3. Jobs page connectivity (no error banner)
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/jobs.html`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const alertText = await page.evaluate(() => {
      const box = document.getElementById('jobAlertContainer');
      return box ? box.innerText.trim() : '';
    });
    const noConnError = !alertText.toLowerCase().includes('unable to connect');
    results.push({ test: 'jobs page API connection', pass: noConnError, detail: `alert="${alertText}"` });
    await ctx.close();
  }

  // 4. Student role guard on recruiter-dashboard.html
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      localStorage.setItem('careerpath_token', 'fake-student-jwt');
      localStorage.setItem('careerpath_user', JSON.stringify({ id: 'u1', name: 'Student User', role: 'student' }));
    });
    await page.goto(`${BASE_URL}/recruiter-dashboard.html`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    const redirected = page.url().includes('dashboard') || page.url().includes('login');
    results.push({ test: 'student->recruiter guard', pass: redirected, detail: `landed=${page.url()}` });
    await ctx.close();
  }

  return results;
}

(async () => {
  const browser = await chromium.launch();
  const report = { desktop: [], mobile: [], interactive: [] };

  for (const file of ROUTES) {
    const d = await checkRoute(browser, file, { width: 1440, height: 900 }, true);
    report.desktop.push(d);
    const m = await checkRoute(browser, file, { width: 390, height: 844 }, false);
    report.mobile.push(m);
    const dStatus = !d.overflow && d.brokenImages === 0 && d.consoleErrors.length === 0 && d.pageErrors.length === 0 ? 'PASS' : 'FAIL';
    const mStatus = !m.overflow && m.brokenImages === 0 && m.consoleErrors.length === 0 && m.pageErrors.length === 0 ? 'PASS' : 'FAIL';
    console.log(`[${dStatus}|${mStatus}] ${file.padEnd(24)} url=${d.finalUrl.replace(BASE_URL,'')} errs=${d.consoleErrors.length}/${m.consoleErrors.length} ovf=${d.overflow}/${m.overflow} imgBroken=${d.brokenImages} vuiCss=${d.hasVuiCss} dock=${d.hasVuiDock}`);
    if (d.consoleErrors.length) console.log('   Desktop Err:', d.consoleErrors[0].slice(0, 140));
    if (m.overflow) console.log(`   Mobile Overflow: scrollW=${m.scrollW} > innerW=${m.innerW}`);
  }

  report.interactive = await testInteractiveFlows(browser);
  console.log('\n=== INTERACTIVE CHECKS ===');
  for (const r of report.interactive) {
    console.log(`[${r.pass ? 'PASS' : 'FAIL'}] ${r.test}: ${r.detail}`);
  }

  fs.writeFileSync(path.join(OUT_DIR, 'audit-report.json'), JSON.stringify(report, null, 2));
  await browser.close();
})();
