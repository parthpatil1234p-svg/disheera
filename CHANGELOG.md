# Changelog

All notable changes to the **Disheera** platform will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.4.0] - 2026-12-31

### Added
- **30-Day Basic-to-Advanced Roadmaps (26 Canonical Tracks):**
  - Replaced legacy 4/8/12-week curricula with 30-day structured daily schedules across **26 career tracks** (**780 unique daily lessons**, 4 progressive stages: Days 1–7 Foundation, Days 8–16 Core Systems, Days 17–24 Scale & Mastery, Days 25–30 Capstone & Viva).
  - Added flagship **Generative AI Engineer** (ITCL coding-gated) and **Prompt Engineer** (open skill track) curricula.
  - Replaced the legacy 4/8/12-week modal in `recommendations.html` with the light-theme **Start 30-Day Roadmap** modal.
  - Per-course verified certificates with unique SHA-256 hashes, 16:9 print/PDF renderer, and live QR verification at `https://disheera.site/verify?id=<CERTIFICATE_ID>`.
  - YouTube 30-day video sync reached **1,540 / 1,560 (98.7%)** cached (**16/26 tracks 100% complete**).
- **Indian DPDP Act 2023 Data Principal Controls:**
  - Added self-service backend endpoints: `GET /api/users/me/data-export` (Section 11 portable JSON), `GET/PATCH /api/users/me/consent` (Sections 5 & 6), and `DELETE /api/users/me/account` (Sections 12(3) & 8(7), requiring typed `DELETE` and revoking JWTs prior to cascade deletion).
  - Added light-theme DPDP Notice Banner & **Your Data & Privacy** modal (`client/js/dpdp-consent.js`, notice version `2026-12-v1`) on `index.html`, `dashboard.html`, and `privacy.html` (with persistent reopen button).
- **AI Mentor Policy Grounding & OWASP LLM Security Hardening:**
  - Created single source of truth `server/data/disheeraPolicyKnowledge.js` shared by `groqService.js`, `geminiService.js`, and `chatController.js`.
  - Added anti-injection guardrails (EN/HI/Hinglish/Base64/system-prompt extraction refusal), `sanitizeChatHistory` (max 6 turns, max 1200 chars/turn, blocks injected `system` roles), and `sanitizeModelOutput` secret redaction.
  - Allowlisted `privacy.html`, `terms.html`, `security.html`, `support.html`, and `verify.html` action pills in `client/js/chat.js`.
- **Automated Regression & CI Gate:**
  - Added `tests/ai_policy_and_ui_regressions_test.js` covering LLM sanitization, policy KB anchors, legal page CSS, `.rg-button` fallback, disabled button contrast, and 30-day modal guards; wired into `.github/workflows/ci.yml`.

### Fixed
- **Serverless OTP Delivery Bug (AWS Lambda / Amplify Gen 3):** Updated `registerUser` and `resendOtp` in `authController.js` to `await Promise.allSettled([sendOtpEmail, whatsappService.sendOtp])` and return real delivery booleans (preventing Lambda container freeze from killing un-awaited OTP requests).
- **Render Root Build & Startup:** Updated root `package.json` `build` to install `server/` production dependencies (removing missing `frontend/` step) and updated `scripts/start-all.js` to run API-only in cloud production (`RENDER=true` / `NODE_ENV=production`).
- **Legal Pages & UI Fixes:** Restored light-theme `client/css/pages/legal.css`, removed dead `js/dh-ui.js` references, replaced raw `$>365$` text in `privacy.html`, added `static.cloudflareinsights.com` to CSP `_headers`, fixed invisible white-on-white `.rg-button` on `assessment.html`, and fixed `register.html` Step 2 OTP layout & disabled button contrast.
- **GitHub Auth 1:1 Uniqueness:** Enforced strict 1:1 GitHub-to-Disheera account binding with partial unique DB index and `P2002` guard, plus Admin Panel `Git User` directory view.
- **Support FAQ Accuracy:** Aligned phone-change FAQ in `support.html` with actual Support Ticket / `support@disheera.site` workflow.

### Security & Repository Hygiene
- Resolved **21+ Dependabot alerts** via safe npm overrides (`tar@8.2.3`, `minimatch@11.0.28`, `deepmerge-ts@8.0.2`, `ws@8.23.4`, `glob@15.0.20`) and merged safe bumps (`express-rate-limit@8.7.6`, `ioredis@6.2.0`, `pdfkit@0.21.0`). Only 1 advisory remains open (`effect` inside `prisma@6.19.3`, requiring major Prisma 8 upgrade).
- Resolved CodeQL alerts `#84` & `#85` (`crypto.randomInt`, linear-time email validator) in `adminManagementController.js`.
- Untracked **1,602 non-production files (~30 MB)** from GitHub (`ui backup/`, screenshot dirs, `stitch_screens/`, `plans/`, legacy `firebase-functions/`, `postman/`, old reports) while keeping local copies intact via `.gitignore`.

---

## [1.2.0] - 2026-10-21

### Added
- **1:1 Mobile Number to Account Uniqueness:**
  - Implemented database-level partial unique constraint (`User_phone_unique_not_empty`) in PostgreSQL to guarantee physical uniqueness.
  - Added pending registrations phone lock via `pendingSignupStore.getPendingSignupByPhone(phone)`.
  - Added live availability endpoint `POST /api/auth/check-phone` with debounced client-side validation on registration forms.
  - Strict 1:1 validation across student registrations, recruiter onboarding, Google OAuth, and profile phone linking.
- **Supabase Database Linter & Security Hardening:**
  - Created Row Level Security (RLS) policies for `weekly_assignments`, `assignment_submissions`, `student_merit_scores`, and `internship_rewards`.
  - Removed redundant duplicate indexes (`weekly_assignments_careerId_idx`, `student_merit_scores_currentRank_idx`).
  - Added covering B-tree index `assignment_submissions_assignmentId_idx` for the cascading foreign key constraint (`0001_unindexed_foreign_keys`).
- **Comprehensive Dependency Security Audit:**
  - Resolved all 17 open GitHub Dependabot alerts across root and server manifests.
  - Upgraded dependencies and configured npm overrides for `chokidar`, `deepmerge-ts`, `compression`, `on-headers`, `serve`, `morgan`, and `qs`.
  - Reached **0 vulnerabilities** across entire dependency tree (`npm audit`).

---

## [1.1.0] - 2026-10-20

### Added
- **Collegiate Weekly Assignments & Submissions Engine (Phases 1–4):**
  - Standardized 1-Page Cover PDF Generator and multi-page assignment PDF ingestion pipeline.
  - Multimodal AI Grading Engine featuring 4D evaluation rubrics (Problem Solving, Methodology, Clarity).
  - Anti-AI Shield with semantic perplexity checks and penalty scaling.
  - Subdomain Admin Review Cockpit with official score override, side-by-side question review, and Part C Stamped Evaluation Sheets.
  - Cumulative Merit Score (CMS) composite ranking engine (Assignments 40%, Quizzes 30%, Progress 20%, Consistency 10%).
  - Dynamic Top 3 Podium Leaderboard and partner tech internship reward opportunities (Gold, Silver, Bronze crests).
- **Luxury Career Certificate & Verification Suite:**
  - Responsive 16:9 widescreen landscape certificate modal with luxury double gold border, rosette medal, and authorized digital signatures.
  - Standalone verification portal (`/verify.html`) with anti-tamper QR code lookup.

---

## [1.0.0] - 2026-10-18

### Added
- **Core Platform Architecture:**
  - Complete autonomous student career onboarding and multi-step assessment workflow.
  - Personalized 4-week roadmap generation with weekly milestones and resource chambers.
  - Strict Proctoring & Anti-Cheat Engine for weekly milestone assessments (tab-switch detection, fullscreen enforcement, strike tracker).
  - Corporate Recruiter Portal with automated company domain verification and Talent Radar applicant tracking.
  - Dual-channel authentication: Gmail and WhatsApp OTP verification.
  - Full Supabase PostgreSQL migration using Prisma ORM with connection pooling.
