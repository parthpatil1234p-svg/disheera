/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * services/ttsService.js — High-Fidelity Neural Text-to-Speech Engine
 * 
 * Powered by Microsoft Edge Neural TTS:
 * - Natural human cadence (100% non-robotic)
 * - Energetic Indian mentor voice (hi-IN-MadhurNeural)
 * - Dynamic +22% speaking rate to eliminate sluggishness
 * - Instant in-memory / temp audio synthesis for WhatsApp PTT
 * 
 * Disheera Technologies Inc.
 */

const { EdgeTTS } = require('node-edge-tts');
const crypto = require('crypto');
const { cacheManager } = require('../utils/cacheManager');

const DEFAULT_VOICE = process.env.WHATSAPP_TTS_VOICE || 'hi-IN-MadhurNeural';
const DEFAULT_RATE = process.env.WHATSAPP_TTS_RATE || '+22%'; // Crisp, energetic, fast pacing
const DEFAULT_PITCH = process.env.WHATSAPP_TTS_PITCH || '+2Hz';

/**
 * Prepares text for optimal spoken audio clarity.
 * Strips markdown symbols, links, and extracts a crisp 1-2 sentence mentor punchline.
 * 
 * @param {string} rawText - Input text (markdown or plain)
 * @param {number} [maxLength=150] - Max character length for snappy voice memo
 * @returns {string} - Clean spoken text
 */
function cleanTextForSpeech(rawText, maxLength = 150) {
  if (!rawText || typeof rawText !== 'string') return '';

  let clean = rawText
    // Remove markdown links e.g. [text](url) -> text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // Remove raw URLs
    .replace(/https?:\/\/\S+/g, '')
    // Remove markdown symbols
    .replace(/[*#_~`>•\-]/g, ' ')
    // Replace multiple spaces or newlines with a single clean space
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Extract first 1-2 clean sentences that fit within maxLength
  const sentences = clean.split(/(?<=[.!?])\s+/);
  let summary = '';
  for (const s of sentences) {
    if ((summary + ' ' + s).trim().length <= maxLength) {
      summary = (summary + ' ' + s).trim();
    } else {
      break;
    }
  }

  if (!summary || summary.length < 20) {
    summary = clean.slice(0, maxLength).trim();
    if (summary.length >= maxLength) {
      summary = summary.replace(/\s+\S*$/, '') + '...';
    }
  }

  return summary;
}

/**
 * Synthesizes high-energy, natural neural audio for WhatsApp voice notes
 * using 100% in-memory streaming (zero disk I/O latency).
 * 
 * @param {string} text - Text to speak
 * @param {object} [options] - Custom voice options
 * @returns {Promise<{base64?: string, url?: string, buffer?: Buffer, provider: string}>}
 */
async function generateNeuralVoiceNote(text, options = {}) {
  const spokenText = cleanTextForSpeech(text, options.maxLength || 150);
  if (!spokenText) {
    throw new Error('Empty text provided for speech synthesis');
  }

  const voice = options.voice || DEFAULT_VOICE;
  const rate = options.rate || DEFAULT_RATE;
  const pitch = options.pitch || DEFAULT_PITCH;

  try {
    const tts = new EdgeTTS({
      voice,
      lang: voice.startsWith('hi-') ? 'hi-IN' : 'en-IN',
      rate,
      pitch,
      outputFormat: 'audio-24khz-48kbitrate-mono-mp3',
      timeout: 6000
    });

    // 100% In-Memory Streaming — Zero Disk I/O Overhead
    const chunks = [];
    for await (const chunk of tts.streamAudio(spokenText)) {
      if (Buffer.isBuffer(chunk)) {
        chunks.push(chunk);
      }
    }

    if (chunks.length === 0) {
      throw new Error('EdgeTTS stream yielded 0 audio chunks');
    }

    const buffer = Buffer.concat(chunks);
    const base64 = `data:audio/mp3;base64,${buffer.toString('base64')}`;

    console.log(`[Neural TTS] In-Memory Audio: ${buffer.length} bytes synthesized via ${voice} at ${rate}`);
    return {
      base64,
      buffer,
      spokenText,
      provider: 'edge_neural_tts'
    };
  } catch (edgeErr) {
    console.warn('[Neural TTS] EdgeTTS stream failed, falling back to Google TTS:', edgeErr.message);
    
    // Fast Fallback: Google Translate TTS audio URL
    const shortChunk = spokenText.slice(0, 190);
    const fallbackUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(shortChunk)}&tl=hi&client=tw-ob`;
    return {
      url: fallbackUrl,
      spokenText: shortChunk,
      provider: 'google_tts_fallback'
    };
  }
}

const INTERVIEW_VOICE_MAP = {
  Joanna: { voice: 'en-US-AvaMultilingualNeural', lang: 'en-US', gLang: 'en-US', rate: '+2%', pitch: '+0Hz' },
  Ava: { voice: 'en-US-AvaMultilingualNeural', lang: 'en-US', gLang: 'en-US', rate: '+2%', pitch: '+0Hz' },
  Neerja: { voice: 'en-IN-NeerjaExpressiveNeural', lang: 'en-IN', gLang: 'en-IN', rate: '+2%', pitch: '+0Hz' },
  Prabhat: { voice: 'en-IN-PrabhatNeural', lang: 'en-IN', gLang: 'en-IN', rate: '+1%', pitch: '+0Hz' },
  Matthew: { voice: 'en-US-AndrewMultilingualNeural', lang: 'en-US', gLang: 'en-US', rate: '+1%', pitch: '+0Hz' },
  Andrew: { voice: 'en-US-AndrewMultilingualNeural', lang: 'en-US', gLang: 'en-US', rate: '+1%', pitch: '+0Hz' },
  Amy: { voice: 'en-GB-SoniaNeural', lang: 'en-GB', gLang: 'en-GB', rate: '+2%', pitch: '+0Hz' },
  Brian: { voice: 'en-GB-RyanNeural', lang: 'en-GB', gLang: 'en-GB', rate: '+1%', pitch: '+0Hz' }
};

function formatTechnicalProsody(text) {
  if (!text || typeof text !== 'string') return '';
  return cleanTextForSpeech(text, 1000)
    .replace(/\bRESTful\b/gi, 'Rest-full')
    .replace(/\bREST\b/gi, 'Rest')
    .replace(/\bAPIs?\b/gi, (m) => (m.toLowerCase().endsWith('s') ? 'A.P.I.s' : 'A.P.I.'))
    .replace(/\bJSON\b/gi, 'Jason')
    .replace(/\bSQL\b/gi, 'Sequel')
    .replace(/\bNoSQL\b/gi, 'No-Sequel')
    .replace(/\bPostgreSQL\b/gi, 'Post-gres Q.L.')
    .replace(/\bCI\/CD\b/gi, 'C.I., C.D.')
    .replace(/\bUI\/UX\b/gi, 'U.I. and U.X.')
    .replace(/\bOAuth\b/gi, 'O-Auth')
    .replace(/\bJWT\b/gi, 'J-W-T')
    .replace(/\bgRPC\b/gi, 'G-R-P-C')
    .replace(/\bAWS\b/gi, 'A.W.S.')
    .replace(/\bHTML5?\b/gi, 'H.T.M.L.')
    .replace(/\bCSS\b/gi, 'C.S.S.')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitSpeechChunks(text, maxLen = 175) {
  const words = String(text || '').trim().split(/\s+/);
  const chunks = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if ((current + ' ' + w).length <= maxLen) {
      current += ' ' + w;
    } else {
      chunks.push(current);
      current = w;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

async function synthesizeEdgeMp3Buffer(spokenText, profile) {
  const tts = new EdgeTTS({
    voice: profile.voice,
    lang: profile.lang,
    rate: profile.rate,
    pitch: profile.pitch,
    outputFormat: 'audio-24khz-96kbitrate-mono-mp3',
    timeout: 6500
  });
  const chunks = [];
  for await (const chunk of tts.streamAudio(spokenText)) {
    if (Buffer.isBuffer(chunk)) chunks.push(chunk);
  }
  if (chunks.length === 0) throw new Error('EdgeTTS yielded 0 chunks');
  return Buffer.concat(chunks);
}

/**
 * Synthesizes HD 96kbps natural neural audio for AI Mock Interview questions & feedback.
 * Includes Redis/L2 MP3 caching + 429 backoff retry to eliminate fallbacks to robotic voice.
 */
async function synthesizeInterviewSpeech(text, persona = 'Joanna') {
  const spokenText = formatTechnicalProsody(text);
  if (!spokenText) {
    throw new Error('Empty text provided for interview speech synthesis');
  }

  const profile = INTERVIEW_VOICE_MAP[persona] || INTERVIEW_VOICE_MAP.Joanna;
  const hash = crypto.createHash('sha1').update(`${profile.voice}:${spokenText}`).digest('hex');

  const cachedAudioUrl = await cacheManager.wrap(`tts:iv2:${hash}`, 86400, async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const buffer = await synthesizeEdgeMp3Buffer(spokenText, profile);
        return {
          audioUrl: `data:audio/mpeg;base64,${buffer.toString('base64')}`,
          byteLength: buffer.length,
          voice: profile.voice,
          provider: 'edge_neural_96k',
        };
      } catch (edgeErr) {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
        console.warn('[Interview TTS] EdgeTTS fallback triggered:', edgeErr.message);
      }
    }

    const textChunks = splitSpeechChunks(spokenText, 175);
    const audioBuffers = [];
    for (const piece of textChunks) {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(piece)}&tl=${encodeURIComponent(profile.gLang)}&client=tw-ob`;
      const resp = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!resp.ok) throw new Error(`Google TTS fallback HTTP ${resp.status}`);
      const arr = await resp.arrayBuffer();
      if (arr.byteLength > 0) audioBuffers.push(Buffer.from(arr));
    }

    if (audioBuffers.length === 0) throw new Error('No audio bytes generated');
    const buffer = Buffer.concat(audioBuffers);
    return {
      audioUrl: `data:audio/mpeg;base64,${buffer.toString('base64')}`,
      byteLength: buffer.length,
      voice: profile.gLang,
      provider: 'google_en_mp3_tts',
    };
  });

  return {
    audioUrl: cachedAudioUrl.audioUrl,
    buffer: cachedAudioUrl.audioUrl ? Buffer.from(cachedAudioUrl.audioUrl.split(',')[1] || '', 'base64') : null,
    spokenText,
    voice: cachedAudioUrl.voice || profile.voice,
    persona,
    provider: cachedAudioUrl.provider || 'edge_neural_96k',
  };
}

module.exports = {
  cleanTextForSpeech,
  formatTechnicalProsody,
  generateNeuralVoiceNote,
  synthesizeInterviewSpeech
};
