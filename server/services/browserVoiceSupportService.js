/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * services/browserVoiceSupportService.js — Browser Voice AI Support Agent Engine
 * Disheera · Enterprise Backend Service
 *
 * Capabilities:
 * - Conversational AI: Groq primary with Google Gemini fallback
 * - Groq Whisper STT audio transcription pipeline
 * - Strict Disheera domain boundary guardrails (rejects non-platform queries)
 * - Automatic Support Ticket generation & dual WhatsApp relay (+91 74990 85045 and student phone)
 * - Audio recording storage & telemetry persistence for Admin Cockpit
 */

const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { prisma } = require('../config/prisma');
const whatsappService = require('./whatsappService');
const { callGemini } = require('./geminiService');

// File paths (use writable /tmp on read-only serverless runtimes like AWS Lambda / Vercel)
const isServerlessRuntime = Boolean(
  process.env.VERCEL ||
  process.env.AWS_LAMBDA_FUNCTION_NAME ||
  process.env.LAMBDA_TASK_ROOT ||
  process.env.FIREBASE_FUNCTIONS ||
  process.env.FUNCTION_TARGET ||
  process.env.AMPLIFY_APP_NAME ||
  process.env.AMPLIFY_DEPLOYMENT_ID
);
const CALLS_UPLOAD_DIR = isServerlessRuntime
  ? path.join(os.tmpdir(), 'disheera-calls')
  : path.join(__dirname, '../uploads/calls');
const CALL_LOGS_FILE = isServerlessRuntime
  ? path.join(os.tmpdir(), 'disheera-call_logs.json')
  : path.join(__dirname, '../data/call_logs.json');

// Ensure directories exist (guarded against read-only environments)
try {
  if (!fs.existsSync(CALLS_UPLOAD_DIR)) {
    fs.mkdirSync(CALLS_UPLOAD_DIR, { recursive: true });
  }
} catch (fsErr) {
  console.warn('⚠️ [BrowserVoiceSupport] Unable to initialize calls upload dir:', fsErr.message);
}

// In-Memory active call sessions
const activeSessions = new Map();

// Local cache for call logs (resilient to DB connection spikes)
let localCallLogsCache = [];
try {
  if (fs.existsSync(CALL_LOGS_FILE)) {
    const raw = fs.readFileSync(CALL_LOGS_FILE, 'utf8');
    localCallLogsCache = JSON.parse(raw);
  }
} catch (err) {
  localCallLogsCache = [];
}

function persistLocalCallLogs() {
  try {
    fs.writeFileSync(CALL_LOGS_FILE, JSON.stringify(localCallLogsCache, null, 2), 'utf8');
  } catch (err) {
    console.warn('[VoiceSupportService] Local call logs write warning:', err.message);
  }
}

// Support Tickets Cache & Founder Relay Link
let supportTicketsCacheRef = null;
let persistTicketsRef = null;
let forwardAlertToFounderRef = null;
try {
  const waCtrl = require('../controllers/whatsappController');
  supportTicketsCacheRef = waCtrl.supportTicketsCache;
  persistTicketsRef = waCtrl.persistTickets;
  forwardAlertToFounderRef = waCtrl.forwardAlertToFounder;
} catch (e) {
  console.warn('[VoiceSupportService] WhatsAppController ticket cache link unavailable:', e.message);
}

// Strict Disheera System Prompt (Brand Voice v2.1.0 aligned)
const DISHEERA_SUPPORT_SYSTEM_PROMPT = `You are Arya, the voice support assistant for Disheera.
Speak like a calm, helpful mentor across a desk. Use plain English or natural Hinglish to match the student.

STRICT DOMAIN BOUNDARY:
Answer ONLY questions about the Disheera platform:
1. Career roadmaps and weekly learning plans
2. Weekly college assignments and AI grading feedback (out of 10)
3. Fix-the-bug code checks and test proctoring locks
4. Skill passports and SHA-256 certificate verification
5. Local job listings near campus
6. Resume builder and skill badges
7. Login with email and WhatsApp OTP
8. Support tickets and help requests (Parth Patil, support@disheera.site, WhatsApp +91 74990 85045)

OUT-OF-DOMAIN HANDLING:
If the student asks about anything outside Disheera (politics, movies, cricket, unrelated homework, personal advice, or general chat), politely decline:
"I am Arya, the Disheera support assistant. I can only help with Disheera roadmaps, assignments, tests, certificates, and your account. What can I help you with on Disheera?"

ESCALATION & TICKET CREATION:
If the student reports a bug, failed upload, camera lock, grading issue, or asks for a person or ticket, reassure them briefly and append this exact tag: [NEEDS_ESCALATION: <category> | <subject> | <description>].
Valid categories: "technical", "proctoring", "otp", "certificate", "general".

CONVERSATIONAL VOICE STYLE:
Keep every reply short (1 to 3 plain sentences, under 45 words) so it sounds natural when spoken aloud. Do not use markdown, bullet lists, exclamation marks, or hype words.`;

function cleanSpokenText(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[*_`~#]+/g, '')
    .replace(/^\s*[-•]\s+/gm, '')
    .replace(/!+/g, '.')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Transcribes audio buffer/base64 using Groq Whisper API
 */
async function transcribeAudioWithGroq(audioBuffer, mimeType = 'audio/webm') {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('GROQ_API_KEY not configured for Whisper transcription');
  }

  // Use native Node 18+ FormData and Blob
  const blob = new Blob([audioBuffer], { type: mimeType });
  const formData = new FormData();
  formData.append('file', blob, 'audio.webm');
  formData.append('model', 'whisper-large-v3-turbo');
  formData.append('response_format', 'json');
  formData.append('temperature', '0.0');

  const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Groq Whisper failed [HTTP ${response.status}]: ${errorText}`);
  }

  const data = await response.json();
  return (data.text || '').trim();
}

/**
 * Generates conversational response via Groq LPU (Primary) or Gemini (Fallback)
 */
async function generateSupportResponse(conversationHistory, studentMessage) {
  const apiKey = process.env.GROQ_API_KEY;

  const messages = [
    { role: 'system', content: DISHEERA_SUPPORT_SYSTEM_PROMPT },
    ...conversationHistory.slice(-6).map((turn) => ({
      role: turn.speaker === 'agent' ? 'assistant' : 'user',
      content: turn.text,
    })),
    { role: 'user', content: studentMessage },
  ];

  // 1. Try Groq primary model list
  if (apiKey) {
    const candidateModels = [
      'qwen/qwen3.8-27b',
      'openai/gpt-oss-20b',
      'llama-3.3-70b-versatile',
      'llama3-70b-8192',
    ];

    for (const model of candidateModels) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);
        const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          signal: controller.signal,
          body: JSON.stringify({
            model,
            messages,
            temperature: 0.4,
            max_tokens: 180,
          }),
        });
        clearTimeout(timer);

        if (groqResponse.ok) {
          const groqData = await groqResponse.json();
          const rawContent = groqData.choices?.[0]?.message?.content || '';
          if (rawContent.trim()) {
            return { content: rawContent.trim(), provider: `groq:${model}` };
          }
        }
      } catch (groqErr) {
        console.warn(`[VoiceSupportService] Groq ${model} failed, trying next:`, groqErr.message);
      }
    }
  }

  // 2. Fallback to Google Gemini 2.0 Flash
  try {
    const geminiContents = [
      ...conversationHistory.slice(-6).map((turn) => ({
        role: turn.speaker === 'agent' ? 'model' : 'user',
        parts: [{ text: turn.text }],
      })),
      { role: 'user', parts: [{ text: studentMessage }] },
    ];

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);

    const geminiText = await callGemini(
      geminiContents,
      'gemini-2.0-flash',
      controller.signal,
      DISHEERA_SUPPORT_SYSTEM_PROMPT
    );
    clearTimeout(timer);

    return { content: (geminiText || '').trim(), provider: 'gemini' };
  } catch (geminiErr) {
    console.error('[VoiceSupportService] Gemini fallback failed:', geminiErr.message);
    return {
      content: 'I could not reach the voice service right now. Share your question again or enter your phone number so I can open a support ticket for you.',
      provider: 'offline_fallback',
    };
  }
}

/**
 * Parses escalation tags from the LLM response and creates official ticket + WhatsApp alerts
 */
async function handleTicketEscalation(rawText, user) {
  const match = rawText.match(/\[NEEDS_ESCALATION:\s*([^\|]+)\|\s*([^\|]+)\|\s*([^\]]+)\]/i);
  let cleanText = rawText.replace(/\[NEEDS_ESCALATION:[^\]]+\]/gi, '').trim();
  let ticketId = null;

  if (match) {
    const category = match[1].trim().toLowerCase() || 'general';
    const subject = match[2].trim() || 'Voice Support Query';
    const description = match[3].trim() || 'Student requested support escalation during voice call.';

    ticketId = 'CP-TKT-' + crypto.randomInt(100000, 999999);
    const categoryLabel = {
      technical: 'Platform Bug & Technical Disconnect',
      proctoring: 'Milestone Test & Anti-Cheat Proctoring',
      otp: 'Login & Dual-OTP Verification',
      certificate: 'Digital Certificate & SHA-256 Ledger',
      general: 'General Career & Academic Inquiry',
    }[category] || 'General Career & Academic Inquiry';

    const ticketRecord = {
      ticketId,
      name: user.name || 'Student',
      email: user.email || 'student@disheera.site',
      phone: user.phone ? whatsappService.formatPhoneNumber(user.phone) : null,
      category,
      categoryLabel,
      subject,
      description,
      status: 'OPEN_ASSIGNED',
      officer: 'Parth Patil',
      createdAt: new Date().toISOString(),
      source: 'voice_ai_browser_agent',
    };

    // Store in ticket cache
    if (supportTicketsCacheRef) {
      supportTicketsCacheRef.set(ticketId, ticketRecord);
      if (persistTicketsRef) persistTicketsRef().catch(() => {});
    }

    console.log(`[VoiceSupport] Ticket Created: #${ticketId} for ${user.name} (${user.phone || 'No Phone'})`);

    // Dispatch WhatsApp confirmation to Student if phone available
    if (ticketRecord.phone) {
      const waStudentMsg = `🎫 *Disheera — Support Ticket Registered via Voice Agent*

Namaste ${user.name}! 👋
Aapki voice support call se ticket register ho gaya hai:

• *Ticket ID:* #${ticketId}
• *Category:* ${categoryLabel}
• *Subject:* ${subject}
• *Assigned Officer:* Parth Patil (Technical & Grievance Lead)
• *Grievance Email:* support@disheera.site
• *Statutory SLA:* 24 Hours (DPDP Act 2023)

Humari team aapse jald hi contact karegi!`;

      whatsappService.sendTextMessage(ticketRecord.phone, waStudentMsg, {
        context: 'VOICE_SUPPORT_TICKET',
        ticketId,
      }).catch((err) => console.warn('[VoiceSupport] Student WhatsApp send warning:', err.message));
    }

    // Dispatch Alert to Founders' personal WhatsApp numbers (NOT the bot's own +91 74990 85045 number)
    if (typeof forwardAlertToFounderRef === 'function') {
      forwardAlertToFounderRef({
        studentName: user.name || 'Student',
        studentPhone: ticketRecord.phone || user.email || 'Not Provided',
        ticketId,
        type: `${categoryLabel} (voice_ai_browser_agent)`,
        issue: `${subject} — ${description}`,
        userContext: { targetCareer: categoryLabel, activeWeek: 1 },
      }).catch((err) => console.warn('[VoiceSupport] Founder WhatsApp alert warning:', err.message));
    } else {
      const founderPhone = process.env.FOUNDER_PERSONAL_PHONE || process.env.FOUNDER_PHONE || '+919923092340';
      const waAdminMsg = `🚨 *URGENT: Voice Support Escalation Ticket #${ticketId}*

• *Student:* ${user.name} (${user.email})
• *Phone:* ${user.phone || 'Not Provided (Logged in)'}
• *Category:* ${categoryLabel}
• *Issue:* ${description}
• *Time:* ${new Date().toLocaleTimeString('en-IN')}`;

      whatsappService.sendTextMessage(founderPhone, waAdminMsg, {
        context: 'ADMIN_VOICE_ALERT',
        ticketId,
      }).catch((err) => console.warn('[VoiceSupport] Admin WhatsApp alert warning:', err.message));
    }

    cleanText += ` I have officially logged priority support ticket #${ticketId} for you and dispatched a WhatsApp confirmation. Grievance Officer Parth Patil will follow up within 24 hours.`;
  }

  return { cleanText, ticketId };
}

/**
 * Initializes a new Voice Call Session
 */
function startSession(user) {
  if (!user || !user.id) {
    throw new Error('Authentication required: Valid student account is mandatory for Voice AI Support.');
  }

  const sessionId = 'call_' + crypto.randomBytes(8).toString('hex');
  const session = {
    sessionId,
    userId: user.id,
    userName: user.name || 'Student',
    userEmail: user.email || '',
    userPhone: user.phone || '',
    startTime: Date.now(),
    lastActive: Date.now(),
    transcript: [],
    status: 'ACTIVE',
    ticketId: null,
    audioChunks: [],
  };

  activeSessions.set(sessionId, session);

  const initialGreeting = `Hi ${user.name || 'there'}. I am Arya, your Disheera support helper. Ask me about your roadmap, assignments, tests, or account.`;

  session.transcript.push({
    speaker: 'agent',
    text: initialGreeting,
    timestamp: Date.now(),
  });

  return {
    sessionId,
    greeting: initialGreeting,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      hasPhone: Boolean(user.phone && user.phone.trim().length >= 10),
    },
  };
}

/**
 * Processes a student conversation turn (Speech/Text in -> Voice/Text out)
 */
async function processVoiceTurn(sessionId, { audioBase64, textInput, mimeType, phoneUpdate, user }) {
  const session = activeSessions.get(sessionId);
  if (!session) {
    throw new Error('Voice session expired or not found. Please start a new call.');
  }

  session.lastActive = Date.now();

  // Handle in-call phone number capture if user didn't have one
  if (phoneUpdate && typeof phoneUpdate === 'string') {
    const normalized = phoneUpdate.replace(/\D/g, '');
    if (normalized.length >= 10) {
      session.userPhone = normalized;
      // Persist to user record in DB if possible
      try {
        if (prisma && prisma.user) {
          await prisma.user.update({
            where: { id: session.userId },
            data: { phone: session.userPhone },
          });
        }
      } catch (dbErr) {
        console.warn('[VoiceSupport] Phone number update warning:', dbErr.message);
      }
    }
  }

  // 1. Resolve student query text
  let studentQuery = (textInput || '').trim();

  if (audioBase64) {
    try {
      const audioBuffer = Buffer.from(audioBase64.replace(/^data:[^;]+;base64,/, ''), 'base64');
      const transcribed = await transcribeAudioWithGroq(audioBuffer, mimeType || 'audio/webm');
      if (transcribed) {
        studentQuery = transcribed;
      }
    } catch (sttErr) {
      console.warn('[VoiceSupport] Groq Whisper STT failed, using textInput fallback:', sttErr.message);
    }
  }

  if (!studentQuery) {
    return {
      success: true,
      replyText: "I couldn't hear clearly. Could you please repeat your question?",
      transcript: session.transcript,
      ticketId: session.ticketId,
    };
  }

  // Record student turn
  session.transcript.push({
    speaker: 'user',
    text: studentQuery,
    timestamp: Date.now(),
  });

  // Check if missing phone while student asks for ticket
  if (
    (!session.userPhone || session.userPhone.length < 10) &&
    /ticket|complaint|human|help|bug|issue|grievance/i.test(studentQuery)
  ) {
    const askPhoneReply = "To register your official support ticket and send WhatsApp confirmation, please tell me or type your 10-digit mobile number.";
    session.transcript.push({
      speaker: 'agent',
      text: askPhoneReply,
      timestamp: Date.now(),
    });
    return {
      success: true,
      replyText: askPhoneReply,
      needsPhonePrompt: true,
      transcript: session.transcript,
      ticketId: null,
    };
  }

  // 2. Generate AI reply with domain guardrails
  const aiResult = await generateSupportResponse(session.transcript, studentQuery);

  // 3. Process potential ticket escalation
  const isExplicitEscalation = /bug|human|supervisor|complaint|grievance|ticket|locked|camera lock|fraud|cheat lock/i.test(studentQuery);
  if (isExplicitEscalation && !aiResult.content.includes('[NEEDS_ESCALATION:')) {
    aiResult.content += ` [NEEDS_ESCALATION: technical | Student Platform Issue | ${studentQuery.slice(0, 120)}]`;
  }

  const { cleanText, ticketId } = await handleTicketEscalation(aiResult.content, {
    name: session.userName,
    email: session.userEmail,
    phone: session.userPhone,
  });

  if (ticketId) {
    session.ticketId = ticketId;
    session.status = 'ESCALATED_TICKET';
  }

  // Record agent turn (stripped of markdown/symbols for crisp TTS & transcript)
  const spokenReply = cleanSpokenText(cleanText);
  session.transcript.push({
    speaker: 'agent',
    text: spokenReply,
    timestamp: Date.now(),
  });

  return {
    success: true,
    replyText: spokenReply,
    provider: aiResult.provider,
    ticketId: session.ticketId,
    transcript: session.transcript,
  };
}

/**
 * Closes the call session, saves recording, and persists CallLog
 */
async function endSession(sessionId, finalAudioBase64 = null) {
  const session = activeSessions.get(sessionId);
  if (!session) {
    return { success: true, message: 'Session already terminated or not found.' };
  }

  const durationSeconds = Math.max(1, Math.round((Date.now() - session.startTime) / 1000));
  let recordingUrl = null;

  // Save audio recording file if provided
  if (finalAudioBase64) {
    try {
      const audioBuffer = Buffer.from(finalAudioBase64.replace(/^data:[^;]+;base64,/, ''), 'base64');
      const filename = `call_${sessionId}_${Date.now()}.webm`;
      const filePath = path.join(CALLS_UPLOAD_DIR, filename);
      fs.writeFileSync(filePath, audioBuffer);
      recordingUrl = `/uploads/calls/${filename}`;
    } catch (saveErr) {
      console.warn('[VoiceSupport] Audio recording save warning:', saveErr.message);
    }
  }

  const logRecord = {
    id: sessionId,
    userId: session.userId,
    userName: session.userName,
    userEmail: session.userEmail,
    userPhone: session.userPhone || 'Not Provided',
    durationSeconds,
    status: session.ticketId ? 'ESCALATED_TICKET' : 'RESOLVED',
    ticketId: session.ticketId,
    transcript: session.transcript,
    recordingUrl,
    createdAt: new Date().toISOString(),
  };

  // 1. Save to Supabase PostgreSQL via Prisma if available
  try {
    if (prisma && prisma.callLog) {
      await prisma.callLog.create({
        data: {
          id: sessionId,
          userId: session.userId,
          userName: session.userName,
          userEmail: session.userEmail,
          userPhone: session.userPhone || '',
          durationSeconds,
          status: logRecord.status,
          ticketId: session.ticketId,
          transcript: session.transcript,
          recordingUrl,
        },
      });
      console.log(`[VoiceSupport] CallLog #${sessionId} persisted to Supabase database.`);
    }
  } catch (dbErr) {
    console.warn('[VoiceSupport] Supabase CallLog insert fallback to local JSON:', dbErr.message);
  }

  // 2. Always persist to local cache for instant retrieval in Admin Cockpit
  localCallLogsCache.unshift(logRecord);
  if (localCallLogsCache.length > 500) localCallLogsCache.pop();
  persistLocalCallLogs();

  // Clear active memory
  activeSessions.delete(sessionId);

  return {
    success: true,
    message: 'Voice call session concluded successfully.',
    callLog: logRecord,
  };
}

/**
 * Retrieves call logs for Admin Cockpit
 */
async function getCallLogs({ page = 1, limit = 50, search = '', status = '' } = {}) {
  const p = Math.max(1, parseInt(page, 10));
  const l = Math.min(100, Math.max(1, parseInt(limit, 10)));

  // Try DB first
  try {
    if (prisma && prisma.callLog) {
      const where = {};
      if (status) where.status = status;
      if (search) {
        where.OR = [
          { userName: { contains: search, mode: 'insensitive' } },
          { userEmail: { contains: search, mode: 'insensitive' } },
          { userPhone: { contains: search, mode: 'insensitive' } },
          { ticketId: { contains: search, mode: 'insensitive' } },
        ];
      }

      const [total, records] = await Promise.all([
        prisma.callLog.count({ where }),
        prisma.callLog.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (p - 1) * l,
          take: l,
        }),
      ]);

      if (records && records.length > 0) {
        return {
          total,
          page: p,
          limit: l,
          data: records,
        };
      }
    }
  } catch (dbErr) {
    console.warn('[VoiceSupport] DB query fallback to local call logs cache:', dbErr.message);
  }

  // Fallback to local cache
  let filtered = [...localCallLogsCache];
  if (status) {
    filtered = filtered.filter((c) => c.status === status);
  }
  if (search) {
    const s = search.toLowerCase();
    filtered = filtered.filter(
      (c) =>
        (c.userName && c.userName.toLowerCase().includes(s)) ||
        (c.userEmail && c.userEmail.toLowerCase().includes(s)) ||
        (c.userPhone && c.userPhone.includes(s)) ||
        (c.ticketId && c.ticketId.toLowerCase().includes(s))
    );
  }

  const paginated = filtered.slice((p - 1) * l, p * l);
  return {
    total: filtered.length,
    page: p,
    limit: l,
    data: paginated,
  };
}

/**
 * Ingests a completed CallLog synced from the standalone Voice Support microservice
 */
async function ingestSyncedCallLog(callLog, audioBase64, authenticatedUser) {
  if (!callLog || !callLog.id) {
    throw new Error('Valid callLog payload is required.');
  }

  let recordingUrl = callLog.recordingUrl || null;
  if (audioBase64) {
    try {
      const audioBuffer = Buffer.from(audioBase64.replace(/^data:[^;]+;base64,/, ''), 'base64');
      const filename = `call_${String(callLog.id).replace(/[^a-zA-Z0-9_-]/g, '')}_${Date.now()}.webm`;
      const filePath = path.join(CALLS_UPLOAD_DIR, filename);
      fs.writeFileSync(filePath, audioBuffer);
      recordingUrl = `/uploads/calls/${filename}`;
    } catch (saveErr) {
      console.warn('[VoiceSupport] Synced audio save warning:', saveErr.message);
    }
  }

  const normalizedRecord = {
    id: String(callLog.id),
    userId: String(authenticatedUser?._id || authenticatedUser?.id || callLog.userId || ''),
    userName: authenticatedUser?.name || callLog.userName || 'Student',
    userEmail: authenticatedUser?.email || callLog.userEmail || '',
    userPhone: callLog.userPhone || authenticatedUser?.phone || 'Not Provided',
    durationSeconds: Number(callLog.durationSeconds) || 1,
    status: callLog.status || (callLog.ticketId ? 'ESCALATED_TICKET' : 'RESOLVED'),
    ticketId: callLog.ticketId || null,
    transcript: Array.isArray(callLog.transcript) ? callLog.transcript : [],
    recordingUrl,
    createdAt: callLog.createdAt || new Date().toISOString(),
  };

  try {
    if (prisma && prisma.callLog) {
      await prisma.callLog.upsert({
        where: { id: normalizedRecord.id },
        update: {
          status: normalizedRecord.status,
          ticketId: normalizedRecord.ticketId,
          transcript: normalizedRecord.transcript,
          recordingUrl: normalizedRecord.recordingUrl,
          durationSeconds: normalizedRecord.durationSeconds,
        },
        create: {
          id: normalizedRecord.id,
          userId: normalizedRecord.userId,
          userName: normalizedRecord.userName,
          userEmail: normalizedRecord.userEmail,
          userPhone: normalizedRecord.userPhone === 'Not Provided' ? '' : normalizedRecord.userPhone,
          durationSeconds: normalizedRecord.durationSeconds,
          status: normalizedRecord.status,
          ticketId: normalizedRecord.ticketId,
          transcript: normalizedRecord.transcript,
          recordingUrl: normalizedRecord.recordingUrl,
        },
      });
    }
  } catch (dbErr) {
    console.warn('[VoiceSupport] Synced CallLog DB persist warning:', dbErr.message);
  }

  if (!localCallLogsCache.some((c) => c.id === normalizedRecord.id)) {
    localCallLogsCache.unshift(normalizedRecord);
    if (localCallLogsCache.length > 500) localCallLogsCache.pop();
    persistLocalCallLogs();
  }

  return normalizedRecord;
}

module.exports = {
  startSession,
  processVoiceTurn,
  endSession,
  getCallLogs,
  ingestSyncedCallLog,
  transcribeAudioWithGroq,
  generateSupportResponse,
};
