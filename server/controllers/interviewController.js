/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * controllers/interviewController.js — AI Mock Interview Controller
 *
 * Disheera · Enterprise Backend Service
 */

const crypto = require('crypto');
const User = require('../models/User');
const Roadmap = require('../models/Roadmap');
const { generateInterviewQuestions, evaluateInterviewAnswer } = require('../services/mockInterviewService');
const { synthesizeInterviewSpeech } = require('../services/ttsService');

/**
 * POST /api/interview/start
 * Generates 3 interview questions for candidate.
 */
exports.startInterview = async (req, res, next) => {
  try {
    const { targetRole } = req.body;
    const user = await User.findById(req.user._id);

    let role = targetRole;
    if (!role) {
      const activeRoadmap = await Roadmap.findOne({ user: req.user._id, status: 'active' }).populate('career');
      role = activeRoadmap?.career?.title || (user?.interests && user.interests[0]) || 'Full-Stack Developer';
    }

    const questions = await generateInterviewQuestions(role, user?.skills || []);
    const normalizedQuestions = (questions || []).map(q => ({
      question: q.question || q.questionText || '',
      questionText: q.question || q.questionText || '',
      questionType: q.questionType || q.category || 'technical',
      category: q.questionType || q.category || 'technical',
      rubric: q.rubric || ''
    }));

    const secureId = crypto.randomBytes(8).toString('hex');
    return res.status(200).json({
      success: true,
      message: `Interview session generated for ${role}.`,
      data: {
        sessionId: `session_${Date.now()}_${secureId}`,
        targetRole: role,
        totalQuestions: normalizedQuestions.length,
        questions: normalizedQuestions
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/interview/evaluate
 * Evaluates a single answer.
 */
exports.evaluateAnswer = async (req, res, next) => {
  try {
    const question = req.body.question || req.body.questionText || 'Technical scenario question';
    const answer = req.body.answer || req.body.answerText;
    const questionType = req.body.questionType || req.body.category || 'technical';
    const targetRole = req.body.targetRole || 'Full-Stack Developer';

    if (!answer || String(answer).trim().length < 5) {
      return res.status(400).json({
        success: false,
        message: 'A valid answer of at least 5 characters is required.'
      });
    }

    const evaluation = await evaluateInterviewAnswer(question, answer, questionType, targetRole);

    return res.status(200).json({
      success: true,
      data: {
        ...evaluation,
        modelAnswerSnippet: evaluation.modelAnswer || evaluation.modelAnswerSnippet || '',
        rubric: {
          compositeScore: evaluation.overallScore,
          technicalDepth: evaluation.technicalScore,
          communication: evaluation.communicationScore,
          practicalApplication: evaluation.practicalScore
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/interview/finalize
 * Finalizes the interview session and updates user readiness profile.
 */
exports.finalizeInterview = async (req, res, next) => {
  try {
    const { targetRole, history, scores } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    let overallScore = 75;
    if (scores && typeof scores.overallScore === 'number') {
      overallScore = Math.round(Number(scores.overallScore));
    } else if (Array.isArray(history) && history.length > 0) {
      const sum = history.reduce((acc, h) => acc + (Number(h.score) || 75), 0);
      overallScore = Math.round(sum / history.length);
    }

    const technicalScore = Math.round(Number(scores?.technicalScore || overallScore));
    const communicationScore = Math.round(Number(scores?.communicationScore || overallScore));
    const practicalScore = Math.round(Number(scores?.practicalScore || overallScore));

    user.mockInterview = {
      overallScore,
      technicalScore,
      communicationScore,
      practicalScore,
      targetRole: targetRole || 'Software Engineer',
      completedAt: new Date(),
      history: Array.isArray(history) ? history.slice(0, 5) : []
    };

    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Mock interview successfully recorded! Score added to Job Readiness Index.',
      data: {
        overallScore: user.mockInterview.overallScore,
        averageScore: user.mockInterview.overallScore,
        technicalScore: user.mockInterview.technicalScore,
        communicationScore: user.mockInterview.communicationScore,
        practicalScore: user.mockInterview.practicalScore,
        targetRole: user.mockInterview.targetRole,
        completedAt: user.mockInterview.completedAt,
        history: user.mockInterview.history
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/interview/status
 * Returns existing interview record.
 */
exports.getInterviewStatus = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    return res.status(200).json({
      success: true,
      data: user.mockInterview || null
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/interview/tts
 * Synthesizes crisp Neural speech audio for interview questions.
 */
exports.synthesizeQuestionAudio = async (req, res, next) => {
  try {
    const rawText = String(req.body?.text || '').trim();
    const voice = String(req.body?.voice || 'Joanna').trim();

    if (!rawText) {
      return res.status(400).json({ success: false, message: 'Question text is required for voice playback.' });
    }

    const result = await synthesizeInterviewSpeech(rawText.slice(0, 1200), voice);
    return res.status(200).json({
      success: true,
      data: {
        audioUrl: result.audioUrl,
        voice: result.voice,
        persona: result.persona,
        provider: result.provider
      }
    });
  } catch (error) {
    console.warn('[interviewController] Neural TTS unavailable:', error.message);
    return res.status(502).json({
      success: false,
      message: 'Neural voice service temporarily unavailable.'
    });
  }
};

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'video/webm',
]);

/**
 * POST /api/interview/transcribe
 * Ephemeral in-memory Whisper-large-v3-turbo speech transcription for candidate answers.
 * Zero disk/DB persistence and zero raw audio logging for candidate privacy.
 */
exports.transcribeCandidateAudio = async (req, res) => {
  try {
    const rawBase64 = String(req.body?.audioBase64 || '').trim();
    const rawMime = String(req.body?.mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
    const accent = String(req.body?.accent || 'en-IN').trim();
    const targetRole = String(req.body?.targetRole || 'Software Engineering').trim().slice(0, 80);

    if (!rawBase64 || rawBase64.length < 32) {
      return res.status(400).json({ success: false, message: 'Audio payload is required for transcription.' });
    }
    if (!ALLOWED_AUDIO_MIMES.has(rawMime)) {
      return res.status(400).json({ success: false, message: 'Unsupported audio container format.' });
    }

    const cleanB64 = rawBase64.includes(',') ? rawBase64.split(',')[1] : rawBase64;
    const audioBuffer = Buffer.from(cleanB64, 'base64');
    if (audioBuffer.length < 512) {
      return res.status(400).json({ success: false, message: 'Recorded audio is too brief to transcribe.' });
    }
    if (audioBuffer.length > 5 * 1024 * 1024) {
      return res.status(413).json({ success: false, message: 'Audio clip exceeds 5 MB ephemeral safety limit.' });
    }

    const groqKey = process.env.GROQ_API_KEY;
    if (!groqKey) {
      return res.status(503).json({ success: false, message: 'Whisper STT provider not configured.' });
    }

    const extMap = {
      'audio/webm': 'webm',
      'video/webm': 'webm',
      'audio/ogg': 'ogg',
      'audio/mp4': 'm4a',
      'audio/mpeg': 'mp3',
      'audio/mp3': 'mp3',
      'audio/wav': 'wav',
      'audio/x-wav': 'wav',
    };
    const ext = extMap[rawMime] || 'webm';
    const blob = new Blob([audioBuffer], { type: rawMime === 'video/webm' ? 'audio/webm' : rawMime });

    const formData = new FormData();
    formData.append('file', blob, `candidate_answer.${ext}`);
    formData.append('model', 'whisper-large-v3-turbo');
    formData.append('response_format', 'json');
    formData.append('temperature', '0.0');
    formData.append(
      'prompt',
      `Technical job interview response for ${targetRole}. Vocabulary: API, REST, GraphQL, React, Node.js, PostgreSQL, SQL, NoSQL, MongoDB, Redis, Docker, Kubernetes, OAuth, JWT, microservices, CI/CD, AWS, STAR method.`
    );
    if (accent === 'en-US' || accent === 'en-GB') {
      formData.append('language', 'en');
    }

    const resp = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${groqKey}` },
      body: formData,
      signal: AbortSignal.timeout(12000),
    });

    if (!resp.ok) {
      const errSnippet = (await resp.text()).slice(0, 120);
      console.warn('[interviewController] Whisper STT HTTP error:', resp.status, errSnippet);
      return res.status(502).json({ success: false, message: 'Speech transcription service temporarily unavailable.' });
    }

    const data = await resp.json();
    const transcript = String(data?.text || '').trim();
    return res.status(200).json({
      success: true,
      data: {
        transcript,
        model: 'whisper-large-v3-turbo',
        accent,
      },
    });
  } catch (err) {
    console.warn('[interviewController] Ephemeral Whisper STT failure:', err.message);
    return res.status(502).json({ success: false, message: 'Unable to process audio transcription cleanly.' });
  }
};
