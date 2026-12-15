/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * admin-api.js — Disheera Admin Panel API Client & Security Utilities
 *
 * Implements authenticated fetch wrappers with credentials, automatic
 * session redirection, and strict XSS sanitization.
 */

// Determine API base URL dynamically
const API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ? 'http://localhost:5000'
  : (window.location.origin.includes('admin.') ? '' : window.location.origin);

/**
 * Strict HTML escaping utility to prevent Cross-Site Scripting (XSS).
 * All dynamic user-supplied data MUST pass through this helper before insertion into DOM.
 */
function escapeHtml(unsafe) {
  if (unsafe === null || unsafe === undefined) return '';
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Validates URLs so only http/https or safe root-relative paths are rendered in href/src.
 */
function safeHttpUrl(rawUrl, fallback = '#') {
  if (!rawUrl || typeof rawUrl !== 'string') return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed, 'https://disheera.site');
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
  } catch (_) {}
  return fallback;
}

/**
 * Serializes an untrusted string safely for inline JS attribute arguments (e.g. onclick="fn(${safeJsArg(val)})").
 */
function safeJsArg(val) {
  return escapeHtml(
    JSON.stringify(String(val ?? ''))
      .replace(/</g, '\\u003c')
      .replace(/>/g, '\\u003e')
      .replace(/&/g, '\\u0026')
      .replace(/'/g, '\\u0027')
  );
}

window.escapeHtml = escapeHtml;
window.safeHttpUrl = safeHttpUrl;
window.safeJsArg = safeJsArg;

/**
 * Returns consistent badge color class based on audit/action semantics
 */
function getActionBadgeClass(action) {
  const act = String(action || '').toUpperCase();
  if (act.includes('DELETE') || act.includes('SUSPEND') || act.includes('REJECT') || act.includes('REVOKE') || act.includes('FAIL') || act.includes('BLOCK')) {
    return 'badge-rose';
  }
  if (act.includes('APPROVE') || act.includes('UNSUSPEND') || act.includes('REINSTATE') || act.includes('LOGIN') || act.includes('AUTH') || act.includes('SUCCESS') || act.includes('ENABLE')) {
    return 'badge-emerald';
  }
  if (act.includes('UPDATE') || act.includes('EDIT') || act.includes('MAINTENANCE') || act.includes('RESET') || act.includes('CONFIG') || act.includes('WARN')) {
    return 'badge-amber';
  }
  if (act.includes('CREATE') || act.includes('POST') || act.includes('REGISTER') || act.includes('INVITE') || act.includes('ADD') || act.includes('SEED')) {
    return 'badge-indigo';
  }
  return 'badge-cyan';
}

window.getActionBadgeClass = getActionBadgeClass;

/**
 * Formats a Date object or ISO string cleanly
 */
function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  } catch (e) {
    return String(dateStr);
  }
}

/**
 * Central authenticated fetch wrapper
 */
async function adminFetch(endpoint, options = {}) {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`;
  
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  const config = {
    ...options,
    headers,
    credentials: 'include' // Always send host-only cookie
  };

  try {
    const response = await fetch(url, config);
    const data = await response.json().catch(() => ({}));

    // Intercept 401 Unauthorized -> redirect to login.html
    if (response.status === 401) {
      if (!window.location.pathname.endsWith('login.html')) {
        window.location.href = 'login.html';
      }
      throw new Error(data.message || 'Session expired. Please log in.');
    }

    // Intercept 403 PASSWORD_CHANGE_REQUIRED
    if (response.status === 403 && data.code === 'PASSWORD_CHANGE_REQUIRED') {
      if (typeof window.triggerForcedPasswordChangeModal === 'function') {
        window.triggerForcedPasswordChangeModal();
      } else if (!window.location.pathname.endsWith('login.html')) {
        window.location.href = 'login.html?changePassword=true';
      }
      throw new Error(data.message || 'Password change is required.');
    }

    if (!response.ok) {
      const error = new Error(data.message || `Request failed with status ${response.status}`);
      error.status = response.status;
      error.code = data.code;
      error.data = data;
      throw error;
    }

    return data;
  } catch (error) {
    throw error;
  }
}

/**
 * Lightweight Toast notification system
 */
function showToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let icon = '<i class="bi bi-info-circle-fill"></i>';
  if (type === 'success') icon = '<i class="bi bi-check-circle-fill" style="color: var(--accent-emerald);"></i>';
  if (type === 'error') icon = '<i class="bi bi-x-circle-fill" style="color: var(--danger);"></i>';
  if (type === 'warning') icon = '<i class="bi bi-exclamation-triangle-fill" style="color: var(--accent-amber);"></i>';

  toast.innerHTML = `<span class="toast-icon">${icon}</span> <span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(20px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

/**
 * Universal Confirmation Modal Dialog
 */
function openConfirmModal({ title, message, confirmText = 'Confirm', isDanger = false, onConfirm }) {
  let modal = document.getElementById('universalConfirmModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'universalConfirmModal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal-dialog">
        <div class="modal-header">
          <h3 class="modal-title" id="confirmModalTitle">Confirm Action</h3>
          <button class="btn-modal-close" onclick="closeConfirmModal()">&times;</button>
        </div>
        <div class="modal-body" id="confirmModalMessage">Are you sure?</div>
        <div class="modal-footer">
          <button class="btn-secondary" onclick="closeConfirmModal()">Cancel</button>
          <button id="btnConfirmSubmit" class="btn-primary">Confirm</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  document.getElementById('confirmModalTitle').textContent = title;
  document.getElementById('confirmModalMessage').textContent = message;
  
  const confirmBtn = document.getElementById('btnConfirmSubmit');
  confirmBtn.textContent = confirmText;
  confirmBtn.className = isDanger ? 'btn-danger' : 'btn-primary';

  // Replace onClick handler cleanly
  confirmBtn.onclick = async () => {
    closeConfirmModal();
    if (typeof onConfirm === 'function') {
      await onConfirm();
    }
  };

  modal.classList.add('active');
}

function closeConfirmModal() {
  const modal = document.getElementById('universalConfirmModal');
  if (modal) {
    modal.classList.remove('active');
  }
}

/**
 * Universal Modal Management Helpers
 */
function openModal(modalId) {
  const el = document.getElementById(modalId);
  if (el) el.classList.add('active');
}

function closeModal(modalId) {
  const el = document.getElementById(modalId);
  if (el) el.classList.remove('active');
}

window.openModal = openModal;
window.closeModal = closeModal;
