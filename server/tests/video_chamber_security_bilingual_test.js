/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * tests/video_chamber_security_bilingual_test.js
 * End-to-end verification of:
 *   1. Bilingual EN/HI YouTube caching & strict quota -> Coming Soon (zero static fallback)
 *   2. Sequential task & part locking enforcement
 *   3. Cryptographic HMAC watch session heartbeats (speed cap <= 1.5x, anti-seek, server Concept Check)
 *   4. Bilingual summary/reflection evaluator (English, Hindi Devanagari, Hinglish, bilingual spam rejection)
 *   5. Bilingual Study Notes PDF generation (Chromium/PDFKit)
 */

require('dotenv').config({ path: __dirname + '/../.env' });
const assert = require('assert');
const youtubeService = require('../services/youtubeService');
const videoSession = require('../services/videoSessionService');
const { evaluateVideoReflection } = require('../services/videoDedicationService');
const { generateWeeklyRoadmapPdf } = require('../services/pdfStudyMaterialService');

async function run() {
  console.log('=== VIDEO CHAMBER SECURITY, SEQUENTIAL LOCK & BILINGUAL TESTS ===\n');

  // 1. Bilingual YouTube Cache Key Isolation & Strict Coming Soon on Quota Exhaustion
  const keyEn = youtubeService.buildTopicCacheKey({ skillName: 'react', topic: 'React Hooks', courseTitle: 'Full Stack Developer', weekNumber: 1, language: 'en' });
  const keyHi = youtubeService.buildTopicCacheKey({ skillName: 'react', topic: 'React Hooks', courseTitle: 'Full Stack Developer', weekNumber: 1, language: 'hi' });
  assert.notStrictEqual(keyEn, keyHi, 'EN and HI cache keys must be isolated');
  assert(keyEn.includes(':en:') && keyHi.includes(':hi:'), 'Keys must embed language code');
  console.log('✓ Test 1a: EN/HI YouTube topic cache keys strictly isolated');

  const prevQuota = await youtubeService.isYoutubeQuotaExhausted();
  await youtubeService.markYoutubeQuotaExhausted('test_quota_exhausted', 60);
  const quotaRes = await youtubeService.resolveVideoForTask('react', 'Unique Quota Test Topic XYZ 99', {
    courseTitle: 'Full-Stack Developer',
    weekNumber: 1,
    language: 'hi',
  });
  assert.strictEqual(quotaRes.comingSoon, true, 'Quota exhaustion MUST return comingSoon=true');
  assert.strictEqual(quotaRes.video, null, 'Quota exhaustion MUST NOT fall back to static curated video');
  assert.strictEqual(quotaRes.source, 'coming_soon', 'Source must strictly be coming_soon');
  if (prevQuota) {
    await youtubeService.markYoutubeQuotaExhausted('daily_429_preserved', 3600);
  } else {
    await youtubeService.resetYoutubeQuotaState();
  }
  console.log('✓ Test 1b: Quota exhaustion strictly enforces Coming Soon (no static fallback)');

  // 2. Sequential Task Lock (Week Tasks 1 -> 2 -> 3)
  const sampleTasks = [
    { _id: 't1', weekNumber: 1, order: 1, title: 'Task 1 Intro', completed: false, resource: { videoStatus: 'ready', parts: [{ videoId: 'abc12345678' }] } },
    { _id: 't2', weekNumber: 1, order: 2, title: 'Task 2 Intermediate', completed: false, resource: { videoStatus: 'ready', parts: [{ videoId: 'def12345678' }] } },
  ];
  const lockT2BeforeT1 = videoSession.getSequentialTaskLockState(sampleTasks, sampleTasks[1], { role: 'student' });
  assert.strictEqual(lockT2BeforeT1.locked, true, 'Task 2 must be locked before Task 1 completes');
  assert.strictEqual(lockT2BeforeT1.code, 'SEQUENTIAL_TASK_LOCKED');

  const lockAdmin = videoSession.getSequentialTaskLockState(sampleTasks, sampleTasks[1], { role: 'admin' });
  assert.strictEqual(lockAdmin.locked, false, 'Admin preview bypasses sequential lock');

  sampleTasks[0].completed = true;
  const lockT2AfterT1 = videoSession.getSequentialTaskLockState(sampleTasks, sampleTasks[1], { role: 'student' });
  assert.strictEqual(lockT2AfterT1.locked, false, 'Task 2 unlocks once Task 1 completes');
  console.log('✓ Test 2: Sequential task lock enforced for students & unlocks after Task 1');

  // 3. Cryptographic Watch Session, Heartbeats, Anti-Seek, Speed >1.5x & Part Lock
  const multiPartTask = {
    _id: 'task-sec-1',
    weekNumber: 1,
    order: 1,
    title: 'Node.js Event Loop',
    isVideoVerified: false,
    videoMidCheckPassed: false,
    resource: {
      videoStatus: 'ready',
      videoId: 'abc12345678',
      parts: [
        { videoId: 'abc12345678', title: 'Part 1' },
        { videoId: 'xyz12345678', title: 'Part 2' },
      ],
    },
  };

  const sess = await videoSession.startWatchSession({ userId: 'student-1', task: multiPartTask, language: 'hi' });
  assert(sess.sessionToken && sess.sessionToken.includes('.'), 'Must issue signed sessionToken');
  assert.strictEqual(sess.unlockedPartIndex, 0, 'Must start with only Part 1 unlocked');

  // Locked Part 2 rejected
  const lockedPartHb = await videoSession.processHeartbeat({
    userId: 'student-1',
    taskId: 'task-sec-1',
    sessionToken: sess.sessionToken,
    partIndex: 1,
    playerState: 1,
    playbackRate: 1,
    currentTime: 5,
    durationSeconds: 100,
  });
  assert.strictEqual(lockedPartHb.ok, false);
  assert.strictEqual(lockedPartHb.code, 'PART_LOCKED', 'Locked part heartbeat must return 403 PART_LOCKED');

  // Speed > 1.5x blocked
  const fastHb = await videoSession.processHeartbeat({
    userId: 'student-1',
    taskId: 'task-sec-1',
    sessionToken: sess.sessionToken,
    partIndex: 0,
    playerState: 1,
    playbackRate: 2.0,
    currentTime: 5,
    durationSeconds: 60,
  });
  assert.strictEqual(fastHb.ok, true);
  assert.strictEqual(fastHb.data.partWatchedSeconds, 0, 'Speed > 1.5x must accrue zero verified watch seconds');
  assert(fastHb.data.warning, 'Speed > 1.5x must emit warning');

  // Seek jump blocked
  const seekHb = await videoSession.processHeartbeat({
    userId: 'student-1',
    taskId: 'task-sec-1',
    sessionToken: sess.sessionToken,
    partIndex: 0,
    playerState: 1,
    playbackRate: 1.0,
    currentTime: 500,
    durationSeconds: 600,
  });
  assert.strictEqual(seekHb.data.partWatchedSeconds, 0, 'Jump seek must accrue zero watch seconds');
  assert.strictEqual(typeof seekHb.data.seekResetTo, 'number', 'Jump seek must command seekResetTo');

  // Early verification attempt blocked on incomplete video watch
  const earlyVerify = await videoSession.authorizeVideoCompletion({
    userId: 'student-1',
    task: multiPartTask,
    sessionToken: sess.sessionToken,
    isAdmin: false,
  });
  assert.strictEqual(earlyVerify.allowed, false, 'Cannot verify without watching parts & Concept Check');
  assert.strictEqual(earlyVerify.code, 'INCOMPLETE_VIDEO_WATCH');

  // Server-secured Concept Check hides answer key and validates via token
  const securedCp = await videoSession.prepareSecuredCheckpoint({
    userId: 'student-1',
    taskId: 'task-sec-1',
    sessionToken: sess.sessionToken,
    checkpoint: {
      question: 'Sample Question?',
      options: ['A', 'B', 'C', 'D'],
      correctIndex: 2,
      explanation: 'Because C is right.',
    },
  });
  assert.strictEqual(securedCp.correctIndex, undefined, 'correctIndex must NOT leak to client GET response');
  const wrongCp = await videoSession.verifySecuredCheckpointAnswer({
    userId: 'student-1',
    taskId: 'task-sec-1',
    sessionToken: sess.sessionToken,
    checkpointToken: securedCp.checkpointToken,
    selectedIndex: 0,
  });
  assert.strictEqual(wrongCp.passed, false);
  const rightCp = await videoSession.verifySecuredCheckpointAnswer({
    userId: 'student-1',
    taskId: 'task-sec-1',
    sessionToken: sess.sessionToken,
    checkpointToken: securedCp.checkpointToken,
    selectedIndex: 2,
  });
  assert.strictEqual(rightCp.passed, true);
  console.log('✓ Test 3: Watch session security (anti-speed, anti-seek, part lock, server MCQ gate) verified');

  // 4. Bilingual Summary Grader (English, Hindi Devanagari, Hinglish, Spam rejection)
  const spamHi = await evaluateVideoReflection({
    taskTitle: 'Node.js Event Loop',
    skillName: 'nodejs',
    reflectionText: 'अच्छा वीडियो धन्यवाद',
    language: 'hi',
  });
  assert.strictEqual(spamHi.passed, false, 'Hindi spam must be rejected');

  const goodDevanagari = await evaluateVideoReflection({
    taskTitle: 'Node.js Core Architecture & Event Loop',
    skillName: 'nodejs',
    reflectionText: 'इस वीडियो पाठ में मैंने Node.js के non-blocking event loop और asynchronous callbacks के काम करने का तरीका समझा, जिससे सर्वर एक साथ कई अनुरोध संभाल सकता है।',
    language: 'hi',
  });
  assert.strictEqual(goodDevanagari.passed, true, `Valid Hindi Devanagari summary should pass (got score=${goodDevanagari.score}, feedback=${goodDevanagari.feedback})`);

  const goodHinglish = await evaluateVideoReflection({
    taskTitle: 'Node.js Core Architecture & Event Loop',
    skillName: 'nodejs',
    reflectionText: 'Is video me maine Node.js ka event loop aur async callback queue kaise work karta hai yeh samjha, jo API scalability ke liye zaruri hai.',
    language: 'hi',
  });
  assert.strictEqual(goodHinglish.passed, true, `Valid Hinglish summary should pass (got score=${goodHinglish.score})`);
  console.log(`✓ Test 4: Bilingual summary grader verified (Hindi score=${goodDevanagari.score}, Hinglish score=${goodHinglish.score})`);

  // 5. Bilingual Hindi + English PDF Study Notes Engine
  const pdfHi = await generateWeeklyRoadmapPdf({
    careerTitle: 'Full-Stack Developer',
    weekNumber: 1,
    studentName: 'Parth Patil',
    language: 'hi',
    tasks: [
      {
        title: 'Node.js Core Architecture & Express Setup',
        type: 'learn',
        estimatedHours: 4,
        completed: true,
        videoAiScore: 88,
        videoReflectionSummary: 'इस पाठ में मैंने event loop और Express middleware pipeline सीखा।',
        resource: { videoTitle: 'Node.js Hindi Tutorial', videoUrl: 'https://www.youtube.com/watch?v=abc12345678' },
      },
    ],
  });
  assert(Buffer.isBuffer(pdfHi) && pdfHi.slice(0, 4).toString('utf8') === '%PDF', 'Must output valid %PDF buffer');
  assert(pdfHi.length > 5000, `Expected rich bilingual PDF > 5KB, got ${pdfHi.length} bytes`);
  console.log(`✓ Test 5: Bilingual Study Notes PDF generated cleanly (${pdfHi.length} bytes)`);

  console.log('\n🎉 ALL VIDEO CHAMBER SECURITY, SEQUENTIAL LOCK & BILINGUAL TESTS PASSED!');
  process.exit(0);
}

run().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
