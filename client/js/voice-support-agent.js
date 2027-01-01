/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * voice-support-agent.js — Browser Voice AI Support Agent Client
 * Disheera · Modern Light-Theme Voice Support Interface
 *
 * Capabilities:
 * - Real-time Voice Call session via Web Audio API & MediaRecorder
 * - Strict Login Authentication Check (careerpath_token & careerpath_user)
 * - Groq primary with Google Gemini fallback
 * - Live soundwave / audio visualizer reacting to voice
 * - Automatic ticket creation display & WhatsApp confirmation relay
 * - Disheera Light-Theme styling (#FFFFFF, #F8FAFC, #2563EB)
 */

(function () {
  'use strict';

  // API Base Resolver with ordered failover
  function getCandidateApiBases() {
    const bases = [];
    const pushUnique = (url) => {
      if (!url) return;
      const clean = String(url).replace(/\/+$/, '');
      if (!bases.includes(clean)) bases.push(clean);
    };

    if (window.CONFIG) {
      pushUnique(window.CONFIG.VOICE_API_BASE_URL);
      pushUnique(window.CONFIG.VOICE_API_FALLBACK_URL);
      pushUnique(window.CONFIG.API_BASE_URL);
    }

    const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    if (isLocal) {
      pushUnique('http://localhost:5000/api');
      pushUnique('http://localhost:5001/api');
    } else {
      pushUnique('https://voice-agent.disheera.site/api');
      pushUnique('https://disheera-voice-service.onrender.com/api');
      pushUnique('https://api.disheera.site/api');
    }
    return bases;
  }

  function getApiBase() {
    if (state.activeApiBase) return state.activeApiBase;
    return getCandidateApiBases()[0];
  }

  // Auth Helpers
  function getAuthToken() {
    return (
      (window.Auth && typeof window.Auth.getToken === 'function' && window.Auth.getToken()) ||
      localStorage.getItem('careerpath_token') ||
      localStorage.getItem('token') ||
      ''
    );
  }

  function getAuthUser() {
    try {
      if (window.Auth && typeof window.Auth.getUser === 'function') {
        const u = window.Auth.getUser();
        if (u) return u;
      }
      const raw = localStorage.getItem('careerpath_user') || localStorage.getItem('user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  // Voice Agent State
  const state = {
    sessionId: null,
    activeApiBase: null,
    isCalling: false,
    isMuted: false,
    isProcessingTurn: false,
    speechLang: 'en-IN',
    hasSpeechRecognition: false,
    isPushRecording: false,
    turnRecorder: null,
    turnChunks: [],
    audioContext: null,
    analyser: null,
    mediaStream: null,
    mediaRecorder: null,
    recordedChunks: [],
    speechRecognition: null,
    isSpeaking: false,
    lastSpokeEndedAt: 0,
    lastAgentReply: '',
    resumeRecognitionTimer: null,
    visualizerAnimationId: null,
    activeTicketId: null,
  };

  function isLikelySelfEcho(transcript, lastReply) {
    if (!transcript || !lastReply) return false;
    const tokenize = (s) =>
      String(s)
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 2);

    const heardTokens = tokenize(transcript);
    const agentTokens = new Set(tokenize(lastReply));
    if (heardTokens.length < 3 || agentTokens.size < 3) return false;

    let matched = 0;
    for (const w of heardTokens) {
      if (agentTokens.has(w)) matched += 1;
    }
    return matched / heardTokens.length >= 0.45;
  }

  function pauseRecognitionForTTS() {
    if (state.resumeRecognitionTimer) {
      clearTimeout(state.resumeRecognitionTimer);
      state.resumeRecognitionTimer = null;
    }
    if (state.speechRecognition) {
      try {
        state.speechRecognition.abort();
      } catch (_) {}
    }
  }

  function resumeRecognitionAfterCooldown(delayMs = 650) {
    if (state.resumeRecognitionTimer) {
      clearTimeout(state.resumeRecognitionTimer);
    }
    state.resumeRecognitionTimer = setTimeout(() => {
      state.resumeRecognitionTimer = null;
      if (
        state.isCalling &&
        !state.isMuted &&
        !state.isSpeaking &&
        !state.isProcessingTurn &&
        state.speechRecognition
      ) {
        try {
          state.speechRecognition.start();
        } catch (_) {}
      }
    }, delayMs);
  }

  function cleanForSpeech(raw) {
    if (!raw || typeof raw !== 'string') return '';
    return raw
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[*_`~#]+/g, '')
      .replace(/!+/g, '.')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Injects CSS styles for Voice Agent and Light Theme Call Modal
   */
  function injectStyles() {
    if (document.getElementById('voice-agent-styles')) return;
    const style = document.createElement('style');
    style.id = 'voice-agent-styles';
    style.textContent = `
      /* Floating Call Trigger Button */
      .voice-call-fab {
        position: fixed;
        bottom: 24px;
        right: 24px;
        z-index: 9998;
        background: #2563EB;
        color: #FFFFFF;
        border: none;
        border-radius: 9999px;
        padding: 8px 15px;
        font-family: inherit;
        font-weight: 600;
        font-size: 13px;
        display: inline-flex;
        align-items: center;
        gap: 7px;
        box-shadow: 0 4px 12px -2px rgba(37, 99, 235, 0.25);
        cursor: pointer;
        transition: all 0.2s ease;
        user-select: none;
      }
      .voice-call-fab:hover {
        background: #1D4ED8;
        transform: translateY(-2px);
        box-shadow: 0 6px 12px -2px rgba(37, 99, 235, 0.32);
      }
      .voice-call-fab .pulse-dot {
        width: 9px;
        height: 9px;
        background: #10B981;
        border-radius: 50%;
        display: inline-block;
        animation: fabPulse 1.8s infinite;
        flex-shrink: 0;
      }
      .voice-call-fab svg {
        flex-shrink: 0;
      }
      @media (max-width: 767.98px) {
        .voice-call-fab {
          bottom: 16px;
          right: 16px;
          width: 44px;
          height: 44px;
          padding: 0;
          justify-content: center;
          border-radius: 50%;
        }
        .voice-call-fab .voice-fab-label,
        .voice-call-fab .pulse-dot {
          display: none;
        }
      }
      @keyframes fabPulse {
        0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7); }
        70% { transform: scale(1); box-shadow: 0 0 0 8px rgba(16, 185, 129, 0); }
        100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
      }

      /* Voice Call Overlay & Modal Sheet */
      .voice-modal-overlay {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.6);
        backdrop-filter: blur(4px);
        z-index: 1050;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
        transition: opacity 0.25s ease, visibility 0.25s ease;
      }
      .voice-modal-overlay.active {
        opacity: 1;
        visibility: visible;
        pointer-events: auto;
      }
      .voice-modal-sheet {
        background: #FFFFFF;
        border: 1px solid #E2E8F0;
        border-radius: 20px;
        width: 100%;
        max-width: 480px;
        box-shadow: 0 10px 12px -4px rgba(15, 23, 42, 0.16);
        overflow: hidden;
        display: flex;
        flex-direction: column;
        transform: scale(0.95);
        transition: transform 0.25s ease;
      }
      .voice-modal-overlay.active .voice-modal-sheet {
        transform: scale(1);
      }
      .voice-sheet-header {
        background: #F8FAFC;
        border-bottom: 1px solid #E2E8F0;
        padding: 16px 20px;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .voice-sheet-title {
        font-size: 16px;
        font-weight: 700;
        color: #0F172A;
        margin: 0;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      #voiceCloseBtn {
        width: 42px !important;
        height: 42px !important;
        min-width: 42px !important;
        min-height: 42px !important;
        padding: 0 !important;
        box-sizing: border-box !important;
        flex-shrink: 0;
        border-radius: 10px;
      }
      .voice-sheet-body {
        padding: 24px;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
      }
      .voice-orb-container {
        position: relative;
        width: 120px;
        height: 120px;
        display: flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 16px;
      }
      .voice-orb {
        width: 80px;
        height: 80px;
        border-radius: 50%;
        background: radial-gradient(circle, #2563EB 0%, #3B82F6 60%, #93C5FD 100%);
        box-shadow: 0 0 12px rgba(37, 99, 235, 0.3);
        display: flex;
        align-items: center;
        justify-content: center;
        color: #FFFFFF;
        font-size: 32px;
        transition: transform 0.1s ease;
      }
      .voice-orb.speaking {
        animation: orbTalk 1.2s infinite ease-in-out;
      }
      @keyframes orbTalk {
        0%, 100% { transform: scale(1); box-shadow: 0 0 10px rgba(37, 99, 235, 0.35); }
        50% { transform: scale(1.15); box-shadow: 0 0 14px rgba(37, 99, 235, 0.55); }
      }
      .voice-status-text {
        font-size: 14px;
        font-weight: 600;
        color: #2563EB;
        margin-bottom: 4px;
      }
      .voice-substatus-text {
        font-size: 12px;
        color: #64748B;
        margin-bottom: 16px;
      }
      .voice-canvas-box {
        width: 100%;
        height: 50px;
        background: #F8FAFC;
        border: 1px solid #E2E8F0;
        border-radius: 12px;
        margin-bottom: 16px;
        overflow: hidden;
      }
      .voice-transcript-box {
        width: 100%;
        height: 140px;
        background: #F8FAFC;
        border: 1px solid #E2E8F0;
        border-radius: 12px;
        padding: 12px;
        text-align: left;
        font-size: 13px;
        color: #334155;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-bottom: 16px;
      }
      .voice-bubble {
        padding: 8px 12px;
        border-radius: 10px;
        max-width: 85%;
        line-height: 1.4;
      }
      .voice-bubble.user {
        background: #EFF6FF;
        color: #1E40AF;
        align-self: flex-end;
        border-bottom-right-radius: 2px;
      }
      .voice-bubble.agent {
        background: #FFFFFF;
        border: 1px solid #E2E8F0;
        color: #0F172A;
        align-self: flex-start;
        border-bottom-left-radius: 2px;
      }
      .voice-ticket-badge {
        background: #ECFDF5;
        border: 1px solid #A7F3D0;
        color: #065F46;
        padding: 6px 12px;
        border-radius: 8px;
        font-size: 12px;
        font-weight: 600;
        margin-bottom: 12px;
        width: 100%;
        display: none;
      }
      .voice-phone-prompt {
        background: #FFFBEB;
        border: 1px solid #FDE68A;
        padding: 10px;
        border-radius: 10px;
        margin-bottom: 12px;
        width: 100%;
        display: none;
      }
      .voice-controls {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 16px;
        width: 100%;
      }
      .btn-circle {
        width: 48px;
        height: 48px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 18px;
        cursor: pointer;
        border: none;
        transition: all 0.2s ease;
      }
      .btn-circle-mute {
        background: #F1F5F9;
        color: #475569;
      }
      .btn-circle-mute.active {
        background: #FEE2E2;
        color: #EF4444;
      }
      .btn-circle-end {
        background: #EF4444;
        color: #FFFFFF;
        box-shadow: 0 4px 12px rgba(239, 68, 68, 0.35);
      }
      .btn-circle-end:hover {
        background: #DC2626;
        transform: scale(1.05);
      }
    `;
    document.head.appendChild(style);
  }

  /**
   * Injects Modal DOM into body
   */
  function injectModalDOM() {
    if (document.getElementById('voiceSupportCallModal')) return;

    const modal = document.createElement('div');
    modal.id = 'voiceSupportCallModal';
    modal.className = 'voice-modal-overlay';
    modal.innerHTML = `
      <div class="voice-modal-sheet">
        <div class="voice-sheet-header">
          <h3 class="voice-sheet-title">
            <svg width="20" height="20" viewBox="0 0 16 16" fill="#2563EB" style="display:inline-block;vertical-align:middle;flex-shrink:0;"><path d="M8 1a5 5 0 0 0-5 5v1h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a6 6 0 1 1 12 0v6a2.5 2.5 0 0 1-2.5 2.5H9.366a1 1 0 0 1-.866.5h-1a1 1 0 1 1 0-2h1a1 1 0 0 1 .866.5H11.5A1.5 1.5 0 0 0 13 12h-1a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h1V6a5 5 0 0 0-5-5z"/></svg>
            <span>Arya voice support</span>
          </h3>
          <div style="display:flex;align-items:center;gap:8px;">
            <button type="button" id="voiceLangToggle" title="Switch voice language" style="background:#FFFFFF;border:1px solid #CBD5E1;color:#334155;border-radius:9999px;padding:3px 10px;font-size:11px;font-weight:600;cursor:pointer;">EN</button>
            <button type="button" class="btn-close" id="voiceCloseBtn" aria-label="Close"></button>
          </div>
        </div>
        <div class="voice-sheet-body">
          <div class="voice-orb-container">
            <button type="button" class="voice-orb" id="voiceOrb" title="Tap to interrupt Arya" style="border:none;cursor:pointer;">
              <svg id="voiceOrbIcon" width="32" height="32" viewBox="0 0 16 16" fill="currentColor">
                <path d="M3.5 6.5A.5.5 0 0 1 4 7v1a4 4 0 0 0 8 0V7a.5.5 0 0 1 1 0v1a5 5 0 0 1-4.5 4.975V15h3a.5.5 0 0 1 0 1h-7a.5.5 0 0 1 0-1h3v-2.025A5 5 0 0 1 3 8V7a.5.5 0 0 1 .5-.5z"/>
                <path d="M10 8a2 2 0 1 1-4 0V3a2 2 0 1 1 4 0v5z"/>
              </svg>
            </button>
          </div>
          <div class="voice-status-text" id="voiceStatusText">Connecting call...</div>
          <div class="voice-substatus-text" id="voiceSubstatusText">Ask about your roadmap, assignments, tests, or account.</div>

          <!-- Dynamic Wave Visualizer Canvas -->
          <div class="voice-canvas-box">
            <canvas id="voiceVisualizerCanvas" width="400" height="50" style="width: 100%; height: 100%;"></canvas>
          </div>

          <!-- Ticket Notification Banner -->
          <div class="voice-ticket-badge" id="voiceTicketBadge">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="#059669" style="display:inline-block;vertical-align:middle;margin-right:4px;"><path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0zm-3.97-3.03a.75.75 0 0 0-1.08.022L7.477 9.417 5.384 7.323a.75.75 0 0 0-1.06 1.06L6.97 11.03a.75.75 0 0 0 1.079-.02l3.992-4.99a.75.75 0 0 0-.01-1.05z"/></svg>
            <span id="voiceTicketText">Support ticket saved and sent to WhatsApp</span>
          </div>

          <!-- Missing Phone Prompt (if needed for ticket) -->
          <div class="voice-phone-prompt" id="voicePhonePrompt">
            <div class="small fw-semibold text-dark mb-1">Enter your 10-digit WhatsApp number for ticket updates</div>
            <div class="d-flex gap-2">
              <input type="tel" id="voicePhoneInput" class="form-control form-control-sm" placeholder="10-digit number" maxlength="10" />
              <button class="btn btn-primary btn-sm px-3" id="voicePhoneSubmitBtn">Submit</button>
            </div>
          </div>

          <!-- Session Expired / Auth Action Banner -->
          <div id="voiceReloginBanner" style="display:none;width:100%;margin-bottom:12px;padding:10px 12px;background:#FEF2F2;border:1px solid #FECACA;border-radius:10px;">
            <div style="font-size:12px;color:#991B1B;margin-bottom:8px;font-weight:500;" id="voiceReloginMsg">Your login session has expired.</div>
            <a href="login.html" style="display:inline-flex;align-items:center;gap:6px;background:#2563EB;color:#FFFFFF;padding:6px 14px;border-radius:8px;font-size:12px;font-weight:600;text-decoration:none;">Sign in again</a>
          </div>

          <!-- Transcript Live Feed -->
          <div class="voice-transcript-box" id="voiceTranscriptBox">
            <div class="voice-bubble agent">Connecting with Arya...</div>
          </div>

          <!-- Optional Quick Text Query Input (Fallback if mic is off/muted) -->
          <form id="voiceTextForm" style="display:flex;gap:8px;width:100%;margin-bottom:14px;">
            <input type="text" id="voiceTextInput" placeholder="Type a Disheera support question..." autocomplete="off" style="flex:1;padding:8px 12px;border:1px solid #E2E8F0;border-radius:10px;font-size:13px;color:#0F172A;background:#FFFFFF;outline:none;" />
            <button type="submit" id="voiceTextSendBtn" style="background:#2563EB;color:#FFFFFF;border:none;border-radius:10px;padding:0 14px;font-size:13px;font-weight:600;cursor:pointer;">Send</button>
          </form>

          <!-- Controls -->
          <div class="voice-controls">
            <button class="btn-circle btn-circle-mute" id="voiceMuteBtn" title="Mute Microphone">
              <svg id="voiceMuteIcon" width="20" height="20" viewBox="0 0 16 16" fill="currentColor">
                <path d="M3.5 6.5A.5.5 0 0 1 4 7v1a4 4 0 0 0 8 0V7a.5.5 0 0 1 1 0v1a5 5 0 0 1-4.5 4.975V15h3a.5.5 0 0 1 0 1h-7a.5.5 0 0 1 0-1h3v-2.025A5 5 0 0 1 3 8V7a.5.5 0 0 1 .5-.5z"/>
                <path d="M10 8a2 2 0 1 1-4 0V3a2 2 0 1 1 4 0v5z"/>
              </svg>
            </button>
            <button class="btn-circle btn-circle-end" id="voiceEndBtn" title="End Call">
              <svg width="20" height="20" viewBox="0 0 16 16" fill="currentColor">
                <path fill-rule="evenodd" d="M1.885.511a1.745 1.745 0 0 1 2.61.163L6.29 2.98c.329.423.445.974.315 1.494l-.547 2.19a.678.678 0 0 0 .178.643l2.457 2.457a.678.678 0 0 0 .644.178l2.189-.547a1.745 1.745 0 0 1 1.494.315l2.306 1.794c.829.645.905 1.87.163 2.611l-1.034 1.034c-.74.74-1.846 1.065-2.877.702a18.634 18.634 0 0 1-7.01-4.42 18.634 18.634 0 0 1-4.42-7.009c-.362-1.03-.037-2.137.703-2.877L1.885.511z"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    // Bind Close, End, Mute, Language Toggle, Orb Barge-In, Phone & Text Form
    document.getElementById('voiceCloseBtn').addEventListener('click', endCall);
    document.getElementById('voiceEndBtn').addEventListener('click', endCall);
    document.getElementById('voiceMuteBtn').addEventListener('click', toggleMute);
    document.getElementById('voicePhoneSubmitBtn').addEventListener('click', submitPhoneNumber);
    document.getElementById('voiceLangToggle').addEventListener('click', toggleLanguage);
    document.getElementById('voiceOrb').addEventListener('click', handleOrbTap);
    document.getElementById('voiceTextForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('voiceTextInput');
      const query = (input.value || '').trim();
      if (!query || !state.isCalling) return;
      stopSpeaking();
      input.value = '';
      renderTranscript(query, 'user');
      updateStatus('Thinking...', 'Checking your question on Disheera.');
      sendTurnToBackend(query);
    });
  }

  /**
   * Floating Call Action Button
   */
  function injectFloatingButton() {
    if (document.getElementById('voiceCallFab')) return;

    const fab = document.createElement('button');
    fab.id = 'voiceCallFab';
    fab.className = 'voice-call-fab';
    fab.setAttribute('aria-label', 'Open Voice AI Support');
    fab.innerHTML = `
      <span class="pulse-dot"></span>
      <svg width="17" height="17" viewBox="0 0 16 16" fill="currentColor" style="display:inline-block;vertical-align:middle;">
        <path d="M8 1a5 5 0 0 0-5 5v1h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a6 6 0 1 1 12 0v6a2.5 2.5 0 0 1-2.5 2.5H9.366a1 1 0 0 1-.866.5h-1a1 1 0 1 1 0-2h1a1 1 0 0 1 .866.5H11.5A1.5 1.5 0 0 0 13 12h-1a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h1V6a5 5 0 0 0-5-5z"/>
      </svg>
      <span class="voice-fab-label">Voice Support</span>
    `;
    fab.addEventListener('click', startCall);
    document.body.appendChild(fab);
  }

  /**
   * Prompts non-logged in user with a Light Theme sign-in alert
   */
  function promptLoginRequired() {
    const existing = document.getElementById('voiceAuthAlertModal');
    if (existing) existing.remove();

    const alertModal = document.createElement('div');
    alertModal.id = 'voiceAuthAlertModal';
    alertModal.className = 'voice-modal-overlay active';
    alertModal.innerHTML = `
      <div class="voice-modal-sheet p-4 text-center">
        <div class="mb-3">
          <div style="width: 56px; height: 56px; border-radius: 16px; background: #EFF6FF; color: #2563EB; display: inline-flex; align-items: center; justify-content: center;">
            <svg width="26" height="26" viewBox="0 0 16 16" fill="currentColor">
              <path fill-rule="evenodd" d="M8 0c-.69 0-1.843.265-2.928.56-1.11.3-2.229.655-2.887.87a1.54 1.54 0 0 0-1.044 1.262c-.596 4.477.787 7.795 2.465 9.99a11.777 11.777 0 0 0 2.517 2.453c.386.273.744.482 1.048.625.28.132.581.24.829.24s.548-.108.829-.24a7.159 7.159 0 0 0 1.048-.625 11.775 11.775 0 0 0 2.517-2.453c1.678-2.195 3.061-5.513 2.465-9.99a1.541 1.541 0 0 0-1.044-1.263 62.467 62.467 0 0 0-2.887-.87C9.843.266 8.69 0 8 0zm0 5a1.5 1.5 0 0 1 .5 2.915l.385 1.99a.5.5 0 0 1-.491.595h-.788a.5.5 0 0 1-.49-.595l.384-1.99A1.5 1.5 0 0 1 8 5z"/>
            </svg>
          </div>
        </div>
        <h4 class="h5 fw-bold text-dark mb-2">Login Required for Voice Support</h4>
        <p class="small text-muted mb-4">
          Disheera Voice AI Support is exclusively available to authenticated students to link your account, roadmaps, and priority grievance tickets.
        </p>
        <div class="d-flex gap-2 justify-content-center">
          <a href="login.html" class="btn btn-primary btn-sm px-4 fw-semibold">Sign In Now</a>
          <button class="btn btn-outline-secondary btn-sm px-3" id="voiceAuthCancelBtn">
            Cancel
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(alertModal);
    document.getElementById('voiceAuthCancelBtn').addEventListener('click', () => alertModal.remove());
  }

  /**
   * Starts a Voice Support Call Session
   */
  async function startCall() {
    const token = getAuthToken();
    const user = getAuthUser();

    if (!token || !user) {
      promptLoginRequired();
      return;
    }

    // Reset modal state cleanly before connecting
    const modal = document.getElementById('voiceSupportCallModal');
    const transcriptBox = document.getElementById('voiceTranscriptBox');
    const ticketBadge = document.getElementById('voiceTicketBadge');
    const phonePrompt = document.getElementById('voicePhonePrompt');
    const reloginBanner = document.getElementById('voiceReloginBanner');
    if (transcriptBox) transcriptBox.innerHTML = '<div class="voice-bubble agent">Connecting with Arya...</div>';
    if (ticketBadge) ticketBadge.style.display = 'none';
    if (phonePrompt) phonePrompt.style.display = 'none';
    if (reloginBanner) reloginBanner.style.display = 'none';
    state.activeApiBase = null;

    modal.classList.add('active');
    updateStatus('Connecting...', 'Checking your student login.');

    const candidates = getCandidateApiBases();
    let startedData = null;
    let lastError = null;
    let lastStatus = 0;

    for (const apiBase of candidates) {
      try {
        const res = await fetch(`${apiBase}/voice/session/start`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
        lastStatus = res.status;
        const data = await res.json().catch(() => null);

        if (res.ok && data && data.success && data.data) {
          state.activeApiBase = apiBase;
          startedData = data.data;
          break;
        }

        lastError = new Error((data && data.message) || `Failed to start voice session (HTTP ${res.status})`);
      } catch (networkErr) {
        lastError = networkErr;
      }
    }

    if (!startedData) {
      const errMsg = (lastError && lastError.message) || 'Unable to connect to Disheera Voice Support.';
      console.error('[VoiceSupport] Session start failed:', errMsg);
      updateStatus('Connection Failed', errMsg);
      if (lastStatus === 401 || lastStatus === 403) {
        if (reloginBanner) {
          const msgEl = document.getElementById('voiceReloginMsg');
          if (msgEl) msgEl.textContent = errMsg;
          reloginBanner.style.display = 'block';
        }
      } else {
        setTimeout(endCall, 3500);
      }
      return;
    }

    state.sessionId = startedData.sessionId;
    state.isCalling = true;
    state.activeTicketId = null;

    if (transcriptBox) transcriptBox.innerHTML = '';
    renderTranscript(startedData.greeting, 'agent');
    speakText(startedData.greeting);

    await initMicrophone();
    initSpeechRecognition();

    updateStatus(
      state.hasSpeechRecognition ? 'Listening...' : 'Tap the mic to speak',
      state.hasSpeechRecognition
        ? 'Speak naturally or tap the mic button to interrupt.'
        : 'Type below or tap the blue mic button to record a question.'
    );
  }

  /**
   * Cancels active TTS playback (tap-to-interrupt barge-in)
   */
  function stopSpeaking() {
    if (window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    state.isSpeaking = false;
    state.lastSpokeEndedAt = Date.now();
    const orb = document.getElementById('voiceOrb');
    if (orb) orb.classList.remove('speaking');
    resumeRecognitionAfterCooldown(300);
  }

  /**
   * Toggles speech language between Indian English (en-IN) and Hindi/Hinglish (hi-IN)
   */
  function toggleLanguage() {
    state.speechLang = state.speechLang === 'en-IN' ? 'hi-IN' : 'en-IN';
    const btn = document.getElementById('voiceLangToggle');
    if (btn) btn.textContent = state.speechLang === 'hi-IN' ? 'HI' : 'EN';
    if (state.speechRecognition) {
      state.speechRecognition.lang = state.speechLang;
      try { state.speechRecognition.stop(); } catch (_) {}
    }
    updateStatus(
      'Language updated',
      state.speechLang === 'hi-IN' ? 'Switched to Hindi / Hinglish listening.' : 'Switched to Indian English listening.'
    );
  }

  /**
   * Tap on the voice orb:
   * - If Arya is speaking: interrupt immediately (barge-in).
   * - If browser lacks Web Speech Recognition: toggle push-to-talk Groq Whisper recording.
   */
  function handleOrbTap() {
    if (state.isSpeaking) {
      stopSpeaking();
      updateStatus('Listening...', 'Go ahead with your question.');
      return;
    }
    if (!state.isCalling || state.hasSpeechRecognition || !state.mediaStream) return;
    if (state.isPushRecording) {
      if (state.turnRecorder && state.turnRecorder.state !== 'inactive') {
        state.turnRecorder.stop();
      }
      state.isPushRecording = false;
      updateStatus('Thinking...', 'Transcribing your audio...');
      return;
    }
    try {
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
      state.turnChunks = [];
      state.turnRecorder = new MediaRecorder(state.mediaStream, { mimeType: mime });
      state.turnRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) state.turnChunks.push(e.data);
      };
      state.turnRecorder.onstop = async () => {
        if (state.turnChunks.length === 0) return;
        const blob = new Blob(state.turnChunks, { type: mime });
        const audioBase64 = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.readAsDataURL(blob);
        });
        await sendAudioTurnToBackend(audioBase64, mime);
      };
      state.turnRecorder.start();
      state.isPushRecording = true;
      updateStatus('Recording...', 'Tap the mic again when you finish speaking.');
    } catch (err) {
      console.warn('[VoiceSupport] Push-to-talk error:', err.message);
    }
  }

  /**
   * Inits microphone with echo cancellation, noise suppression, and auto-gain control
   */
  async function initMicrophone() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      state.mediaStream = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        state.audioContext = new AudioCtx();
        if (state.audioContext.state === 'suspended') {
          await state.audioContext.resume().catch(() => {});
        }
        state.analyser = state.audioContext.createAnalyser();
        state.analyser.fftSize = 64;
        const source = state.audioContext.createMediaStreamSource(stream);
        source.connect(state.analyser);
        startVisualizer();
      }

      // Setup MediaRecorder for whole-call recording
      state.recordedChunks = [];
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
      state.mediaRecorder = new MediaRecorder(stream, { mimeType: mime });
      state.mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) state.recordedChunks.push(e.data);
      };
      state.mediaRecorder.start(1000);
    } catch (micErr) {
      console.warn('[VoiceSupport] Mic permission denied or unavailable:', micErr.message);
      updateStatus('Mic off (text mode)', 'Allow mic access to talk, or type your question below.');
    }
  }

  /**
   * Animates soundwave on canvas
   */
  function startVisualizer() {
    const canvas = document.getElementById('voiceVisualizerCanvas');
    if (!canvas || !state.analyser) return;
    const ctx = canvas.getContext('2d');
    const bufferLength = state.analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    function draw() {
      if (!state.isCalling) return;
      state.visualizerAnimationId = requestAnimationFrame(draw);
      state.analyser.getByteFrequencyData(dataArray);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const barWidth = (canvas.width / bufferLength) * 2;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const barHeight = (dataArray[i] / 255) * canvas.height;
        ctx.fillStyle = state.isSpeaking ? '#2563EB' : '#10B981';
        ctx.fillRect(x, canvas.height - barHeight, barWidth - 1, barHeight);
        x += barWidth;
      }
    }
    draw();
  }

  /**
   * Inits Web Speech Recognition with half-duplex self-echo protection
   */
  function initSpeechRecognition() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      state.hasSpeechRecognition = false;
      console.log('[VoiceSupport] Web Speech Recognition not available; push-to-talk Whisper STT enabled.');
      return;
    }

    state.hasSpeechRecognition = true;
    const recognition = new SpeechRec();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = state.speechLang;

    recognition.onresult = async (event) => {
      const lastIndex = event.results.length - 1;
      const transcript = event.results[lastIndex][0].transcript.trim();
      if (!transcript || !state.isCalling || state.isMuted || state.isProcessingTurn) return;

      // Drop anything captured while Arya is speaking or during acoustic room-echo cooldown
      if (state.isSpeaking || Date.now() - state.lastSpokeEndedAt < 800) {
        return;
      }

      // Drop speaker bleed that mirrors Arya's previous reply
      if (isLikelySelfEcho(transcript, state.lastAgentReply)) {
        return;
      }

      renderTranscript(transcript, 'user');
      updateStatus('Thinking...', 'Checking your question on Disheera.');
      await sendTurnToBackend(transcript);
    };

    recognition.onerror = (e) => {
      if (e.error !== 'no-speech' && e.error !== 'aborted') {
        console.warn('[VoiceSupport] Speech recognition error:', e.error);
      }
    };

    recognition.onend = () => {
      if (state.isCalling && !state.isMuted && !state.isSpeaking && !state.isProcessingTurn) {
        resumeRecognitionAfterCooldown(350);
      }
    };

    state.speechRecognition = recognition;
    // Do not start listening while the initial greeting is still being spoken
    if (!state.isSpeaking && !state.isMuted) {
      try {
        recognition.start();
      } catch (_) {}
    }
  }

  /**
   * Sends recorded audio blob to backend for Groq Whisper STT + AI reply
   */
  async function sendAudioTurnToBackend(audioBase64, mimeType) {
    if (!state.sessionId || state.isProcessingTurn) return;
    state.isProcessingTurn = true;
    const token = getAuthToken();

    try {
      const apiBase = getApiBase();
      const res = await fetch(`${apiBase}/voice/interact`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          sessionId: state.sessionId,
          audioBase64,
          mimeType,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Could not process your audio.');
      }
      handleTurnResponse(data.data);
    } catch (err) {
      console.error('[VoiceSupport] Audio turn error:', err);
      updateStatus('Could not send audio', err.message);
    } finally {
      state.isProcessingTurn = false;
    }
  }

  function handleTurnResponse(payload) {
    const { replyText, ticketId, ticketDelivered, needsPhonePrompt } = payload || {};
    const phonePrompt = document.getElementById('voicePhonePrompt');
    if (phonePrompt) {
      phonePrompt.style.display = needsPhonePrompt ? 'block' : 'none';
    }
    const ticketBadge = document.getElementById('voiceTicketBadge');
    const ticketText = document.getElementById('voiceTicketText');
    if (ticketId && ticketDelivered !== false) {
      state.activeTicketId = ticketId;
      if (ticketBadge) {
        ticketBadge.style.background = '#ECFDF5';
        ticketBadge.style.borderColor = '#A7F3D0';
        ticketBadge.style.color = '#065F46';
        ticketBadge.style.display = 'block';
      }
      if (ticketText) ticketText.textContent = `Support ticket #${ticketId} saved and sent to WhatsApp`;
    } else if (ticketDelivered === false) {
      if (ticketBadge) {
        ticketBadge.style.background = '#FFFBEB';
        ticketBadge.style.borderColor = '#FDE68A';
        ticketBadge.style.color = '#92400E';
        ticketBadge.style.display = 'block';
      }
      if (ticketText) ticketText.textContent = 'Ticket could not be sent automatically. Contact +91 74990 85045 on WhatsApp.';
    }
    if (replyText) {
      renderTranscript(replyText, 'agent');
      speakText(replyText);
    }
    updateStatus(
      state.hasSpeechRecognition ? 'Listening...' : 'Tap the mic to speak',
      'Ask another question or tap the orb to interrupt.'
    );
  }

  /**
   * Sends conversation turn to backend
   */
  async function sendTurnToBackend(textQuery, phoneUpdate = null) {
    if (!state.sessionId || state.isProcessingTurn) return;
    state.isProcessingTurn = true;
    const token = getAuthToken();

    try {
      const apiBase = getApiBase();
      const res = await fetch(`${apiBase}/voice/interact`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          sessionId: state.sessionId,
          textInput: textQuery,
          phoneUpdate,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Error processing response');
      }

      handleTurnResponse(data.data);
    } catch (err) {
      console.error('[VoiceSupport] Turn processing error:', err);
      updateStatus('Connection issue', err.message);
    } finally {
      state.isProcessingTurn = false;
    }
  }

  /**
   * Submits phone number entered in modal
   */
  function submitPhoneNumber() {
    const input = document.getElementById('voicePhoneInput');
    const val = (input.value || '').trim();
    if (val.length < 10) {
      alert('Please enter a valid 10-digit Indian WhatsApp number.');
      return;
    }
    document.getElementById('voicePhonePrompt').style.display = 'none';
    renderTranscript(`My mobile number is +91 ${val}`, 'user');
    sendTurnToBackend('Please register my ticket with this mobile number', val);
  }

  /**
   * Speaks cleaned text using browser SpeechSynthesis while pausing mic input to prevent self-echo
   */
  function speakText(text) {
    if (!window.speechSynthesis) return;

    const clean = cleanForSpeech(text);
    if (!clean) return;

    state.lastAgentReply = clean;
    state.isSpeaking = true;
    pauseRecognitionForTTS();

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = state.speechLang || 'en-IN';
    utterance.rate = 1.02;

    const voices = window.speechSynthesis.getVoices();
    const langPrefix = utterance.lang.toLowerCase().slice(0, 2);
    const preferredVoice =
      voices.find((v) => v.lang.toLowerCase() === utterance.lang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix) && /india|natural|google|microsoft/i.test(v.name)) ||
      voices.find((v) => /en-in|hi-in|india/i.test(v.lang + ' ' + v.name));
    if (preferredVoice) utterance.voice = preferredVoice;

    const orb = document.getElementById('voiceOrb');
    if (orb) orb.classList.add('speaking');
    updateStatus('Arya speaking...', 'Tap the orb to interrupt.');

    const finishSpeaking = () => {
      state.isSpeaking = false;
      state.lastSpokeEndedAt = Date.now();
      if (orb) orb.classList.remove('speaking');
      if (state.isCalling && !state.isMuted) {
        updateStatus(
          state.hasSpeechRecognition ? 'Listening...' : 'Tap the mic to speak',
          state.hasSpeechRecognition ? 'Speak your question now.' : 'Type below or tap the blue mic button.'
        );
      }
      resumeRecognitionAfterCooldown(650);
    };

    utterance.onstart = () => {
      state.isSpeaking = true;
      pauseRecognitionForTTS();
      if (orb) orb.classList.add('speaking');
    };
    utterance.onend = finishSpeaking;
    utterance.onerror = finishSpeaking;

    window.speechSynthesis.speak(utterance);
  }

  /**
   * Renders a transcript bubble in the modal
   */
  function renderTranscript(text, speaker) {
    const box = document.getElementById('voiceTranscriptBox');
    if (!box) return;

    const bubble = document.createElement('div');
    bubble.className = `voice-bubble ${speaker}`;
    bubble.textContent = text;
    box.appendChild(bubble);
    box.scrollTop = box.scrollHeight;
  }

  /**
   * Toggles microphone mute
   */
  function toggleMute() {
    if (!state.mediaStream) return;
    state.isMuted = !state.isMuted;
    state.mediaStream.getAudioTracks().forEach((track) => {
      track.enabled = !state.isMuted;
    });

    const muteBtn = document.getElementById('voiceMuteBtn');
    if (state.isMuted) {
      pauseRecognitionForTTS();
      muteBtn.classList.add('active');
      muteBtn.innerHTML = `
        <svg id="voiceMuteIcon" width="20" height="20" viewBox="0 0 16 16" fill="currentColor">
          <path d="M13 8c0 .564-.094 1.107-.266 1.613l-.814-.814A4.02 4.02 0 0 0 12 8V7a.5.5 0 0 1 1 0v1zm-5 4c.818 0 1.578-.245 2.212-.667l.718.719a4.973 4.973 0 0 1-2.43.923V15h3a.5.5 0 0 1 0 1h-7a.5.5 0 0 1 0-1h3v-2.025A5 5 0 0 1 3 8V7a.5.5 0 0 1 1 0v1a4 4 0 0 0 4 4zm3-9v4.879L5.12 2.12A3 3 0 0 1 11 3zM2.854.146a.5.5 0 1 1 .708.708l12 12a.5.5 0 0 1-.708.708l-2.09-2.09A5.968 5.968 0 0 1 8 13.975V15h-3a.5.5 0 0 1 0-1h3v-1.025A5 5 0 0 1 3 8V7a.5.5 0 0 1 1 0v1a4 4 0 0 0 2.086 3.5l-1.09-1.09A3 3 0 0 1 5 7V4.414L2.854 2.268a.5.5 0 0 1 0-.708z"/>
        </svg>
      `;
      updateStatus('Microphone muted', 'Click the mic icon to resume speaking.');
    } else {
      muteBtn.classList.remove('active');
      muteBtn.innerHTML = `
        <svg id="voiceMuteIcon" width="20" height="20" viewBox="0 0 16 16" fill="currentColor">
          <path d="M3.5 6.5A.5.5 0 0 1 4 7v1a4 4 0 0 0 8 0V7a.5.5 0 0 1 1 0v1a5 5 0 0 1-4.5 4.975V15h3a.5.5 0 0 1 0 1h-7a.5.5 0 0 1 0-1h3v-2.025A5 5 0 0 1 3 8V7a.5.5 0 0 1 .5-.5z"/>
          <path d="M10 8a2 2 0 1 1-4 0V3a2 2 0 1 1 4 0v5z"/>
        </svg>
      `;
      if (state.speechRecognition && !state.isSpeaking && !state.isProcessingTurn) {
        try { state.speechRecognition.start(); } catch (_) {}
      }
      updateStatus('Listening...', 'Ask your question.');
    }
  }

  /**
   * Ends call session and commits CallLog
   */
  async function endCall() {
    if (!state.isCalling) {
      const modal = document.getElementById('voiceSupportCallModal');
      if (modal) modal.classList.remove('active');
      return;
    }

    state.isCalling = false;
    state.isSpeaking = false;
    state.lastAgentReply = '';
    updateStatus('Concluded', 'Saving call recording and logs...');

    if (window.speechSynthesis) window.speechSynthesis.cancel();
    pauseRecognitionForTTS();
    if (state.visualizerAnimationId) cancelAnimationFrame(state.visualizerAnimationId);

    // Stop MediaRecorder and wait for final chunk flush before reading recordedChunks
    let audioBase64 = null;
    if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
      try {
        await new Promise((resolve) => {
          const prevOnStop = state.mediaRecorder.onstop;
          state.mediaRecorder.onstop = (e) => {
            if (typeof prevOnStop === 'function') prevOnStop(e);
            resolve();
          };
          setTimeout(resolve, 600);
          state.mediaRecorder.stop();
        });
        if (state.recordedChunks.length > 0) {
          const blob = new Blob(state.recordedChunks, { type: 'audio/webm' });
          audioBase64 = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.readAsDataURL(blob);
          });
        }
      } catch (recErr) {
        console.warn('[VoiceSupport] Error finalising audio recording blob:', recErr.message);
      }
    }

    // Stop tracks
    if (state.mediaStream) {
      state.mediaStream.getTracks().forEach((t) => t.stop());
    }

    // Call End API
    try {
      const token = getAuthToken();
      const apiBase = getApiBase();
      if (state.sessionId && token) {
        await fetch(`${apiBase}/voice/session/end`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            sessionId: state.sessionId,
            audioBase64,
          }),
        });
      }
    } catch (endErr) {
      console.warn('[VoiceSupport] Session end API sync warning:', endErr.message);
    }

    // Reset state & close modal
    state.sessionId = null;
    const modal = document.getElementById('voiceSupportCallModal');
    if (modal) modal.classList.remove('active');
  }

  function updateStatus(title, subtitle) {
    const t = document.getElementById('voiceStatusText');
    const s = document.getElementById('voiceSubstatusText');
    if (t) t.textContent = title;
    if (s) s.textContent = subtitle || '';
  }

  // Public Interface
  window.DisheeraVoiceAgent = {
    startCall,
    endCall,
    toggleMute,
  };

  // Auto-Initialize on DOM Ready (Support Desk tab/page only)
  document.addEventListener('DOMContentLoaded', () => {
    const isSupportPage =
      /(^|\/)support(\.html)?$/i.test(window.location.pathname || '') ||
      Boolean(document.querySelector('[data-voice-call="true"], #startBrowserVoiceCallBtn'));
    if (!isSupportPage) return;

    injectStyles();
    injectModalDOM();
    injectFloatingButton();

    // Attach to any page buttons with data-voice-call attribute
    document.querySelectorAll('[data-voice-call="true"], #startBrowserVoiceCallBtn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        startCall();
      });
    });
  });
})();
