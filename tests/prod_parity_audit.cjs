/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { chromium } = createRequire('c:/Users/PARTH/OneDrive/Documents/hackethon/Hack 2 ignite/CareerPath AI/disheera-promo/package.json')('playwright');

const OUT_DIR = path.resolve(__dirname, 'prod-evidence');
fs.mkdirSync(OUT_DIR, { recursive: true });

async function auditRoute(page, url, viewport) {
  await page.setViewportSize(viewport);
  const consoleErrors = [];
  const onConsole = (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  };
  page.on('console', onConsole);

  await page.goto(url, { waitUntil: 'networkidle', timeout: 25000 }).catch(() => {});
  await page.waitForTimeout(350);

  const metrics = await page.evaluate(() => {
    const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
    const h1 = document.querySelector('h1');
    const brokenImages = Array.from(document.querySelectorAll('img')).filter(
      (img) => !img.complete || img.naturalWidth === 0
    ).length;
    const totalImages = document.querySelectorAll('img').length;
    return {
      overflow,
      h1Text: h1 ? h1.innerText.trim().slice(0, 60) : '',
      brokenImages,
      totalImages,
      bodyBg: getComputedStyle(document.body).backgroundColor,
    };
  });

  page.off('console', onConsole);
  return { ...metrics, consoleErrorsCount: consoleErrors.length, consoleErrors };
}

(async () => {
  // Wait for :5000, :5500, :5501 to be ready
  for (let i = 0; i < 15; i++) {
    try {
      const [h, c, a] = await Promise.all([
        fetch('http://localhost:5000/health'),
        fetch('http://localhost:5500/'),
        fetch('http://localhost:5501/login.html'),
      ]);
      if (h.ok && c.ok && a.ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 800));
  }

  const healthJson = await fetch('http://localhost:5000/health').then((r) => r.json());
  const browser = await chromium.launch({ headless: true });

  // 1. Audit Client Portal (:5500)
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();

  const clientRoutes = [
    ['home', '/'],
    ['login', '/login'],
    ['register', '/register'],
    ['reset-password', '/reset-password'],
    ['tpo-login', '/tpo-login'],
    ['verify', '/verify'],
    ['dashboard', '/dashboard'],
    ['assessment', '/assessment'],
    ['recommendations', '/recommendations'],
    ['roadmap', '/roadmap?track=fullstack'],
    ['roadmap-ai', '/roadmap?track=ai_data'],
    ['quiz', '/quiz'],
    ['passport', '/passport'],
    ['resume-builder', '/resume-builder'],
    ['jobs', '/jobs'],
    ['checkout', '/razorpay-checkout'],
    ['recruiter-dashboard', '/recruiter-dashboard'],
    ['tpo-dashboard', '/tpo-dashboard'],
    ['privacy', '/privacy'],
    ['terms', '/terms'],
    ['security', '/security'],
    ['support', '/support'],
  ];

  const routeResults = [];
  for (const [slug, p] of clientRoutes) {
    const d = await auditRoute(page, `http://localhost:5500${p}`, { width: 1440, height: 900 });
    const m = await auditRoute(page, `http://localhost:5500${p}`, { width: 390, height: 844 });
    routeResults.push({ slug, route: p, desktop: d, mobile: m });
    if (['home', 'dashboard', 'tpo-dashboard'].includes(slug)) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`http://localhost:5500${p}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(OUT_DIR, `prod_${slug}.png`) });
    } else {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`http://localhost:5500${p}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(OUT_DIR, `inspect_${slug}.png`) });
    }
  }

  // Strict Admin Isolation Verification: /admin on :5500 MUST return 404 Route Not Found
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:5500/admin', { waitUntil: 'networkidle' });
  const adminIsolatedOnClient = /Route Not Found/i.test(await page.innerText('main'));

  // Interactive Logic & Modal Verification on :5500
  await page.evaluate(() => localStorage.removeItem('disheera_prod_cache_v1'));

  await page.goto('http://localhost:5500/quiz', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Complete & Stamp Quiz/i }).click();
  await page.waitForTimeout(200);
  await page.keyboard.press('Escape');

  await page.goto('http://localhost:5500/dashboard', { waitUntil: 'networkidle' });
  const dashText = await page.innerText('main');
  const quizSyncPassed = /Quiz \(95%\)/.test(dashText);

  await page.getByRole('button', { name: /Upgrade Pro|Pro \(/i }).click();
  await page.waitForTimeout(200);
  const subModalVisible = /Pro Career Accelerator|Coupon|Razorpay/i.test(await page.innerText('body'));
  await page.keyboard.press('Escape');

  await page.goto('http://localhost:5500/roadmap', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /WhatsApp Notes/i }).click();
  await page.waitForTimeout(200);
  const waModalVisible = /Send Week .* Study Notes to WhatsApp/i.test(await page.innerText('body'));
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Quiz', exact: true }).nth(2).click();
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: /Submit Weekly Quiz & Unlock Next Sprint/i }).click();
  await page.waitForTimeout(200);
  const roadmapText = await page.innerText('main');
  const sprintUnlockPassed = /WEEK 03[\s\S]*COMPLETED/.test(roadmapText) && /WEEK 04[\s\S]*ACTIVE/.test(roadmapText);

  await page.goto('http://localhost:5500/recruiter-dashboard', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /\+ Post Job Opening/i }).click();
  await page.waitForTimeout(200);
  await page.getByLabel('Role title').fill('Principal Cloud Engineer (Prod Verified)');
  await page.getByRole('button', { name: /Publish to Market Radar/i }).click();
  await page.waitForTimeout(200);
  await page.goto('http://localhost:5500/jobs', { waitUntil: 'networkidle' });
  const recruiterPostPassed = (await page.innerText('main')).includes('Principal Cloud Engineer (Prod Verified)');

  await page.goto('http://localhost:5500/tpo-dashboard', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Export IQAC NAAC Report \(PDF/i }).click();
  await page.waitForTimeout(200);
  const tpoNaacModalPassed = /NAAC_GHRCEM_C41234_2026\.csv/i.test(await page.innerText('body'));
  await page.keyboard.press('Escape');

  // Role Restriction Security Verification: Authenticated non-tester Student blocked from /recruiter-dashboard
  await page.evaluate(() => {
    localStorage.setItem('careerpath_token', 'fake-student-jwt');
    localStorage.setItem('careerpath_user', JSON.stringify({ id: 'stu-1', name: 'Student User', email: 'student@ghrcem.edu', role: 'student' }));
  });
  await page.goto('http://localhost:5500/recruiter-dashboard', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  const studentBlockedFromRecruiter =
    page.url().includes('/dashboard') && /Student accounts cannot access the company recruiter portal/i.test(await page.innerText('main'));

  // Tester Super-Account Cross-Portal Access Verification
  await page.evaluate(() => {
    localStorage.setItem('careerpath_user', JSON.stringify({ id: 'tester-1', name: 'Disheera Tester', email: 'tester@disheera.site', role: 'student' }));
  });
  await page.goto('http://localhost:5500/recruiter-dashboard', { waitUntil: 'networkidle' });
  await page.waitForTimeout(250);
  const testerCanAccessRecruiter = /Recruiter Candidate Radar/i.test(await page.innerText('main'));
  await page.evaluate(() => {
    localStorage.removeItem('careerpath_token');
    localStorage.removeItem('careerpath_user');
  });

  // 21st.dev Fix-the-Bug Code Chamber + 3-Strike Anti-Cheat Verification on /quiz
  await page.goto('http://localhost:5500/quiz', { waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: /Fix-the-Bug Code Chamber/i }).click();
  await page.waitForTimeout(200);
  const codeChamberVisible = /CRASH LOG/i.test(await page.innerText('main'));
  await page.getByRole('tab', { name: /Proctored Micro-Quiz/i }).click();
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: /Simulate Anti-Cheat Tab Lock Overlay/i }).click();
  await page.waitForTimeout(150);
  const strike1Visible = /Tab Focus Violation Detected \(Strike 1\/3\)/i.test(await page.innerText('body'));
  await page.keyboard.press('Escape');

  await ctx.close();

  // 2. Audit Separate Admin Portal (:5501)
  const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const adminPage = await adminCtx.newPage();
  const adminLoginDesktop = await auditRoute(adminPage, 'http://localhost:5501/login.html', { width: 1440, height: 900 });
  const adminLoginMobile = await auditRoute(adminPage, 'http://localhost:5501/login.html', { width: 390, height: 844 });
  await adminPage.setViewportSize({ width: 1440, height: 900 });
  await adminPage.goto('http://localhost:5501/login.html', { waitUntil: 'networkidle' });
  await adminPage.screenshot({ path: path.join(OUT_DIR, 'prod_admin_login.png') });
  const adminHtmlModalsCount = (fs.readFileSync(path.resolve(__dirname, '..', 'admin-client', 'index.html'), 'utf8').match(/class="modal-overlay"/g) || []).length;
  await adminCtx.close();

  await browser.close();

  const summary = {
    backendHealthy: healthJson?.status === 'healthy',
    clientRoutesTested: routeResults.length,
    clientOverflowErrors: routeResults.filter((r) => r.desktop.overflow || r.mobile.overflow).length,
    clientBrokenImages: routeResults.reduce((a, r) => a + r.desktop.brokenImages + r.mobile.brokenImages, 0),
    clientConsoleErrors: routeResults.reduce((a, r) => a + r.desktop.consoleErrorsCount, 0),
    adminIsolatedOnClient,
    featuresVerified: {
      quizSyncPassed,
      subModalVisible,
      waModalVisible,
      sprintUnlockPassed,
      recruiterPostPassed,
      tpoNaacModalPassed,
      studentBlockedFromRecruiter,
      testerCanAccessRecruiter,
      codeChamberVisible,
      strike1Visible,
    },
    adminPortal: {
      loginDesktop: adminLoginDesktop,
      loginMobile: adminLoginMobile,
      modalsPresentInIndex: adminHtmlModalsCount,
    },
  };

  fs.writeFileSync(path.join(OUT_DIR, 'prod_audit_results.json'), JSON.stringify(summary, null, 2), 'utf8');
  console.log('PROD_AUDIT_SUMMARY:', JSON.stringify(summary, null, 2));
})();
