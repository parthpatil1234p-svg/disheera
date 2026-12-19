/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * cert-print.js — Shared Isolated 16:9 Certificate Print Helper
 * Used by both dashboard.html (student modal) and verify.html (public credential verification).
 */
(function () {
  function localEscapeHtml(str) {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  window.printDisheeraCertificate = function (options = {}) {
    const {
      canvasId = 'printableCertificate',
      frameId = 'certPrintIframe',
      studentElId = 'certStudentName',
      roleElId = 'certCareerTitle',
      defaultStudent = 'Student',
      defaultRole = 'Professional'
    } = options;

    const certCanvas = document.getElementById(canvasId);
    if (!certCanvas) {
      window.print();
      return;
    }

    const oldFrame = document.getElementById(frameId);
    if (oldFrame) oldFrame.remove();

    const printFrame = document.createElement('iframe');
    printFrame.id = frameId;
    printFrame.style.position = 'fixed';
    printFrame.style.right = '0';
    printFrame.style.bottom = '0';
    printFrame.style.width = '0';
    printFrame.style.height = '0';
    printFrame.style.border = '0';
    printFrame.style.opacity = '0';
    printFrame.style.pointerEvents = 'none';
    document.body.appendChild(printFrame);

    const isDark = certCanvas.classList.contains('cert-theme-dark');
    const studentName = document.getElementById(studentElId)?.textContent?.trim() || defaultStudent;
    const roleName = document.getElementById(roleElId)?.textContent?.trim() || defaultRole;

    const frameDoc = printFrame.contentWindow.document;
    frameDoc.open();
    frameDoc.write(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Disheera Certificate &mdash; ${localEscapeHtml(studentName)} &mdash; ${localEscapeHtml(roleName)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800;900&family=Playfair+Display:ital,wght@0,600;0,700;1,600;1,700&family=Great+Vibes&family=Inter:wght@300;400;500;600;700;800;900&family=Outfit:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">
  <link rel="stylesheet" href="css/style.css?v=3.9">
  <link rel="stylesheet" href="css/dashboard.css?v=3.9">
  <style>
    @page { size: landscape; margin: 0; }
    *, *::before, *::after {
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      box-sizing: border-box !important;
    }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: ${isDark ? '#0A0F1D' : '#FAF8F5'} !important;
      width: 100vw !important;
      height: 100vh !important;
      overflow: hidden !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
    }
    .official-certificate-container {
      width: 100vw !important;
      height: 100vh !important;
      max-width: 100vw !important;
      max-height: 100vh !important;
      aspect-ratio: 16 / 9 !important;
      margin: 0 !important;
      border-radius: 0 !important;
      box-shadow: none !important;
      page-break-inside: avoid !important;
      page-break-after: avoid !important;
      page-break-before: avoid !important;
      break-inside: avoid !important;
      padding: 1.35rem 3rem 2.25rem !important;
      box-sizing: border-box !important;
      display: flex !important;
      flex-direction: column !important;
      justify-content: space-between !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
  </style>
</head>
<body class="${isDark ? 'cert-theme-dark' : ''}">
  ${certCanvas.outerHTML}
</body>
</html>`);
    frameDoc.close();

    setTimeout(() => {
      try {
        printFrame.contentWindow.focus();
        printFrame.contentWindow.print();
      } catch (err) {
        console.warn('Iframe print fallback to window.print', err);
        window.print();
      }
    }, 350);
  };
})();
