/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * dpdp-consent.js — Indian DPDP Act 2023 Notice Banner & Self-Service Data Rights Modal
 * Light-theme only (#FFFFFF, #F8FAFC, #E2E8F0, #0F172A, #2563EB).
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'disheera_dpdp_notice_v1';
  const NOTICE_VERSION = '2026-12-v1';

  function getApiBase() {
    if (window.CONFIG && window.CONFIG.API_BASE_URL) {
      return window.CONFIG.API_BASE_URL.replace(/\/api\/?$/, '');
    }
    const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    return isLocal ? 'http://localhost:5000' : 'https://api.disheera.site';
  }

  function getToken() {
    try {
      if (window.Auth && typeof window.Auth.getToken === 'function') return window.Auth.getToken();
      return localStorage.getItem('careerpath_token') || localStorage.getItem('token') || '';
    } catch (_) {
      return '';
    }
  }

  function showNoticeBanner() {
    try {
      if (localStorage.getItem(STORAGE_KEY) === NOTICE_VERSION) return;
    } catch (_) {}
    if (document.getElementById('dpdpNoticeBanner')) return;

    const bar = document.createElement('div');
    bar.id = 'dpdpNoticeBanner';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Privacy and DPDP Act Notice');
    bar.style.cssText = [
      'position:fixed',
      'left:16px',
      'right:16px',
      'bottom:16px',
      'max-width:760px',
      'margin:0 auto',
      'z-index:1040',
      'background:#FFFFFF',
      'border:1px solid #CBD5E1',
      'border-radius:14px',
      'padding:14px 18px',
      'box-shadow:0 20px 45px -12px rgba(15,23,42,0.16)',
      'display:flex',
      'flex-wrap:wrap',
      'align-items:center',
      'justify-content:space-between',
      'gap:12px',
      'font-family:Inter,system-ui,-apple-system,sans-serif',
    ].join(';');

    bar.innerHTML = `
      <div style="flex:1;min-width:240px;font-size:12.5px;color:#334155;line-height:1.45;">
        <strong style="color:#0F172A;">Privacy Notice (DPDP Act 2023):</strong>
        We use essential browser storage for login security and optional preferences.
        <a href="privacy.html" style="color:#2563EB;font-weight:600;text-decoration:none;">Read Privacy Notice</a>.
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
        <button type="button" id="dpdpBtnManage" style="border:1px solid #CBD5E1;background:#FFFFFF;color:#0F172A;border-radius:8px;padding:7px 12px;font-size:12px;font-weight:600;cursor:pointer;">Manage Data</button>
        <button type="button" id="dpdpBtnAccept" style="border:none;background:#2563EB;color:#FFFFFF;border-radius:8px;padding:7px 14px;font-size:12px;font-weight:600;cursor:pointer;">Got It</button>
      </div>
    `;
    document.body.appendChild(bar);

    bar.querySelector('#dpdpBtnAccept').addEventListener('click', async () => {
      try { localStorage.setItem(STORAGE_KEY, NOTICE_VERSION); } catch (_) {}
      bar.remove();
      const token = getToken();
      if (token) {
        fetch(`${getApiBase()}/api/users/me/consent`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ acknowledgeNotice: true }),
        }).catch(() => {});
      }
    });

    bar.querySelector('#dpdpBtnManage').addEventListener('click', () => {
      openDataRightsModal();
    });
  }

  async function openDataRightsModal() {
    let overlay = document.getElementById('dpdpRightsModal');
    if (overlay) overlay.remove();

    const token = getToken();
    overlay = document.createElement('div');
    overlay.id = 'dpdpRightsModal';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.45);z-index:1060;display:flex;align-items:center;justify-content:center;padding:16px;';

    overlay.innerHTML = `
      <div style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;max-width:520px;width:100%;padding:22px;box-shadow:0 24px 60px -16px rgba(15,23,42,0.25);font-family:Inter,system-ui,sans-serif;color:#0F172A;">
        <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:12px;border-bottom:1px solid #E2E8F0;margin-bottom:14px;">
          <div>
            <h5 style="margin:0;font-size:16px;font-weight:800;">Your Data &amp; Privacy (DPDP Act 2023)</h5>
            <div style="font-size:11.5px;color:#475569;margin-top:2px;">Notice Version: ${NOTICE_VERSION} · Grievance SLA: 24 hrs</div>
          </div>
          <button type="button" id="dpdpCloseModal" aria-label="Close" style="border:none;background:transparent;font-size:22px;line-height:1;cursor:pointer;color:#475569;padding:2px 6px;">&times;</button>
        </div>

        ${token ? `
          <div style="display:flex;flex-direction:column;gap:12px;">
            <label style="display:flex;justify-content:space-between;align-items:center;padding:11px 13px;border:1px solid #E2E8F0;border-radius:10px;background:#F8FAFC;font-size:13px;cursor:pointer;">
              <span><strong>WhatsApp Study Reminders</strong><br><small style="color:#475569;">Optional updates (withdraw anytime)</small></span>
              <input type="checkbox" id="dpdpWaToggle" style="width:18px;height:18px;accent-color:#2563EB;" />
            </label>

            <div style="display:flex;justify-content:space-between;align-items:center;padding:11px 13px;border:1px solid #E2E8F0;border-radius:10px;background:#F8FAFC;font-size:13px;">
              <span><strong>Export Personal Data</strong><br><small style="color:#475569;">Section 11 portable JSON copy</small></span>
              <button type="button" id="dpdpExportBtn" style="border:1px solid #CBD5E1;background:#FFFFFF;color:#0F172A;border-radius:8px;padding:6px 11px;font-size:12px;font-weight:600;cursor:pointer;">Download JSON</button>
            </div>

            <div style="padding:11px 13px;border:1px solid #FECACA;border-radius:10px;background:#FEF2F2;font-size:12.5px;color:#7F1D1D;">
              <strong>Erase Account (Section 12(3))</strong>
              <p style="margin:4px 0 8px;color:#991B1B;">Permanently deletes your profile, roadmaps, and personal data. Type <code>DELETE</code> to confirm.</p>
              <div style="display:flex;gap:8px;">
                <input type="text" id="dpdpDeleteConfirm" placeholder="Type DELETE" style="flex:1;border:1px solid #FCA5A5;border-radius:8px;padding:6px 10px;font-size:12px;" />
                <button type="button" id="dpdpDeleteBtn" style="border:none;background:#DC2626;color:#FFFFFF;border-radius:8px;padding:6px 12px;font-size:12px;font-weight:600;cursor:pointer;">Erase Account</button>
              </div>
            </div>
            <div id="dpdpStatusMsg" style="font-size:12px;color:#2563EB;min-height:16px;"></div>
          </div>
        ` : `
          <div style="font-size:13px;color:#334155;line-height:1.55;">
            <p style="margin:0 0 10px;">Sign in to export your personal data (Section 11), manage optional WhatsApp consent (Section 6(4)), or erase your account (Section 12(3)).</p>
            <p style="margin:0;">For any grievance request, email <strong>support@disheera.site</strong> (Grievance Officer: Parth Patil, 24h acknowledgment SLA).</p>
          </div>
        `}

        <div style="margin-top:14px;padding-top:10px;border-top:1px solid #E2E8F0;display:flex;justify-content:space-between;font-size:11.5px;color:#475569;">
          <span>Grievance: <a href="mailto:support@disheera.site" style="color:#2563EB;text-decoration:none;">support@disheera.site</a></span>
          <a href="privacy.html" style="color:#2563EB;font-weight:600;text-decoration:none;">Full Privacy Policy →</a>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    overlay.querySelector('#dpdpCloseModal').addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });

    if (!token) return;

    const statusEl = overlay.querySelector('#dpdpStatusMsg');
    const waToggle = overlay.querySelector('#dpdpWaToggle');
    try {
      const r = await fetch(`${getApiBase()}/api/users/me/consent`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (r.ok) {
        const j = await r.json();
        if (waToggle) waToggle.checked = Boolean(j?.data?.whatsappNotificationsEnabled);
      }
    } catch (_) {}

    if (waToggle) {
      waToggle.addEventListener('change', async () => {
        statusEl.style.color = '#2563EB';
        statusEl.textContent = 'Saving preference...';
        try {
          const r = await fetch(`${getApiBase()}/api/users/me/consent`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ whatsappNotificationsEnabled: waToggle.checked }),
          });
          if (!r.ok) statusEl.style.color = '#DC2626';
          statusEl.textContent = r.ok ? 'Consent preference saved.' : 'Could not update preference.';
        } catch (_) {
          statusEl.style.color = '#DC2626';
          statusEl.textContent = 'Network error saving preference.';
        }
      });
    }

    const expBtn = overlay.querySelector('#dpdpExportBtn');
    if (expBtn) {
      expBtn.addEventListener('click', async () => {
        statusEl.style.color = '#2563EB';
        statusEl.textContent = 'Preparing your data export...';
        try {
          const r = await fetch(`${getApiBase()}/api/users/me/data-export`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!r.ok) throw new Error('Export failed');
          const blob = await r.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `disheera-my-data-${new Date().toISOString().slice(0, 10)}.json`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          statusEl.textContent = 'Data export downloaded.';
        } catch (_) {
          statusEl.style.color = '#DC2626';
          statusEl.textContent = 'Could not download data export right now.';
        }
      });
    }

    const delBtn = overlay.querySelector('#dpdpDeleteBtn');
    if (delBtn) {
      delBtn.addEventListener('click', async () => {
        const confirmVal = (overlay.querySelector('#dpdpDeleteConfirm')?.value || '').trim();
        if (confirmVal !== 'DELETE') {
          statusEl.style.color = '#DC2626';
          statusEl.textContent = 'Type DELETE exactly to confirm permanent erasure.';
          return;
        }
        delBtn.disabled = true;
        statusEl.style.color = '#DC2626';
        statusEl.textContent = 'Erasing account and revoking sessions...';
        try {
          const r = await fetch(`${getApiBase()}/api/users/me/account`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ confirmation: 'DELETE' }),
          });
          const j = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(j.message || 'Erasure failed');
          try { localStorage.clear(); } catch (_) {}
          window.location.href = 'index.html';
        } catch (err) {
          statusEl.textContent = err.message || 'Could not erase account.';
          delBtn.disabled = false;
        }
      });
    }
  }

  window.DisheeraDPDP = { openDataRightsModal, showNoticeBanner };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', showNoticeBanner);
  } else {
    showNoticeBanner();
  }
})();
