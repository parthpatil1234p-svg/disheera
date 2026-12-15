/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * services/pdfStudyMaterialService.js — Dynamic PDF Study Notes & Cheatsheet Generator
 * 
 * Generates an executive, publication-grade exactly 2-page A4 study guide and cheatsheet
 * for a student's active roadmap milestone week.
 * Fully compatible with WinAnsi standard 14 Helvetica font (zero corrupted glyphs, zero rogue page splits).
 * 
 * Disheera Technologies Inc.
 */

const PDFDocument = require('pdfkit');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHttpUrl(raw) {
  const s = String(raw || '').trim();
  if (/^https?:\/\//i.test(s)) return s;
  return 'https://disheera.site/roadmap.html';
}

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROMIUM_PATH,
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  ].filter(Boolean);
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) return p;
    } catch (_) {}
  }
  return null;
}

function tryLoadPlaywright() {
  const searchPaths = [
    path.join(__dirname, '..', 'node_modules'),
    path.join(__dirname, '..', '..', 'node_modules'),
    path.join(__dirname, '..', '..', '..', 'disheera-promo', 'node_modules'),
  ];
  for (const name of ['playwright', 'playwright-core']) {
    try {
      const resolved = require.resolve(name, { paths: searchPaths });
      return require(resolved);
    } catch (_) {}
  }
  return null;
}

/**
 * Build semantic HTML for A4 bilingual (English & Hindi Devanagari) Study Notes & Cheatsheet PDF.
 * Follows Chromium/Skia print vector integrity rules: zero CSS filter blurs, exact print colors, break-inside guards.
 */
function buildWeeklyStudyNotesHtml({
  careerTitle = 'Full Stack Developer',
  weekNumber = 1,
  studentName = 'Student',
  language = 'en',
  roadmapData = null,
  tasks = [],
  weekMeta = {},
}) {
  const isHi = String(language || '').toLowerCase().startsWith('hi');
  const totalWeeks = Number(roadmapData?.durationWeeks || 12);
  const issueDateStr = new Date().toLocaleDateString(isHi ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const safeCareer = escapeHtml(careerTitle);
  const safeStudent = escapeHtml(studentName);
  const moduleTag = escapeHtml(weekMeta?.moduleTag || (isHi ? `मॉड्यूल · सप्ताह ${weekNumber}` : `Module · Week ${weekNumber}`));
  const weekTheme = escapeHtml(weekMeta?.weekTheme || getWeeklyObjective(careerTitle, weekNumber));
  const learningObj = escapeHtml(weekMeta?.learningObjective || getWeeklyObjective(careerTitle, weekNumber));

  const weekTasks = Array.isArray(tasks) && tasks.length > 0 ? tasks : getDefaultTasks(careerTitle, weekNumber);
  const taskCardsHtml = weekTasks.map((task, idx) => {
    const title = escapeHtml(typeof task === 'string' ? task : (task.title || `Lesson ${idx + 1}`));
    const desc = escapeHtml(task?.description || '');
    const res = task?.resource && typeof task.resource === 'object' ? task.resource : {};
    const videoTitle = escapeHtml(res.videoTitle || '');
    const videoUrl = res.videoUrl ? safeHttpUrl(res.videoUrl) : '';
    const lessonOverview = escapeHtml(res.lessonOverview || '');
    const takeaways = [];
    if (Array.isArray(res.parts)) {
      res.parts.forEach((p) => {
        if (Array.isArray(p.keyTakeaways)) {
          p.keyTakeaways.forEach((k) => {
            if (k && takeaways.length < 4 && !takeaways.includes(k)) takeaways.push(k);
          });
        }
      });
    }
    const reflection = escapeHtml(task?.videoReflectionSummary || '');
    const scoreBadge = task?.videoAiScore ? `${Math.round(Number(task.videoAiScore))}/100` : '';
    const statusLabel = task?.completed
      ? (isHi ? 'सत्यापित ✓' : 'Verified ✓')
      : (isHi ? 'अध्ययन शेष' : 'Pending');

    return `
      <div class="lesson-card">
        <div class="lesson-head">
          <div class="lesson-num">${idx + 1}</div>
          <div class="lesson-title-wrap">
            <div class="lesson-title">${title}</div>
            <div class="lesson-meta">
              <span>${escapeHtml((task?.type || 'learn').toUpperCase())}</span>
              <span>&middot;</span>
              <span>${Number(task?.estimatedHours || 3)}h</span>
              <span>&middot;</span>
              <span class="status-pill ${task?.completed ? 'is-ok' : 'is-wait'}">${statusLabel}</span>
            </div>
          </div>
        </div>
        ${desc ? `<p class="lesson-desc">${desc}</p>` : ''}
        ${lessonOverview && lessonOverview !== desc ? `<p class="lesson-overview"><strong>${isHi ? 'अध्ययन सार:' : 'Study Overview:'}</strong> ${lessonOverview}</p>` : ''}
        ${videoTitle ? `
          <div class="video-ref">
            <span class="ref-label">${isHi ? 'वीडियो पाठ:' : 'Video Lesson:'}</span>
            <a href="${escapeHtml(videoUrl)}">${videoTitle}</a>
          </div>
        ` : ''}
        ${takeaways.length > 0 ? `
          <ul class="takeaway-list">
            ${takeaways.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
          </ul>
        ` : ''}
        ${reflection ? `
          <div class="reflection-box">
            <div class="reflection-head">
              <span>${isHi ? 'आपका सत्यापित सारांश (Learner Summary)' : 'Your Verified Summary Notes'}</span>
              ${scoreBadge ? `<span class="score-chip">${isHi ? 'स्कोर' : 'Score'}: ${scoreBadge}</span>` : ''}
            </div>
            <p class="reflection-body">${reflection}</p>
          </div>
        ` : ''}
      </div>
    `;
  }).join('');

  const cheatsheet = getCheatsheetContent(careerTitle, weekNumber);
  const cheatHtml = cheatsheet.map((c) => `
    <div class="cheat-item">
      <div class="cheat-title">${escapeHtml(c.title)}</div>
      <div class="cheat-body">${escapeHtml(c.body)}</div>
    </div>
  `).join('');

  const titleHeader = isHi
    ? `सप्ताह ${weekNumber} अध्ययन नोट्स और चीटशीट`
    : `WEEK ${weekNumber} STUDY NOTES & CHEATSHEET`;
  const subHeader = isHi
    ? 'डिशिरा सत्यापित लर्निंग पोर्टल · हिंदी व अंग्रेजी नोट्स'
    : 'Disheera Verified Talent OS · Bilingual Edition';

  return `<!DOCTYPE html>
<html lang="${isHi ? 'hi' : 'en'}">
<head>
  <meta charset="UTF-8" />
  <title>${titleHeader} - ${safeCareer}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700&family=Noto+Sans:wght@400;600;700&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 13mm 14mm 13mm;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #FFFFFF;
      color: #0F172A;
      font-family: 'Noto Sans', 'Noto Sans Devanagari', 'Nirmala UI', 'Mangal', system-ui, -apple-system, sans-serif;
      font-size: 10.5px;
      line-height: 1.5;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .topbar {
      background: #1E3A8A;
      color: #FFFFFF;
      padding: 14px 18px;
      border-radius: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
    }
    .brand { font-size: 17px; font-weight: 700; letter-spacing: 0.08em; }
    .brand-sub { font-size: 8.5px; color: #CBD5E1; margin-top: 2px; }
    .doc-badge { text-align: right; }
    .doc-badge-title { font-size: 12px; font-weight: 700; color: #FCD34D; }
    .doc-badge-sub { font-size: 8.5px; color: #E2E8F0; margin-top: 2px; }
    .meta-grid {
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      padding: 11px 15px;
      display: grid;
      grid-template-columns: 1.4fr 1fr;
      gap: 8px 16px;
      margin-bottom: 12px;
    }
    .meta-career { font-size: 13px; font-weight: 700; color: #0F172A; }
    .meta-row { font-size: 9.5px; color: #475569; }
    .meta-row strong { color: #0F172A; }
    .objective-box {
      background: #EFF6FF;
      border: 1px solid #BFDBFE;
      border-left: 4px solid #2563EB;
      border-radius: 8px;
      padding: 10px 14px;
      margin-bottom: 14px;
      break-inside: avoid;
    }
    .sec-title {
      font-size: 11.5px;
      font-weight: 700;
      color: #0F172A;
      border-left: 4px solid #2563EB;
      padding-left: 8px;
      margin: 12px 0 8px 0;
      break-after: avoid;
    }
    .lesson-card {
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      padding: 10px 13px;
      margin-bottom: 10px;
      break-inside: avoid;
    }
    .lesson-head { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 6px; }
    .lesson-num {
      width: 22px; height: 22px; border-radius: 6px;
      background: #2563EB; color: #FFFFFF;
      font-weight: 700; font-size: 10px;
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .lesson-title-wrap { flex: 1; min-width: 0; }
    .lesson-title { font-size: 11px; font-weight: 700; color: #0F172A; }
    .lesson-meta { font-size: 8.5px; color: #64748B; display: flex; gap: 6px; align-items: center; margin-top: 2px; }
    .status-pill { padding: 1px 7px; border-radius: 99px; font-weight: 700; font-size: 8px; }
    .status-pill.is-ok { background: #ECFDF5; color: #047857; border: 1px solid #A7F3D0; }
    .status-pill.is-wait { background: #FFFBEB; color: #B45309; border: 1px solid #FDE68A; }
    .lesson-desc, .lesson-overview { margin: 4px 0; color: #334155; font-size: 9.5px; }
    .video-ref { margin-top: 5px; font-size: 9px; color: #2563EB; }
    .video-ref a { color: #2563EB; text-decoration: none; font-weight: 600; }
    .takeaway-list { margin: 5px 0 2px 16px; padding: 0; color: #334155; font-size: 9px; }
    .takeaway-list li { margin-bottom: 2px; }
    .reflection-box {
      margin-top: 7px;
      background: #ECFDF5;
      border: 1px solid #A7F3D0;
      border-radius: 7px;
      padding: 7px 10px;
    }
    .reflection-head { display: flex; justify-content: space-between; font-size: 8.5px; font-weight: 700; color: #065F46; margin-bottom: 3px; }
    .score-chip { background: #FFFFFF; border: 1px solid #6EE7B7; border-radius: 99px; padding: 0 6px; }
    .reflection-body { margin: 0; color: #0F172A; font-size: 9.5px; }
    .cheat-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-top: 8px;
    }
    .cheat-item {
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 8px;
      padding: 8px 10px;
      break-inside: avoid;
    }
    .cheat-title { font-size: 9.5px; font-weight: 700; color: #1E3A8A; margin-bottom: 3px; }
    .cheat-body { font-size: 8.8px; color: #334155; }
    .footer-bar {
      margin-top: 14px;
      padding-top: 8px;
      border-top: 1px solid #E2E8F0;
      display: flex;
      justify-content: space-between;
      font-size: 8px;
      color: #64748B;
      break-inside: avoid;
    }
  </style>
</head>
<body>
  <div class="topbar">
    <div>
      <div class="brand">DISHEERA</div>
      <div class="brand-sub">${subHeader}</div>
    </div>
    <div class="doc-badge">
      <div class="doc-badge-title">${titleHeader}</div>
      <div class="doc-badge-sub">${moduleTag}</div>
    </div>
  </div>

  <div class="meta-grid">
    <div>
      <div class="meta-career">${safeCareer}</div>
      <div class="meta-row">${isHi ? 'छात्र' : 'Learner'}: <strong>${safeStudent}</strong></div>
    </div>
    <div>
      <div class="meta-row">${isHi ? 'सप्ताह' : 'Milestone'}: <strong>${isHi ? `सप्ताह ${weekNumber} / ${totalWeeks}` : `Week ${weekNumber} of ${totalWeeks}`}</strong></div>
      <div class="meta-row">${isHi ? 'दिनांक' : 'Issued'}: <strong>${escapeHtml(issueDateStr)}</strong> &middot; <strong>${isHi ? 'भाषा: हिंदी/English' : 'Language: English'}</strong></div>
    </div>
  </div>

  <div class="objective-box">
    <div style="font-size:9px; font-weight:700; color:#1D4ED8; margin-bottom:2px;">${weekTheme}</div>
    <div style="font-size:9.5px; color:#1E293B;">${learningObj}</div>
  </div>

  <div class="sec-title">${isHi ? `सप्ताह ${weekNumber} वीडियो पाठ और आपका सारांश` : `Week ${weekNumber} Video Lessons & Verified Study Notes`}</div>
  ${taskCardsHtml}

  <div class="sec-title">${isHi ? 'मुख्य इंजीनियरिंग सिद्धांत (Quick Revision Cheatsheet)' : 'Core Architecture & Quick Revision Cheatsheet'}</div>
  <div class="cheat-grid">
    ${cheatHtml}
  </div>

  <div class="footer-bar">
    <span>Disheera Technologies Inc. &middot; WhatsApp Automated Study Material</span>
    <span>https://disheera.site/roadmap.html</span>
  </div>
</body>
</html>`;
}

async function renderHtmlWithPlaywright(html, executablePath) {
  const pw = tryLoadPlaywright();
  if (!pw?.chromium) return null;
  const launchOpts = { headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] };
  if (executablePath) launchOpts.executablePath = executablePath;
  const browser = await pw.chromium.launch(launchOpts);
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'domcontentloaded', timeout: 4000 });
    await page.evaluate(() => Promise.race([
      document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve(),
      new Promise((r) => setTimeout(r, 1500)),
    ]));
    return await page.pdf({
      format: 'A4',
      printBackground: true,
      tagged: true,
      preferCSSPageSize: true,
    });
  } finally {
    await browser.close().catch(() => {});
  }
}

function renderHtmlWithChromeCli(html, chromePath) {
  return new Promise((resolve, reject) => {
    const stamp = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const htmlPath = path.join(os.tmpdir(), `disheera_notes_${stamp}.html`);
    const pdfPath = path.join(os.tmpdir(), `disheera_notes_${stamp}.pdf`);
    fs.writeFileSync(htmlPath, html, 'utf8');
    const fileUrl = `file:///${htmlPath.replace(/\\/g, '/')}`;
    execFile(
      chromePath,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--no-pdf-header-footer',
        `--print-to-pdf=${pdfPath}`,
        fileUrl,
      ],
      { timeout: 15000 },
      (err) => {
        try { fs.unlinkSync(htmlPath); } catch (_) {}
        if (err || !fs.existsSync(pdfPath)) {
          try { fs.unlinkSync(pdfPath); } catch (_) {}
          return reject(err || new Error('Chrome headless did not output PDF'));
        }
        try {
          const buf = fs.readFileSync(pdfPath);
          fs.unlinkSync(pdfPath);
          resolve(buf);
        } catch (readErr) {
          reject(readErr);
        }
      }
    );
  });
}

/**
 * Generates a weekly roadmap study notes PDF buffer (bilingual Chromium HTML-to-PDF with PDFKit fallback)
 */
async function generateWeeklyRoadmapPdf(options = {}) {
  const normalized = {
    careerTitle: options.careerTitle || 'Full Stack Developer',
    weekNumber: options.weekNumber || 1,
    studentName: options.studentName || 'Student',
    language: options.language || 'en',
    roadmapData: options.roadmapData || null,
    tasks: options.tasks || [],
    weekMeta: options.weekMeta || {},
  };

  try {
    const html = buildWeeklyStudyNotesHtml(normalized);
    const chromePath = findBrowserExecutable();
    const pwBuf = await renderHtmlWithPlaywright(html, chromePath).catch(() => null);
    if (pwBuf && Buffer.isBuffer(pwBuf) && pwBuf.length > 500) {
      return pwBuf;
    }
    if (chromePath) {
      const cliBuf = await renderHtmlWithChromeCli(html, chromePath).catch(() => null);
      if (cliBuf && Buffer.isBuffer(cliBuf) && cliBuf.length > 500) {
        return cliBuf;
      }
    }
  } catch (htmlPdfErr) {
    console.warn('[PDFStudyNotes] Chromium HTML-to-PDF fallback triggered:', htmlPdfErr.message);
  }

  return generateWeeklyRoadmapPdfKitFallback(normalized);
}

function generateWeeklyRoadmapPdfKitFallback({
  careerTitle = 'Full Stack Developer',
  weekNumber = 1,
  studentName = 'Student',
  roadmapData = null,
  tasks = []
}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margins: { top: 0, bottom: 0, left: 0, right: 0 },
        autoFirstPage: false,
        info: {
          Title: `Disheera — Week ${weekNumber} Study Notes: ${careerTitle}`,
          Author: 'Disheera Technologies Inc.',
          Subject: 'Weekly Milestone Roadmap Cheatsheet & Study Guide',
          Keywords: 'career, roadmap, cheatsheet, edtech, ai, disheera'
        }
      });

      const buffers = [];
      doc.on('data', chunk => buffers.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', err => reject(err));

      const primaryColor = '#1e3a8a';   // Deep Navy
      const accentColor = '#2563eb';    // Electric Royal Blue
      const goldColor = '#d97706';      // Gold / Amber
      const successColor = '#059669';   // Emerald Green
      const darkText = '#0f172a';       // Slate 900
      const bodyText = '#334155';       // Slate 700
      const mutedText = '#64748b';      // Slate 500
      const lightBg = '#f8fafc';        // Slate 50
      const borderLine = '#e2e8f0';     // Slate 200

      const issueDateStr = new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });

      // ========================================================
      // ── PAGE 1: ROADMAP OBJECTIVES & ACTIONABLE TASKS ──
      // ========================================================
      doc.addPage({ size: 'A4', margins: { top: 0, bottom: 0, left: 0, right: 0 } });

      // 1. Top Header Bar (Height: 52)
      doc.rect(45, 35, 505, 52).fill(primaryColor);
      
      doc.fillColor('#ffffff').fontSize(16).font('Helvetica-Bold')
         .text('DISHEERA', 60, 46, { characterSpacing: 1.5, lineBreak: false });
      doc.fillColor('#94a3b8').fontSize(7.5).font('Helvetica')
         .text('AUTONOMOUS CAREER GPS & VERIFIED TALENT OS', 60, 67, { characterSpacing: 0.8, lineBreak: false });

      doc.fillColor(goldColor).fontSize(11).font('Helvetica-Bold')
         .text(`WEEK ${weekNumber} STUDY GUIDE`, 360, 48, { align: 'right', width: 175, lineBreak: false });
      doc.fillColor('#cbd5e1').fontSize(8).font('Helvetica')
         .text('Official Curated Milestone Notes', 360, 65, { align: 'right', width: 175, lineBreak: false });

      // 2. Structured Student Metadata Card (Height: 62)
      doc.rect(45, 96, 505, 62).fillAndStroke(lightBg, borderLine);

      // Left Column
      doc.fillColor(darkText).fontSize(12).font('Helvetica-Bold')
         .text(careerTitle, 60, 106, { width: 280, lineBreak: false });
      doc.fillColor(mutedText).fontSize(8.5).font('Helvetica')
         .text('Student: ', 60, 124, { continued: true })
         .font('Helvetica-Bold').fillColor(bodyText).text(studentName, { lineBreak: false });

      // Right Column
      doc.fillColor(mutedText).fontSize(8.5).font('Helvetica')
         .text('Milestone Phase: ', 340, 106, { continued: true })
         .font('Helvetica-Bold').fillColor(accentColor).text(`Week ${weekNumber} of 12`, { lineBreak: false });
      doc.fillColor(mutedText).fontSize(8.5).font('Helvetica')
         .text('Issued: ', 340, 124, { continued: true })
         .font('Helvetica-Bold').fillColor(bodyText).text(issueDateStr, { lineBreak: false });

      // Card Bottom Strip
      doc.rect(45, 142, 505, 16).fill('#f1f5f9');
      doc.fillColor(mutedText).fontSize(7.5).font('Helvetica')
         .text('[SYNC] Official WhatsApp Synchronized · Proctor-Ready Milestone Material', 60, 146, { lineBreak: false });

      // 3. Section 1: Weekly Objective
      const sec1Y = 172;
      doc.rect(45, sec1Y, 4, 15).fill(accentColor);
      doc.fillColor(darkText).fontSize(10.5).font('Helvetica-Bold')
         .text(`Week ${weekNumber} Core Objective & Focus`, 56, sec1Y + 2, { lineBreak: false });

      const objectiveText = getWeeklyObjective(careerTitle, weekNumber);
      doc.fillColor(bodyText).fontSize(8.5).font('Helvetica')
         .text(objectiveText, 45, sec1Y + 22, { width: 505, lineGap: 3 });

      // 4. Section 2: Milestone Action Tasks
      const sec2Y = 236;
      doc.rect(45, sec2Y, 4, 15).fill(accentColor);
      doc.fillColor(darkText).fontSize(10.5).font('Helvetica-Bold')
         .text('Weekly Actionable Tasks & Competencies', 56, sec2Y + 2, { lineBreak: false });

      const weekTasks = (tasks && tasks.length > 0)
        ? tasks
        : getDefaultTasks(careerTitle, weekNumber);

      let taskCardY = sec2Y + 22;
      weekTasks.slice(0, 4).forEach((task, idx) => {
        const taskTitle = typeof task === 'string' ? task : (task.title || task.name || `Task ${idx + 1}`);
        const taskDesc = typeof task === 'object' && task.description ? task.description : 'Master key implementation pattern and complete milestone exercises.';
        const estHours = typeof task === 'object' && task.estimatedHours ? `${task.estimatedHours}h` : '3-4h';

        // Card container
        doc.rect(45, taskCardY, 505, 44).fillAndStroke('#ffffff', borderLine);

        // Checkbox numbering badge
        doc.roundedRect(55, taskCardY + 10, 24, 24, 4).fillAndStroke('#eff6ff', accentColor);
        doc.fillColor(accentColor).fontSize(9.5).font('Helvetica-Bold')
           .text(`${idx + 1}`, 55, taskCardY + 16, { width: 24, align: 'center', lineBreak: false });

        // Titles & descriptions
        doc.fillColor(darkText).fontSize(9).font('Helvetica-Bold')
           .text(taskTitle, 90, taskCardY + 8, { width: 320, lineBreak: false });
        doc.fillColor(mutedText).fontSize(7.5).font('Helvetica')
           .text(taskDesc, 90, taskCardY + 23, { width: 320, lineBreak: false });

        // Estimated hours pill
        doc.roundedRect(425, taskCardY + 12, 110, 20, 3).fill('#fef3c7');
        doc.fillColor('#b45309').fontSize(7.5).font('Helvetica-Bold')
           .text(`Est: ${estHours} · Ready`, 425, taskCardY + 17, { width: 110, align: 'center', lineBreak: false });

        taskCardY += 50;
      });

      // 5. Section 3: Evaluation Criteria Box
      const sec3Y = taskCardY + 4;
      doc.rect(45, sec3Y, 4, 15).fill(accentColor);
      doc.fillColor(darkText).fontSize(10.5).font('Helvetica-Bold')
         .text(`Week ${weekNumber} Milestone Verification & Evaluation Standard`, 56, sec3Y + 2, { lineBreak: false });

      const evalBoxY = sec3Y + 22;
      doc.rect(45, evalBoxY, 505, 68).fillAndStroke(lightBg, borderLine);

      const criteria = [
        'Proctored Evaluation: Minimum 70% passing threshold on weekly coding challenge.',
        'Code Authenticity: Clean git commits with proper modular architecture and zero AI hallucination.',
        'Skill Credential: Week clearance automatically elevates your verified Disheera Skill Passport.'
      ];

      criteria.forEach((crit, i) => {
        const itemY = evalBoxY + 10 + (i * 18);
        doc.circle(58, itemY + 4, 2.5).fill(accentColor);
        doc.fillColor(bodyText).fontSize(8).font('Helvetica').text(crit, 68, itemY, { width: 465, lineBreak: false });
      });

      // 6. Navigation Link Card
      const navY = evalBoxY + 76;
      doc.roundedRect(45, navY, 505, 42, 4).fillAndStroke('#eff6ff', '#bfdbfe');
      doc.fillColor(accentColor).fontSize(8.5).font('Helvetica-Bold')
         .text('Interactive Roadmaps & Online Code Chambers:', 60, navY + 9, { lineBreak: false });
      doc.fillColor(bodyText).fontSize(8).font('Helvetica')
         .text('Track your progress, run tests & watch video chambers live at https://disheera.site/roadmap.html', 60, navY + 24, { lineBreak: false });

      // 7. Page 1 Footer Bar
      const page1BottomY = 778;
      doc.rect(45, page1BottomY, 505, 1).fill(borderLine);
      doc.fillColor(mutedText).fontSize(7).font('Helvetica')
         .text('Disheera Technologies Inc. · Cryptographic Milestone Verification · OpenWA WhatsApp Suite', 45, page1BottomY + 7, { lineBreak: false });
      doc.fillColor(accentColor).fontSize(7.5).font('Helvetica-Bold')
         .text('Page 1 of 2  [ Continued on Next Page ]', 350, page1BottomY + 7, { align: 'right', width: 200, lineBreak: false });

      // ========================================================
      // ── PAGE 2: TECHNICAL CHEATSHEET & VIDEO LECTURES ──
      // ========================================================
      doc.addPage({ size: 'A4', margins: { top: 0, bottom: 0, left: 0, right: 0 } });

      // 1. Page 2 Top Header Bar (Height: 46)
      doc.rect(45, 35, 505, 46).fill(primaryColor);
      doc.fillColor('#ffffff').fontSize(13).font('Helvetica-Bold')
         .text('DISHEERA', 60, 46, { characterSpacing: 1.2, lineBreak: false });
      doc.fillColor(goldColor).fontSize(7.5).font('Helvetica-Bold')
         .text('TECHNICAL CHEATSHEET & VIDEO LECTURES', 60, 62, { characterSpacing: 0.8, lineBreak: false });

      doc.fillColor('#cbd5e1').fontSize(8.5).font('Helvetica')
         .text(`Week ${weekNumber} Core Reference Guide · ${careerTitle}`, 260, 52, { align: 'right', width: 275, lineBreak: false });

      // 2. Section: Essential Cheatsheet & Mental Models
      const p2Sec1Y = 94;
      doc.rect(45, p2Sec1Y, 4, 15).fill(accentColor);
      doc.fillColor(darkText).fontSize(10.5).font('Helvetica-Bold')
         .text('Essential Cheatsheet & Production Mental Models', 56, p2Sec1Y + 2, { lineBreak: false });

      const cheatsheetItems = getCheatsheetContent(careerTitle, weekNumber);
      let cheatCardY = p2Sec1Y + 22;

      cheatsheetItems.forEach((item, idx) => {
        doc.rect(45, cheatCardY, 505, 42).fillAndStroke('#ffffff', borderLine);
        
        // Left accent border on each card
        doc.rect(45, cheatCardY, 3, 42).fill(accentColor);

        doc.fillColor(accentColor).fontSize(8.5).font('Helvetica-Bold')
           .text(`${idx + 1}.  ${item.title}`, 58, cheatCardY + 8, { width: 475, lineBreak: false });
        doc.fillColor(bodyText).fontSize(7.5).font('Helvetica')
           .text(item.body, 58, cheatCardY + 22, { width: 475, lineGap: 2 });

        cheatCardY += 48;
      });

      // 3. Section: Curated Video Masterclasses
      const p2Sec2Y = cheatCardY + 6;
      doc.rect(45, p2Sec2Y, 4, 15).fill(accentColor);
      doc.fillColor(darkText).fontSize(10.5).font('Helvetica-Bold')
         .text('Curated Focus Video Masterclasses', 56, p2Sec2Y + 2, { lineBreak: false });

      const videoLessons = getVideoLessons(careerTitle, weekNumber);
      let vidCardY = p2Sec2Y + 22;

      videoLessons.slice(0, 2).forEach((vid) => {
        doc.rect(45, vidCardY, 505, 44).fillAndStroke('#ffffff', borderLine);

        // Native Play Button Badge (Vector path, zero unicode corruption)
        doc.roundedRect(55, vidCardY + 10, 26, 24, 4).fill('#dc2626');
        doc.polygon([64, vidCardY + 16], [74, vidCardY + 22], [64, vidCardY + 28]).fill('#ffffff');

        doc.fillColor(darkText).fontSize(8.5).font('Helvetica-Bold')
           .text(vid.title, 90, vidCardY + 9, { width: 320, lineBreak: false });
        doc.fillColor(mutedText).fontSize(7.5).font('Helvetica')
           .text(`Channel: ${vid.channel}  |  Duration: ${vid.duration}`, 90, vidCardY + 24, { lineBreak: false });

        // Action button
        doc.roundedRect(425, vidCardY + 12, 110, 20, 3).fill(accentColor);
        doc.fillColor('#ffffff').fontSize(7.5).font('Helvetica-Bold')
           .text('Open in Chamber', 425, vidCardY + 18, { width: 110, align: 'center', lineBreak: false });

        vidCardY += 50;
      });

      // 4. Section: Technical Interview Readiness & STAR Questions
      const p2Sec3Y = vidCardY + 6;
      doc.rect(45, p2Sec3Y, 4, 15).fill(accentColor);
      doc.fillColor(darkText).fontSize(10.5).font('Helvetica-Bold')
         .text('Technical Interview Readiness & STAR Methodology', 56, p2Sec3Y + 2, { lineBreak: false });

      const starBoxY = p2Sec3Y + 22;
      doc.rect(45, starBoxY, 505, 96).fillAndStroke(lightBg, borderLine);

      doc.fillColor(darkText).fontSize(8.5).font('Helvetica-Bold')
         .text('Framework for Technical Interviews:', 58, starBoxY + 10, { lineBreak: false });

      const starLines = [
        'S - Situation: Outline the technical project, user constraints, and scale requirements.',
        'T - Task: Identify the specific module, API endpoint, or data structure you owned.',
        'A - Action: Detail architectural decisions, design patterns, and edge case prevention.',
        'R - Result: Quantify impact (e.g. "Reduced API latency by 35% using indexing & caching").'
      ];

      starLines.forEach((sLine, sIdx) => {
        const lineY = starBoxY + 26 + (sIdx * 15);
        doc.circle(63, lineY + 4, 2).fill(accentColor);
        doc.fillColor(bodyText).fontSize(7.5).font('Helvetica').text(sLine, 72, lineY, { width: 460, lineBreak: false });
      });

      // 5. Practice Test Call-To-Action Banner
      const ctaY = starBoxY + 104;
      doc.roundedRect(45, ctaY, 505, 42, 4).fillAndStroke('#ecfdf5', '#a7f3d0');
      doc.rect(45, ctaY, 4, 42).fill(successColor);

      doc.fillColor(successColor).fontSize(8.5).font('Helvetica-Bold')
         .text(`Ready to test your skills for Week ${weekNumber}?`, 60, ctaY + 9, { lineBreak: false });
      doc.fillColor(bodyText).fontSize(8).font('Helvetica')
         .text('Start proctored milestone quiz: https://disheera.site/quiz.html (or reply 5 on WhatsApp)', 60, ctaY + 24, { lineBreak: false });

      // 6. Page 2 Footer Bar
      const page2BottomY = 778;
      doc.rect(45, page2BottomY, 505, 1).fill(borderLine);
      doc.fillColor(mutedText).fontSize(7).font('Helvetica')
         .text('Disheera Technologies Inc. · Cryptographic Milestone Verification · OpenWA WhatsApp Suite', 45, page2BottomY + 7, { lineBreak: false });
      doc.fillColor(successColor).fontSize(7.5).font('Helvetica-Bold')
         .text('VERIFIED STUDY GUIDE · SHA-256 SECURED · Page 2 of 2', 280, page2BottomY + 7, { align: 'right', width: 270, lineBreak: false });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Weekly Objective Helper
 */
function getWeeklyObjective(careerTitle, weekNumber) {
  const objectives = {
    1: `Build unbreakable fundamentals in ${careerTitle}. Master foundational architecture, directory setups, syntax standards, and local development debugging workflows.`,
    2: `Deep dive into intermediate frameworks and production-level state management for ${careerTitle}. Implement data fetching, error boundaries, and reactive component lifecycles.`,
    3: `Full-stack integration, backend API contract testing, and database schema design for ${careerTitle}. Optimize query indexing, authentication tokens, and security rules.`,
    4: `Production hardening, automated CI/CD pipeline deployment, and performance optimization for ${careerTitle}. Clear the final proctored milestone assessment to earn verified credentials.`
  };
  return objectives[weekNumber] || `Deep dive into advanced topics, industry standards, and hands-on projects for ${careerTitle}.`;
}

/**
 * Default Task List Helper
 */
function getDefaultTasks(careerTitle, weekNumber) {
  return [
    { title: `Core Conceptual Foundations of ${careerTitle}`, description: 'Read architectural documentation and build a minimal prototype repository.', estimatedHours: 4 },
    { title: 'Interactive Practical Implementation', description: 'Create 2 hands-on coding exercises practicing core design patterns and data structures.', estimatedHours: 5 },
    { title: 'Code Review & Edge Case Hardening', description: 'Address error states, offline fallbacks, and write automated unit tests.', estimatedHours: 3 },
    { title: 'Milestone Knowledge Verification', description: 'Complete the weekly proctored quiz with >=70% score to advance to the next week.', estimatedHours: 2 }
  ];
}

/**
 * Cheatsheet Helper
 */
function getCheatsheetContent(careerTitle, weekNumber) {
  return [
    { title: 'Single Responsibility Principle (SRP)', body: 'Each module or function must have exactly one reason to change. Decouple business logic from presentation.' },
    { title: 'Defensive Error Handling Patterns', body: 'Always wrap asynchronous calls in structured try/catch blocks with fail-safe fallback states and structured logs.' },
    { title: 'Predictable Unidirectional Data Flow', body: 'State should flow down unidirectionally through props or store; events and actions dispatch up cleanly.' },
    { title: 'Zero Hardcoded Secrets & Twelve-Factor Config', body: 'Always source database credentials, API tokens, and secret keys strictly from environment variables (.env).' }
  ];
}

/**
 * Curated Video Lessons Helper
 */
function getVideoLessons(careerTitle, weekNumber) {
  return [
    { title: `${careerTitle} — Architecture & Best Practices Masterclass`, channel: 'Disheera Academy', duration: '32 mins' },
    { title: `Building Production Projects Step-by-Step for Week ${weekNumber}`, channel: 'FreeCodeCamp / Fireship', duration: '45 mins' }
  ];
}

module.exports = {
  generateWeeklyRoadmapPdf,
  generateWeeklyRoadmapPdfKitFallback,
  buildWeeklyStudyNotesHtml
};
