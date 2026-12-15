/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * services/videoDedicationService.js — AI Video Dedication & Anti-Slacking Evaluation Engine
 *
 * Provides:
 *  1. Mid-Video Concept Pulse Checkpoint Questions (interactive pause at 50% watch time)
 *  2. AI Post-Video Reflection Evaluation (scored with Groq Llama 3.3 / Gemini / heuristic fallback)
 *  3. Anti-spam and gibberish detection
 *
 * Disheera · Enterprise Backend Service
 */

const { callGroq } = require('./groqService');
const { callGemini } = require('./geminiService');

// ── Curated Mid-Video Concept Checkpoint Question Bank ─────────────────────────
const CHECKPOINT_BANK = {
  html: {
    question: 'Why are semantic HTML elements like <main>, <nav>, and <article> preferred over generic <div> tags?',
    options: [
      'They make web pages render 10x faster in all browser rendering engines.',
      'They provide clear structural meaning to assistive tech (screen readers) and improve SEO accessibility.',
      'They automatically apply modern CSS flexbox styles without any external stylesheet.',
      'They prevent JavaScript errors by strictly enforcing static typing in DOM scripts.'
    ],
    correctIndex: 1,
    explanation: 'Semantic elements convey structure and meaning to browsers, screen readers, and search engines, vastly improving accessibility and document readability.'
  },
  css: {
    question: 'In CSS Flexbox, what is the key difference between "justify-content" and "align-items"?',
    options: [
      'justify-content controls the main axis alignment; align-items controls cross axis alignment.',
      'justify-content only works on desktop screens; align-items works exclusively on mobile devices.',
      'justify-content changes font kerning; align-items adjusts box-shadow depth.',
      'justify-content sets grid tracks; align-items specifies flex-wrap direction.'
    ],
    correctIndex: 0,
    explanation: 'justify-content distributes space along the primary main axis (row or column), while align-items aligns items along the perpendicular cross axis.'
  },
  javascript: {
    question: 'In asynchronous JavaScript, what occurs when an "await" expression is encountered inside an async function?',
    options: [
      'It freezes the entire browser window and blocks all other network traffic.',
      'It pauses execution of the async function until the Promise settles, freeing the call stack to handle other tasks.',
      'It converts the Promise into a synchronous while loop that polls every millisecond.',
      'It forces the browser to spawn a new native thread on the operating system.'
    ],
    correctIndex: 1,
    explanation: 'The "await" operator pauses the async function execution non-blockingly until the Promise resolves or rejects, keeping the main event loop responsive.'
  },
  react: {
    question: 'Why should React state never be mutated directly (e.g. state.push() or state.count = 5)?',
    options: [
      'Direct mutation causes immediate JavaScript syntax errors at build time.',
      'React relies on shallow reference equality checks; direct mutation skips re-rendering and causes subtle synchronization bugs.',
      'Direct mutation permanently deletes the component from the Virtual DOM.',
      'React state is stored in read-only hardware registers.'
    ],
    correctIndex: 1,
    explanation: 'React compares state references to detect changes. Mutating state directly keeps the object reference identical, preventing components from re-rendering.'
  },
  nodejs: {
    question: 'What architectural model allows Node.js to handle thousands of concurrent I/O connections on a single thread?',
    options: [
      'Multi-threaded preemptive context switching across CPU cores.',
      'An asynchronous non-blocking event-driven loop backed by libuv and kernel abstractions.',
      'Automatic compilation of JavaScript directly into synchronous assembly instructions.',
      'A dedicated hardware coprocessor that runs all callbacks.'
    ],
    correctIndex: 1,
    explanation: 'Node.js uses an event-driven, non-blocking I/O model orchestrated by the libuv event loop, delegating asynchronous system calls to the OS kernel.'
  },
  express: {
    question: 'What is the purpose of the "next()" function in Express.js middleware?',
    options: [
      'It restarts the Express application and clears the session cache.',
      'It passes control to the next middleware function in the request-response cycle pipeline.',
      'It redirects the incoming HTTP request directly to a 404 page.',
      'It immediately commits database transactions.'
    ],
    correctIndex: 1,
    explanation: 'Calling next() signals that the current middleware has finished its processing and hands control to the subsequent middleware handler in the stack.'
  },
  mongodb: {
    question: 'What is the primary benefit of creating an index on a frequently queried field in MongoDB?',
    options: [
      'It compresses the database storage by 90%.',
      'It allows queries to locate documents efficiently (B-Tree lookup) without performing a full collection scan (COLLSCAN).',
      'It encrypts documents with AES-256 automatically.',
      'It prevents documents from having duplicate IDs.'
    ],
    correctIndex: 1,
    explanation: 'Indexes store a small portion of the collection dataset in an easy-to-traverse form, preventing costly collection-wide scans and speeding up queries by orders of magnitude.'
  },
  python: {
    question: 'What makes list comprehensions in Python both idiomatic and performant compared to standard for loops?',
    options: [
      'They run entirely in C within the Python bytecode interpreter with less loop overhead and cleaner declarative syntax.',
      'They bypass Python memory management and write directly to RAM.',
      'They automatically parallelize execution across all CPU cores.',
      'They turn lists into immutable tuples.'
    ],
    correctIndex: 0,
    explanation: 'List comprehensions provide a concise syntax and execute faster than equivalent for-loops because the bytecode loop runs optimized in C internal routines.'
  },
  sql: {
    question: 'In relational databases, what is the difference between an INNER JOIN and a LEFT JOIN?',
    options: [
      'INNER JOIN returns only rows with matches in both tables; LEFT JOIN returns all rows from the left table plus matched rows from the right.',
      'INNER JOIN operates on numbers; LEFT JOIN operates on text strings.',
      'INNER JOIN deletes unmatched records; LEFT JOIN updates them.',
      'There is no difference; they are synonymous.'
    ],
    correctIndex: 0,
    explanation: 'INNER JOIN selects records that have matching values in both tables, whereas LEFT JOIN preserves all rows from the left table regardless of matches.'
  },
  docker: {
    question: 'What is the fundamental difference between a Docker Image and a Docker Container?',
    options: [
      'An image is a read-only immutable blueprint; a container is a running, stateful runtime instance of that image.',
      'An image is for production; a container is only used for local development.',
      'An image contains the kernel; a container contains only application logs.',
      'Images run on Windows; containers run exclusively on Linux.'
    ],
    correctIndex: 0,
    explanation: 'A Docker image is an immutable template containing application code, libraries, and dependencies; a container is the isolated executable instance executing that template.'
  },
  git: {
    question: 'What does "git rebase" achieve compared to "git merge"?',
    options: [
      'It deletes the target branch permanently.',
      'It reapplies commits from one branch on top of another, creating a cleaner, linear commit history without merge commits.',
      'It uploads code directly to GitHub without requiring authentication.',
      'It reverts all files to their initial state.'
    ],
    correctIndex: 1,
    explanation: 'Rebasing rewrites commit history by transplanting branch commits sequentially onto the tip of the target branch, maintaining a linear project history.'
  },
  figma: {
    question: 'Why are Auto Layout and Component Variants essential for scalable UI/UX design systems in Figma?',
    options: [
      'They automatically write native Flutter and React Native code for app stores.',
      'They enable responsive resizing based on content and allow swapping state representations without rebuilding UI primitives.',
      'They lock layers so other team members cannot edit them.',
      'They compress exported PNG images.'
    ],
    correctIndex: 1,
    explanation: 'Auto Layout provides responsive padding and spacing behaviors, while component variants allow designers to represent interactive states (hover, active, disabled) cleanly.'
  },
  cybersecurity: {
    question: 'What is the Principle of Least Privilege (PoLP) in information security?',
    options: [
      'Users should be granted only the minimum essential access rights and permissions required to perform their job duties.',
      'All passwords must be at least 8 characters long.',
      'Firewalls should block 100% of outbound network traffic.',
      'Admins should use identical master passwords across all production servers.'
    ],
    correctIndex: 0,
    explanation: 'The Principle of Least Privilege ensures entities only have access to information and resources strictly necessary for legitimate tasks, minimizing attack surfaces.'
  }
};

/**
 * Retrieves or generates a 1-question pulse checkpoint for the mid-video pause.
 * @param {Object} params
 * @param {string} params.taskTitle
 * @param {string} params.skillName
 * @param {string} [params.videoTitle]
 * @returns {Promise<Object>} Checkpoint question structure
 */
async function getVideoConceptCheckpoint({ taskTitle = '', skillName = '', videoTitle = '', language = 'en' }) {
  const isHindi = String(language || '').toLowerCase().startsWith('hi');
  const normalizedSkill = (skillName || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  if (!isHindi) {
    for (const [key, checkpoint] of Object.entries(CHECKPOINT_BANK)) {
      if (normalizedSkill.includes(key) || key.includes(normalizedSkill) || taskTitle.toLowerCase().includes(key)) {
        return {
          success: true,
          source: 'curated_bank',
          checkpoint: { ...checkpoint }
        };
      }
    }
  }

  try {
    const langHint = isHindi
      ? 'Write the question, all 4 options, and explanation in clear natural Hindi/Hinglish (Devanagari or easy Hindi-English mix), keeping code identifiers accurate.'
      : 'Write in crisp English.';
    const prompt = `You are an expert technical interviewer. Generate 1 multiple-choice comprehension question based on this lesson:
Topic: "${taskTitle}"
Skill: "${skillName}"
Video: "${videoTitle || taskTitle}"
Language Instruction: ${langHint}

Return ONLY valid JSON matching this schema with NO markdown wrapping:
{
  "question": "Clear conceptual question testing understanding rather than trivia",
  "options": ["Option A", "Option B", "Option C", "Option D"],
  "correctIndex": 0,
  "explanation": "Brief explanation of why this answer is correct"
}`;

    const messages = [
      { role: 'system', content: 'You output only valid JSON with no markdown formatting.' },
      { role: 'user', content: prompt }
    ];

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const reply = await callGroq(messages, controller.signal);
    clearTimeout(timeout);

    const cleaned = reply.replace(/```json/gi, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleaned);

    if (parsed.question && Array.isArray(parsed.options) && parsed.options.length === 4 && typeof parsed.correctIndex === 'number') {
      return {
        success: true,
        source: 'groq_ai',
        checkpoint: parsed
      };
    }
  } catch (err) {
    // Fall through to generic high-quality conceptual checkpoint
  }

  return {
    success: true,
    source: 'fallback',
    checkpoint: {
      question: isHindi
        ? `${skillName || 'इस टेक्नोलॉजी'} को प्रोडक्शन में उपयोग करते समय कौन सी अभ्यास पद्धति सबसे महत्वपूर्ण है?`
        : `When implementing ${skillName || 'this technology'} in production, which architectural practice is most critical?`,
      options: isHindi
        ? [
            'स्पष्ट error boundaries और automated testing के साथ modular कोड लिखना।',
            'सोर्स कोड में सीधे पासवर्ड और API कुंजी हार्डकोड करना।',
            'डिप्लॉयमेंट तेज़ करने के लिए version control सिस्टम को अनदेखा करना।',
            'स्टोरेज बचाने के लिए सभी लॉग्स और मॉनिटरिंग बंद कर देना।'
          ]
        : [
            'Writing modular, well-tested code with defensive error boundaries and clear separation of concerns.',
            'Hardcoding configuration credentials directly into source files for faster execution.',
            'Avoiding version control systems to speed up deployments.',
            'Disabling all logging and metrics to conserve storage.'
          ],
      correctIndex: 0,
      explanation: isHindi
        ? 'प्रोडक्शन सॉफ्टवेयर में स्थिरता, सुरक्षा और आसान रखरखाव के लिए modular आर्किटेक्चर, टेस्टिंग और error handling अनिवार्य है।'
        : 'Production software requires modularity, automated testing, and comprehensive error handling to ensure resilience, maintainability, and security.'
    }
  };
}

/**
 * Evaluates student bilingual post-video reflection (English, Hindi Devanagari, or Hinglish)
 * using AI (Groq / Gemini) with strict bilingual heuristic anti-spam fallback.
 */
async function evaluateVideoReflection({ taskTitle = '', skillName = '', videoTitle = '', reflectionText = '', language = 'en' }) {
  const text = (reflectionText || '').trim();
  const isHindiPref = String(language || '').toLowerCase().startsWith('hi');
  const hasDevanagari = /[ऀ-ॿ]/.test(text);

  if (text.length < 30) {
    return {
      passed: false,
      score: 25,
      detectedLanguage: hasDevanagari ? 'hi' : 'en',
      feedback: isHindiPref || hasDevanagari
        ? 'आपका सारांश बहुत छोटा है। कृपया वीडियो से सीखे 2-3 मुख्य तकनीकी बिंदु लिखें (हिंदी, Hinglish या English में)।'
        : 'Your reflection is too brief. Please summarize 2-3 meaningful concepts from the video (English, Hindi, or Hinglish accepted).',
      keyConceptsIdentified: []
    };
  }

  const words = text.toLowerCase().split(/s+/).filter(Boolean);
  const uniqueWords = new Set(words);
  if (words.length > 5 && uniqueWords.size / words.length < 0.4) {
    return {
      passed: false,
      score: 20,
      detectedLanguage: hasDevanagari ? 'hi' : 'en',
      feedback: isHindiPref || hasDevanagari
        ? 'दोहराया हुआ या अस्पष्ट टेक्स्ट मिला है। कृपया वीडियो से सीखी वास्तविक तकनीकी जानकारी लिखें।'
        : 'Low effort or repetitive text detected. Please summarize genuine technical takeaways from the video lesson.',
      keyConceptsIdentified: []
    };
  }

  const commonSpamPhrases = [
    'nice video', 'good video', 'watched it', 'i watched', 'done', 'completed', 'good', 'ok',
    'very good', 'thank you', 'thanks', 'bahut accha', 'accha video', 'mast video', 'dhanyawad',
    'अच्छा वीडियो', 'बहुत अच्छा', 'धन्यवाद', 'हो गया'
  ];
  if (words.length <= 6 && commonSpamPhrases.some((p) => text.toLowerCase().includes(p))) {
    return {
      passed: false,
      score: 30,
      detectedLanguage: hasDevanagari ? 'hi' : 'en',
      feedback: isHindiPref || hasDevanagari
        ? 'कृपया केवल अच्छा वीडियो लिखने के बजाय इस पाठ के मुख्य तकनीकी कॉन्सेप्ट्स समझाएं।'
        : 'Please describe the specific technical concepts covered in this lesson rather than generic comments.',
      keyConceptsIdentified: []
    };
  }

  try {
    const feedbackLangRule = (isHindiPref || hasDevanagari)
      ? 'Write constructive feedback primarily in natural Hindi (or easy Hindi-English mix).'
      : 'Write constructive feedback in clear English.';
    const prompt = `You are a strict bilingual technical mentor evaluating a student post-video learning summary.
Accept valid technical explanations written in English, Hindi (Devanagari script), or Hinglish equally without penalizing language choice.
Lesson Title: "${taskTitle}"
Core Skill: "${skillName}"
Video: "${videoTitle || taskTitle}"

Student Summary:
"""
${text}
"""

Evaluate across:
1. Relevance to the topic (0-40)
2. Conceptual depth & terminology (0-40)
3. Practical application or takeaway (0-20)

Note: Students are asked for a SHORT 2-3 sentence summary of key takeaways. If the summary genuinely describes accurate technical concepts from the lesson (even concisely in simple English, Hindi, or Hinglish), award >= 70 (passed: true).
Passing threshold: total score >= 60.
Reject gibberish, prompt copy-paste, off-topic text, or empty generic praise.
${feedbackLangRule}

Return ONLY valid JSON matching this schema:
{
  "passed": true,
  "score": 85,
  "detectedLanguage": "en",
  "feedback": "Concise 1-2 sentence constructive feedback on what was good and what could be deepened.",
  "keyConceptsIdentified": ["concept1", "concept2"]
}`;

    const messages = [
      { role: 'system', content: 'You evaluate bilingual (English/Hindi/Hinglish) technical reflections and return only valid JSON.' },
      { role: 'user', content: prompt }
    ];

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    const reply = await callGroq(messages, controller.signal);
    clearTimeout(timeout);

    const cleaned = reply.replace(/```json/gi, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleaned);

    if (typeof parsed.score === 'number' && typeof parsed.passed === 'boolean') {
      return {
        passed: parsed.score >= 60,
        score: Math.min(100, Math.max(0, Math.round(parsed.score))),
        detectedLanguage: parsed.detectedLanguage || (hasDevanagari ? 'hi' : (isHindiPref ? 'hi' : 'en')),
        feedback: parsed.feedback || (parsed.passed ? 'Excellent reflection demonstrating clear comprehension.' : 'Please expand on key technical principles.'),
        keyConceptsIdentified: Array.isArray(parsed.keyConceptsIdentified) ? parsed.keyConceptsIdentified : []
      };
    }
  } catch (err) {
    try {
      const geminiPrompt = `Evaluate this bilingual (English, Hindi, or Hinglish allowed) student summary for "${taskTitle}" (${skillName}): "${text}". Return JSON with { "passed": boolean, "score": number (0-100), "detectedLanguage": "en"|"hi", "feedback": string, "keyConceptsIdentified": string[] }. Score >= 60 passes.`;
      const reply = await callGemini([{ role: 'user', parts: [{ text: geminiPrompt }] }], null, null, 'You output only valid JSON.');
      const cleaned = reply.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);

      if (typeof parsed.score === 'number') {
        return {
          passed: parsed.score >= 60,
          score: Math.min(100, Math.max(0, Math.round(parsed.score))),
          detectedLanguage: parsed.detectedLanguage || (hasDevanagari ? 'hi' : (isHindiPref ? 'hi' : 'en')),
          feedback: parsed.feedback || 'Good grasp of core principles.',
          keyConceptsIdentified: Array.isArray(parsed.keyConceptsIdentified) ? parsed.keyConceptsIdentified : []
        };
      }
    } catch (geminiErr) {
      // Fall through to heuristic evaluation
    }
  }

  return evaluateWithHeuristics(text, skillName, taskTitle, language);
}

/**
 * Deterministic bilingual heuristic evaluation for offline / quota exhaustion situations.
 */
function evaluateWithHeuristics(text, skillName, taskTitle, language = 'en') {
  const lower = text.toLowerCase();
  const hasDevanagari = /[ऀ-ॿ]/.test(text);
  const isHindiPref = String(language || '').toLowerCase().startsWith('hi') || hasDevanagari;
  const words = lower.split(/s+/).filter(Boolean);
  const skillKeywords = (skillName || '').toLowerCase().split(/[-_ ]+/).filter((w) => w.length > 2);
  const titleKeywords = (taskTitle || '').toLowerCase().split(/[-_ ]+/).filter((w) => w.length > 3);
  const bilingualActionSignals = [
    'सीखा', 'समझा', 'उपयोग', 'बनाया', 'करता', 'कैसे', 'प्रयोग', 'फायदा', 'नियम', 'कोड', 'डेटा', 'सिस्टम',
    'sikha', 'samjha', 'use', 'hota', 'banate', 'kiya', 'jaise', 'matlab', 'kyuki', 'aur', 'par',
    'learn', 'learned', 'understood', 'build', 'work', 'works', 'example', 'concept', 'using', 'apply'
  ];

  let relevanceHits = 0;
  skillKeywords.forEach((k) => { if (lower.includes(k)) relevanceHits++; });
  titleKeywords.forEach((k) => { if (lower.includes(k)) relevanceHits++; });
  let comprehensionHits = 0;
  bilingualActionSignals.forEach((sig) => { if (lower.includes(sig)) comprehensionHits++; });

  const wordCount = words.length;
  let score = 48;

  if (wordCount >= 12) score += 12;
  if (wordCount >= 22) score += 10;
  if (hasDevanagari && text.length >= 60) score += 10;
  if (relevanceHits >= 1) score += 15;
  if (relevanceHits >= 2) score += 8;
  if (comprehensionHits >= 1) score += 10;

  const passed = score >= 60;
  return {
    passed,
    score: Math.min(95, score),
    detectedLanguage: hasDevanagari ? 'hi' : (isHindiPref ? 'hi' : 'en'),
    feedback: passed
      ? (hasDevanagari || isHindiPref
          ? `शानदार सारांश! आपने ${skillName || 'इस मॉड्यूल'} के मुख्य सिद्धांत और व्यावहारिक उपयोग को स्पष्ट रूप से समझाया है।`
          : `Strong reflection! You clearly articulated the core principles of ${skillName || 'this module'} and summarized practical takeaways.`)
      : (hasDevanagari || isHindiPref
          ? `अच्छी शुरुआत, लेकिन पूर्ण सत्यापन के लिए कृपया ${skillName || 'इस विषय'} के कम से कम 1-2 मुख्य तकनीकी शब्दों या उदाहरणों का उल्लेख करें।`
          : `Good start, but please mention specific technical concepts from ${skillName || 'the topic'} to demonstrate full comprehension.`),
    keyConceptsIdentified: skillKeywords.length > 0 ? skillKeywords : ['practical-learning']
  };
}

module.exports = {
  getVideoConceptCheckpoint,
  evaluateVideoReflection,
  CHECKPOINT_BANK
};
