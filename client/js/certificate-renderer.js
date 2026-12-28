/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * certificate-renderer.js — Official Approved 16:9 Disheera Certificate Renderer & PDF Printer
 *
 * Usage:
 *   window.DisheeraCert.openPrintPreview({
 *     certificateId: 'DSH-FSD-2026-A1B2C3',
 *     studentName: 'Parth Patil',
 *     courseTitle: 'Full-Stack Developer',
 *     group: 'ENGINEERING',
 *     grade: 'DISTINCTION',
 *     score: 94,
 *     issuedDate: 'DECEMBER 28, 2026',
 *     accent: '#2563EB',
 *     signatureUrl: 'assets/founder-signature.png', // optional
 *   });
 */
(function () {
  'use strict';

  const GROUP_ACCENT = {
    'front-end-developer': { group: 'ENGINEERING', accent: '#2563EB' },
    'full-stack-developer': { group: 'ENGINEERING', accent: '#2563EB' },
    'backend-engineer': { group: 'ENGINEERING', accent: '#2563EB' },
    'mobile-app-developer': { group: 'ENGINEERING', accent: '#2563EB' },
    'qa-automation-engineer': { group: 'ENGINEERING', accent: '#2563EB' },
    'game-developer': { group: 'ENGINEERING', accent: '#2563EB' },
    'blockchain-web3-developer': { group: 'ENGINEERING', accent: '#2563EB' },
    'data-analyst': { group: 'DATA & AI', accent: '#0F766E' },
    'data-scientist': { group: 'DATA & AI', accent: '#0F766E' },
    'ai-ml-engineer': { group: 'DATA & AI', accent: '#0F766E' },
    'prompt-engineer': { group: 'DATA & AI', accent: '#0F766E' },
    'genai-engineer': { group: 'DATA & AI', accent: '#0F766E' },
    'devops-cloud-engineer': { group: 'CLOUD & SECURITY', accent: '#334155' },
    'cybersecurity-analyst': { group: 'CLOUD & SECURITY', accent: '#334155' },
    'cloud-security-engineer': { group: 'CLOUD & SECURITY', accent: '#334155' },
    'technical-product-manager': { group: 'BUSINESS & PRODUCT', accent: '#B45309' },
    'financial-analyst': { group: 'BUSINESS & PRODUCT', accent: '#B45309' },
    'business-operations-manager': { group: 'BUSINESS & PRODUCT', accent: '#B45309' },
    'management-consultant': { group: 'BUSINESS & PRODUCT', accent: '#B45309' },
    'ui-ux-designer': { group: 'DESIGN', accent: '#6D28D9' },
    'brand-identity-designer': { group: 'DESIGN', accent: '#6D28D9' },
    'motion-3d-designer': { group: 'DESIGN', accent: '#6D28D9' },
    'performance-marketer': { group: 'GROWTH & CONTENT', accent: '#15803D' },
    'seo-growth-strategist': { group: 'GROWTH & CONTENT', accent: '#15803D' },
    'social-media-growth-manager': { group: 'GROWTH & CONTENT', accent: '#15803D' },
    'copywriter-content-strategist': { group: 'GROWTH & CONTENT', accent: '#15803D' },
  };

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function resolveMeta(slug) {
    return GROUP_ACCENT[String(slug || '').toLowerCase().trim()] || { group: 'CAREER TRACK', accent: '#2563EB' };
  }

  function buildCertificateHtml(cert) {
    const meta = resolveMeta(cert.careerSlug || cert.slug);
    const accent = cert.accent || meta.accent;
    const group = (cert.group || meta.group).toUpperCase();
    const certId = String(cert.certificateId || 'DSH-CERT-2026');
    const studentName = String(cert.studentName || 'Disheera Learner');
    const courseTitle = String(cert.courseTitle || cert.careerTitle || 'Career Track');
    const grade = String(cert.grade || 'VERIFIED').toUpperCase();
    const score = Number.isFinite(Number(cert.score)) ? Math.round(Number(cert.score)) : 0;
    const issuedDate = cert.issuedDate
      ? String(cert.issuedDate).toUpperCase()
      : (cert.issuedAt
          ? new Date(cert.issuedAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase()
          : '');
    const origin = (window.location.origin && /^https?:\/\//i.test(window.location.origin) && !/localhost|127\.0\.0\.1/.test(window.location.origin))
      ? window.location.origin
      : 'https://disheera.site';
    const verifyUrl = `${origin}/verify?id=${encodeURIComponent(certId)}`;
    const logoUrl = `${window.location.origin}/assets/logo-256.png`;
    const sigUrl = cert.signatureUrl || `${window.location.origin}/assets/founder-signature.png`;

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Disheera Certificate — ${esc(studentName)} — ${esc(courseTitle)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=IBM+Plex+Mono:wght@400;500;600&family=Inter:wght@500;600;700;800&family=Outfit:wght@700;800&display=swap" rel="stylesheet" />
<style>
  @page { size: landscape; margin: 0; }
  *, *::before, *::after { box-sizing:border-box; margin:0; padding:0; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
  html, body { width:100vw; height:100vh; background:#FFFFFF; color:#0F172A; font-family:"Inter",system-ui,sans-serif; overflow:hidden; }
  .sheet { display:flex; width:100vw; height:100vh; background:#FFFFFF; }
  .left-rail { width:18px; flex-shrink:0; background:${esc(accent)}; }
  .sheet-body { position:relative; overflow:hidden; flex:1; padding:34px 54px 30px 48px; display:flex; flex-direction:column; justify-content:space-between; }
  .s-art-bg { position:absolute; right:0; top:0; height:100%; width:56%; pointer-events:none; z-index:0; }
  .s-logo-wm { position:absolute; right:76px; top:50%; transform:translateY(-50%); opacity:0.10; pointer-events:none; z-index:0; filter:grayscale(100%); }
  .s-head, .rule, .s-recipient, .s-course-zone, .s-foot { position:relative; z-index:1; }
  .s-head { display:flex; justify-content:space-between; align-items:center; gap:16px; padding-bottom:18px; }
  .s-brand { display:flex; align-items:center; gap:12px; }
  .s-brand img { border-radius:7px; display:block; }
  .s-brand-text { display:inline-flex; align-items:baseline; gap:10px; }
  .s-wordmark { font-family:"Outfit","Inter",sans-serif; font-size:25px; font-weight:800; letter-spacing:-0.03em; color:#0F172A; line-height:1; }
  .s-prog { font-family:"IBM Plex Mono",monospace; font-size:11.5px; font-weight:500; letter-spacing:0.06em; color:#475569; }
  .s-id { font-family:"IBM Plex Mono",monospace; font-size:11.5px; color:#334155; letter-spacing:0.04em; white-space:nowrap; }
  .rule { width:100%; height:1px; background:#CBD5E1; flex-shrink:0; }
  .s-recipient { padding:26px 0 24px; }
  .s-micro { font-family:"IBM Plex Mono",monospace; font-size:11px; font-weight:500; letter-spacing:0.07em; color:#334155; margin-bottom:10px; }
  .s-name { font-family:"Fraunces",Georgia,serif; font-size:52px; font-weight:600; color:#0F172A; letter-spacing:-0.02em; line-height:1.05; }
  .s-course-zone { max-width:66%; padding:20px 0 12px; }
  .s-course { font-size:34px; font-weight:800; color:#0F172A; letter-spacing:-0.025em; line-height:1.15; margin-bottom:12px; }
  .s-accent-dash { width:88px; height:7px; background:${esc(accent)}; margin-bottom:16px; }
  .s-meta { font-family:"IBM Plex Mono",monospace; font-size:11.5px; line-height:1.65; color:#334155; letter-spacing:0.03em; }
  .s-foot { display:flex; justify-content:space-between; align-items:flex-end; gap:24px; margin-top:auto; padding-top:12px; }
  .s-sig { min-width:300px; }
  .s-sig img { height:50px; width:auto; max-width:190px; object-fit:contain; display:block; margin-bottom:2px; }
  .s-sig-rule { width:310px; height:1px; background:#CBD5E1; margin-bottom:8px; }
  .s-sig-name { font-family:"IBM Plex Mono",monospace; font-size:11px; font-weight:600; letter-spacing:0.05em; color:#0F172A; }
  .s-sig-role { font-family:"IBM Plex Mono",monospace; font-size:10.5px; letter-spacing:0.04em; color:#475569; margin-top:2px; }
  .s-qr-col { display:flex; flex-direction:column; align-items:center; gap:7px; }
  .s-qr-box { width:86px; height:86px; border:1px solid #CBD5E1; background:#FFFFFF; display:grid; place-items:center; padding:4px; }
  .s-qr-box img { width:76px; height:76px; display:block; }
  .s-verify { font-family:"IBM Plex Mono",monospace; font-size:9.5px; font-weight:700; letter-spacing:0.08em; color:#0F172A; text-align:center; white-space:nowrap; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="left-rail"></div>
    <div class="sheet-body">
      <svg class="s-art-bg" viewBox="0 0 540 620" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="gBand" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${esc(accent)}" stop-opacity="0.16"/>
            <stop offset="100%" stop-color="${esc(accent)}" stop-opacity="0.03"/>
          </linearGradient>
          <linearGradient id="gPlane" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="${esc(accent)}" stop-opacity="0.09"/>
            <stop offset="100%" stop-color="#0F172A" stop-opacity="0.02"/>
          </linearGradient>
        </defs>
        <polygon points="330,0 540,0 540,620 140,620" fill="url(#gPlane)" />
        <polygon points="410,0 540,0 540,460 250,460" fill="url(#gBand)" />
        <polygon points="465,0 540,0 540,250 385,250" fill="${esc(accent)}" opacity="0.11" />
        <line x1="330" y1="0" x2="140" y2="620" stroke="${esc(accent)}" stroke-width="1.2" opacity="0.28" />
        <line x1="358" y1="0" x2="168" y2="620" stroke="${esc(accent)}" stroke-width="0.6" opacity="0.16" />
        <line x1="410" y1="0" x2="250" y2="460" stroke="${esc(accent)}" stroke-width="0.8" opacity="0.22" />
        <g fill="none" stroke="${esc(accent)}">
          <circle cx="430" cy="240" r="185" stroke-width="0.8" opacity="0.14" />
          <circle cx="430" cy="240" r="145" stroke-width="0.7" opacity="0.16" stroke-dasharray="3 5" />
          <circle cx="430" cy="240" r="105" stroke-width="0.9" opacity="0.18" />
          <circle cx="430" cy="240" r="65" stroke-width="0.6" opacity="0.14" />
        </g>
      </svg>
      <img class="s-logo-wm" src="${esc(logoUrl)}" width="92" height="92" alt="" aria-hidden="true" />
      <header class="s-head">
        <div class="s-brand">
          <img src="${esc(logoUrl)}" width="46" height="46" alt="Disheera Official Logo" />
          <span class="s-brand-text"><strong class="s-wordmark">Disheera</strong> <span class="s-prog">// 30-DAY VERIFIED PROGRAM</span></span>
        </div>
        <div class="s-id">CERTIFICATE ID: ${esc(certId)}</div>
      </header>
      <div class="rule"></div>
      <section class="s-recipient">
        <div class="s-micro">THIS IS TO CERTIFY THAT</div>
        <h2 class="s-name">${esc(studentName)}</h2>
      </section>
      <div class="rule"></div>
      <section class="s-course-zone">
        <div class="s-micro">HAS SUCCESSFULLY COMPLETED THE 30-DAY PROGRAM IN</div>
        <h3 class="s-course">${esc(courseTitle)}</h3>
        <div class="s-accent-dash"></div>
        <div class="s-meta">
          <div>ISSUED ON: ${esc(issuedDate)}</div>
          <div>EVALUATION: ${esc(grade)}${score > 0 ? ` (${score}%)` : ''} // ${esc(group)}</div>
        </div>
      </section>
      <footer class="s-foot">
        <div class="s-sig">
          <img src="${esc(sigUrl)}" alt="Parth Patil signature" onerror="this.style.display='none'" />
          <div class="s-sig-rule"></div>
          <div class="s-sig-name">PARTH PATIL</div>
          <div class="s-sig-role">FOUNDER &amp; ACADEMIC COUNCIL, DISHEERA</div>
        </div>
        <div class="s-qr-col">
          <div class="s-qr-box">
            <img src="https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=0&color=0F172A&data=${encodeURIComponent(verifyUrl)}" alt="Scan to verify" />
          </div>
          <div class="s-verify"><strong>SCAN TO VERIFY</strong></div>
        </div>
      </footer>
    </div>
  </div>
</body>
</html>`;
  }

  function printCertificate(cert) {
    const old = document.getElementById('disheeraCertPrintFrame');
    if (old) old.remove();
    const frame = document.createElement('iframe');
    frame.id = 'disheeraCertPrintFrame';
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;';
    document.body.appendChild(frame);
    const doc = frame.contentWindow.document;
    doc.open();
    doc.write(buildCertificateHtml(cert));
    doc.close();
    setTimeout(() => {
      try {
        frame.contentWindow.focus();
        frame.contentWindow.print();
      } finally {
        setTimeout(() => frame.remove(), 1200);
      }
    }, 650);
  }

  window.DisheeraCert = { buildCertificateHtml, printCertificate, resolveMeta };
})();
