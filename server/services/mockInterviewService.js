/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * services/mockInterviewService.js — AI Interactive Technical & Behavioral Mock Interviewer
 *
 * Powers speech/text interviews for Career GPS Step 9.
 * Disheera · Enterprise Backend Service
 */

const { callGemini } = require('./geminiService');
const { callGroq } = require('./groqService');
const Career = require('../models/Career');

// Curated question bank per role for zero-latency, high-reliability interview generation
const ROLE_QUESTION_BANKS = {
  frontend: [
    {
      question: "Explain how the browser's Critical Rendering Path works from receiving HTML to painting pixels, and how you would optimize Largest Contentful Paint (LCP).",
      questionType: "technical_deep_dive",
      rubric: "Look for DOM/CSSOM construction, render tree, layout/reflow, paint, and practical optimizations like preloading, code splitting, or image sizing."
    },
    {
      question: "Walk me through how you manage complex asynchronous state and client-side caching in a React or modern JavaScript application.",
      questionType: "architecture",
      rubric: "Look for explanation of React Query / SWR / Redux Toolkit, handling race conditions, loading/error states, and memoization."
    },
    {
      question: "Describe a real situation where you diagnosed and fixed a front-end performance bottleneck or visual layout regression under tight deadlines.",
      questionType: "behavioral_star",
      rubric: "Look for structured STAR response: Situation, Task, Action taken with DevTools/profiler, and quantifiable Result."
    }
  ],
  backend: [
    {
      question: "How would you design a scalable, idempotent REST API endpoint for processing financial transactions or order checkouts?",
      questionType: "technical_deep_dive",
      rubric: "Look for idempotency keys, database transactions/ACID, locking strategies, race condition prevention, and retry mechanisms."
    },
    {
      question: "Explain the difference between indexing strategies in relational vs document databases, and how an unindexed query impacts query execution plans.",
      questionType: "database_architecture",
      rubric: "Look for B-Tree indices, compound indices, full table/collection scans vs index scans, and memory impact."
    },
    {
      question: "Tell me about a time you encountered a production bug, server memory leak, or rate-limiting incident. How did you diagnose and resolve it?",
      questionType: "behavioral_star",
      rubric: "STAR format demonstrating systematic debugging, logs/telemetry inspection, root cause discovery, and mitigation."
    }
  ],
  fullstack: [
    {
      question: "How do you architect end-to-end authentication and token security across a single-page app and microservice backend (JWT vs HTTP-only cookies, refresh rotation)?",
      questionType: "security_architecture",
      rubric: "Look for XSS/CSRF mitigation, HTTP-only secure cookies, short-lived access tokens, refresh token rotation, and CORS."
    },
    {
      question: "Walk through an end-to-end feature you built: from database schema design and API routes to frontend state and UI responsiveness.",
      questionType: "system_design",
      rubric: "Clear architectural thinking across data modeling, API contracts, frontend component hierarchy, and error boundaries."
    },
    {
      question: "Describe a project where you had to balance building features rapidly against code maintainability, technical debt, and test coverage.",
      questionType: "behavioral_star",
      rubric: "Demonstrates maturity, pragmatic trade-offs, modular design, and prioritization of core user value."
    }
  ]
};

/**
 * Generates 3 interview questions for the candidate based on target role.
 */
async function generateInterviewQuestions(targetRole = 'Full-Stack Developer', userSkills = []) {
  const roleLower = String(targetRole).toLowerCase();
  let roleKey = 'fullstack';
  if (roleLower.includes('front') || roleLower.includes('web') || roleLower.includes('ui')) roleKey = 'frontend';
  else if (roleLower.includes('back') || roleLower.includes('node') || roleLower.includes('python') || roleLower.includes('data')) roleKey = 'backend';

  const defaultBank = ROLE_QUESTION_BANKS[roleKey] || ROLE_QUESTION_BANKS.fullstack;

  // Attempt dynamic AI personalization with fast timeout fallback
  try {
    const skillsList = userSkills.map(s => s.name || s.displayName).join(', ');
    const prompt = `You are a Principal Engineer and empathetic technical interviewer conducting a realistic 1-on-1 interview for "${targetRole}".
Candidate proven skills: ${skillsList || 'JavaScript, React, Node.js, SQL, Git'}.

Generate exactly 3 clear, conversational interview questions tailored for voice delivery:
1. Technical deep dive on one of their core skills.
2. System Architecture & practical trade-offs relevant to ${targetRole}.
3. Behavioral STAR engineering scenario focused on ownership, collaboration, and outcome.

Return ONLY a valid JSON array of 3 objects with schema:
[
  {
    "question": "<Conversational, clear interview question suitable for voice delivery>",
    "questionType": "technical" | "architecture" | "behavioral",
    "rubric": "<Brief key concepts a strong candidate should cover>"
  }
]
No markdown formatting, return pure JSON.`;

    const aiCall = (async () => {
      try {
        return await callGroq([
          { role: 'system', content: 'You are an expert technical interviewer. Output valid JSON only.' },
          { role: 'user', content: prompt }
        ]);
      } catch (_) {
        return await callGemini([{ role: 'user', parts: [{ text: prompt }] }]);
      }
    })();

    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('AI interview generation timeout')), 3500)
    );

    const aiRes = await Promise.race([aiCall, timeoutPromise]);

    if (aiRes) {
      const cleaned = String(aiRes).replace(/^```json/i, '').replace(/^```/, '').replace(/```$/, '').trim();
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed) && parsed.length >= 3) {
        return parsed.slice(0, 3);
      }
    }
  } catch (err) {
    console.warn('[mockInterviewService] Falling back to vetted question bank:', err.message);
  }

  return defaultBank;
}

function normalizeEvalTokens(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

function detectNonAnswerOrEcho(question, answer) {
  const rawAns = String(answer || '').trim();
  const normQ = String(question || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const normA = rawAns.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

  if (!normA || rawAns.length < 15) {
    return {
      isInvalid: true,
      reason: 'too_brief',
      feedback: 'Response is too brief to evaluate. Explain your architecture, debugging steps, or STAR example in at least a few sentences.',
      modelAnswer: 'Provide your own explanation first to unlock a tailored benchmark answer.'
    };
  }

  const qTokens = normalizeEvalTokens(question);
  const aTokens = normalizeEvalTokens(rawAns);
  const uniqueATokens = new Set(aTokens);

  if (aTokens.length < 4 || uniqueATokens.size < 3) {
    return {
      isInvalid: true,
      reason: 'gibberish_or_filler',
      feedback: 'No substantive answer detected. Please share a meaningful technical or behavioral response rather than repeated filler words.',
      modelAnswer: 'Provide your own explanation first to unlock a tailored benchmark answer.'
    };
  }

  if (normQ && (normA === normQ || (normQ.includes(normA) && normA.length >= 25) || (normA.includes(normQ) && normA.length - normQ.length < 30))) {
    return {
      isInvalid: true,
      reason: 'question_echo',
      feedback: 'You pasted or repeated the interview question instead of answering it. Write or speak your own explanation to earn a score.',
      modelAnswer: 'Submit your own response first to unlock the Strong Answer Example.'
    };
  }

  if (qTokens.length >= 6) {
    const qSet = new Set(qTokens);
    let overlapCount = 0;
    let novelCount = 0;
    for (const t of aTokens) {
      if (qSet.has(t)) overlapCount++;
      else novelCount++;
    }
    const overlapRatio = overlapCount / Math.max(1, aTokens.length);
    if (overlapRatio >= 0.72 && novelCount < 8) {
      return {
        isInvalid: true,
        reason: 'question_echo',
        feedback: 'Your response mostly mirrors words from the question without adding your own reasoning or solution.',
        modelAnswer: 'Submit your own response first to unlock the Strong Answer Example.'
      };
    }
  }

  return { isInvalid: false };
}

/**
 * Evaluates student's answer using AI rubric.
 */
async function evaluateInterviewAnswer(question, answer, questionType = 'technical', targetRole = 'Software Engineer') {
  const ans = String(answer || '').trim();
  const guard = detectNonAnswerOrEcho(question, ans);
  if (guard.isInvalid) {
    return {
      technicalScore: 0,
      communicationScore: 0,
      practicalScore: 0,
      overallScore: 0,
      rejectedAsEcho: guard.reason === 'question_echo',
      feedback: guard.feedback,
      modelAnswer: guard.modelAnswer
    };
  }

  // Attempt AI grading
  try {
    const prompt = `You are an encouraging, calibration-focused hiring interviewer evaluating a spoken/written response for "${targetRole}".
Account for natural speech transcription artifacts (minor punctuation gaps or conversational phrasing) when judging substance.
STRICT INTEGRITY RULE: If the candidate repeated/copied the question, gave off-topic filler, or provided zero actual solution, you MUST score 0-10 across all metrics and NOT reward copied question keywords.

Question:
"${question}"

Candidate's Answer:
"${ans.slice(0, 2000)}"

Evaluate constructively and return ONLY a valid JSON object:
{
  "technicalScore": <integer 0-98>,
  "communicationScore": <integer 0-98>,
  "practicalScore": <integer 0-98>,
  "overallScore": <integer 0-98>,
  "feedback": "<2-3 supportive, specific sentences: start with what worked well (or clearly state if non-substantive), then note 1-2 concrete improvements in technical depth or STAR clarity>",
  "modelAnswer": "<A crisp, natural 2-3 sentence example response showing how a strong candidate would phrase it out loud>"
}
No markdown backticks, return pure JSON.`;

    let aiRes = null;
    try {
      aiRes = await callGroq([
        { role: 'system', content: 'You are a Senior Technical Interview Evaluator. Output valid JSON only.' },
        { role: 'user', content: prompt }
      ]);
    } catch (_) {
      aiRes = await callGemini([{ role: 'user', parts: [{ text: prompt }] }]);
    }

    if (aiRes) {
      const cleaned = aiRes.replace(/^```json/i, '').replace(/^```/, '').replace(/```$/, '').trim();
      const parsed = JSON.parse(cleaned);
      if (parsed && typeof parsed.overallScore === 'number') {
        const overall = Math.min(100, Math.max(0, Math.round(parsed.overallScore)));
        const tech = parsed.technicalScore !== undefined ? Math.min(100, Math.max(0, Math.round(parsed.technicalScore))) : overall;
        const comm = parsed.communicationScore !== undefined ? Math.min(100, Math.max(0, Math.round(parsed.communicationScore))) : overall;
        const prac = parsed.practicalScore !== undefined ? Math.min(100, Math.max(0, Math.round(parsed.practicalScore))) : overall;
        return {
          technicalScore: tech,
          communicationScore: comm,
          practicalScore: prac,
          overallScore: overall,
          feedback: parsed.feedback || "Solid response demonstrating core principles.",
          modelAnswer: overall < 15 ? "Provide a concrete technical or STAR attempt to unlock the Strong Answer Example." : (parsed.modelAnswer || "A complete answer incorporates performance trade-offs, edge case handling, and user impact.")
        };
      }
    }
  } catch (err) {
    console.warn('[mockInterviewService] AI grading fallback:', err.message);
  }

  // Heuristic grading fallback (counting only novel answer words not copied from the question)
  const qSet = new Set(normalizeEvalTokens(question));
  const novelTokens = normalizeEvalTokens(ans).filter((t) => !qSet.has(t));
  const novelCount = novelTokens.length;
  if (novelCount < 6) {
    return {
      technicalScore: 0,
      communicationScore: 0,
      practicalScore: 0,
      overallScore: 0,
      rejectedAsEcho: true,
      feedback: 'Too few original explanation details beyond the question text. Add your own reasoning, trade-offs, and solution steps.',
      modelAnswer: 'Submit your own explanation first to unlock the Strong Answer Example.'
    };
  }
  const hasTechnicalTerms = /api|database|async|component|state|render|performance|scalab|test|cache|thread|worker|queue|index|latency|memo|virtual/i.test(novelTokens.join(' '));
  const score = Math.min(88, Math.max(35, (novelCount > 30 ? 68 : 48) + (hasTechnicalTerms ? 15 : 0)));

  return {
    technicalScore: score,
    communicationScore: Math.min(100, score + 2),
    practicalScore: Math.max(0, score - 2),
    overallScore: score,
    feedback: `Clear start (${novelCount} original content words). To push this to a strong hire signal, walk through one specific bottleneck or trade-off and share the measurable outcome.`,
    modelAnswer: "Start with a 1-sentence diagnosis, explain two concrete options you weighed (and why), and close with the measurable impact on latency, reliability, or user experience."
  };
}

module.exports = {
  generateInterviewQuestions,
  evaluateInterviewAnswer
};
