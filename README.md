# Disheera — Autonomous Career Guidance & Verified Skill Platform

> **Disheera Technologies Inc.** · B2B2C EdTech & Career Readiness Platform  
> *Discover Your Path. Prove Your Skills. Land Your Dream Role.*  
> **License:** [GNU AGPL-3.0-or-later](LICENSE) · **Design System:** Light-Theme Only (`#F8FAFC` / `#FFFFFF` / `#2563EB`)

---

## Overview

Disheera helps college students, placement cells, and recruiters close the early-career readiness gap with structured execution, verifiable skill proof, and privacy-first architecture:

- **30-Day Structured Roadmaps:** Basic-to-advanced daily schedules across **26 canonical career tracks** (**780 unique daily lessons**) organized into 4 progressive stages:
  1. **Days 1–7:** Foundation
  2. **Days 8–16:** Core Systems
  3. **Days 17–24:** Scale & Mastery
  4. **Days 25–30:** Capstone & Viva
- **Flagship AI Tracks:** **Generative AI Engineer** (coding-gated via ITCL basics) and **Prompt Engineer** (open cross-functional skill track).
- **Per-Course Verified Certificates:** Course-specific certificates issued with unique SHA-256 hashes and QR verification (local path: `/verify?id=<CERTIFICATE_ID>`).
- **Free for Students:** Roadmaps, diagnostics, Skill Passports, AI Career Mentor, and verified certificates are free for students.
- **Role-Isolated Portals:** Strict RBAC isolation separating Student, Corporate Recruiter, Campus TPO, and Admin workflows.
- **Light-Theme Accessibility:** Exclusively light surfaces (`#F8FAFC` canvas, `#FFFFFF` cards, `#E2E8F0` borders, `#0F172A` headings, `#2563EB` primary accent).

---

## Repository Structure

```text
disheera/
├── client/          # Student-facing web application (HTML/CSS/JS)
├── admin-client/    # Administrative panel (includes Architecture Map)
├── server/          # Node.js / Express REST API, Prisma ORM, services & scripts
├── voice-server/    # Voice AI support agent microservice
├── scripts/         # Local dev orchestrator & tooling scripts
├── tests/           # Unit, RBAC, curriculum, security & regression test suites
├── docs/            # Architecture, compliance, and reference documentation
├── .github/         # CI/CD workflows & security scanning configuration
├── package.json     # Root workspace scripts & overrides
└── .env.example     # Environment variable template (placeholders only)
```

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | HTML5, CSS3, Tailwind CSS, Bootstrap 5, Vanilla ES6+ JavaScript |
| **Backend API** | Node.js, Express, Prisma ORM |
| **Database** | PostgreSQL (via `DATABASE_URL` / `DIRECT_URL`) |
| **Caching** | Redis (`ioredis` / distributed L2 cache) |
| **AI Engines** | Groq Cloud & Google Gemini (with deterministic policy grounding & failover) |
| **Communications** | Dual-channel Email & WhatsApp OTP verification (serverless-safe awaited dispatch) |
| **CI/CD** | GitHub Actions (`ci.yml`, `security.yml`) |

---

## Local Development Setup

### 1. Install Dependencies
```bash
npm install
npm --prefix server install
```

### 2. Configure Environment Variables
Copy `.env.example` to `server/.env` and supply your own local or sandbox credentials:
```bash
cp .env.example server/.env
```
> **Security Policy:** Never commit `.env` files, API keys, database connection strings, JWT secrets, backup dumps, or personal signatures. Keep `.env.example` strictly limited to placeholder values.

### 3. Generate Prisma Client
```bash
npm run build
```

### 4. Start Local Services
```bash
npm start
```
Default local ports:
- Backend API: `http://localhost:5000`
- Student Client: `http://localhost:5500`
- Admin Client: `http://localhost:5501`

*(In cloud production environments where `NODE_ENV=production` or `RENDER=true`, `scripts/start-all.js` starts only the Backend API process.)*

---

## Verification & Quality Gates

Run automated checks locally before opening a pull request:

```bash
npm test                                      # Syntax checks
npm run test:ci                               # Unified RBAC, JWT, AI safety, curriculum & UI integrity suite
npm run test:30day                            # 26 tracks / 780 unique daily lessons verification
npm run test:certs                            # Per-course certificate service tests
node tests/ai_policy_and_ui_regressions_test.js  # LLM security, policy KB & UI regression guards
```

---

## Company Policies, Privacy & Security

### Indian DPDP Act 2023 Data Principal Controls
Implemented technical controls (Notice Version: `2026-12-v1`):
- **Right to Access (Section 11):** `GET /api/users/me/data-export` — portable JSON download excluding password hashes, OTP secrets, and internal vault fields.
- **Notice & Consent (Sections 5 & 6):** `GET /api/users/me/consent` and `PATCH /api/users/me/consent` — view active notice version and withdraw optional WhatsApp notifications with equal ease.
- **Right to Erasure (Sections 12(3) & 8(7)):** `DELETE /api/users/me/account` — permanent self-service account erasure requiring `{ "confirmation": "DELETE" }` and revoking active JWTs before cascade deletion (admin self-erasure blocked).
- **Minors (Section 9):** Verifiable parental consent requirement for under-18 students; zero behavioral profiling or targeted ads.
- **Grievance Redressal (Sections 8(10) & 13):** Designated Grievance Officer — **Parth Patil** (GHRCEM Jalgaon, Maharashtra 425002, India). Statutory SLA: **24-hour acknowledgment**, **15 calendar days resolution**. Appeal pathway: Data Protection Board of India (DPBI), then TDSAT.

> *Disclaimer:* These are platform-level technical controls and do not constitute formal legal certification. Refer to the in-app Privacy Policy (`client/privacy.html`) and Terms of Service (`client/terms.html`) for governing terms.

### AI Safety & OWASP LLM Top 10 Guardrails
- Shared policy knowledge base & guardrails (`server/data/disheeraPolicyKnowledge.js`) across Groq and Gemini chat engines.
- Anti-injection instructions resisting English, Hindi, Hinglish, Base64, roleplay, and system-prompt extraction attempts.
- `sanitizeChatHistory()` limits context to 6 turns and 1,200 chars/turn and prevents injected `system` roles.
- `sanitizeModelOutput()` redacts accidental secret/credential patterns from model output.
- **Zero Model Training:** Prompts and transcripts are processed ephemerally via enterprise APIs and are never used to train third-party models.
- **BYOK Isolation:** User-supplied API keys remain strictly in browser `localStorage` and are never transmitted to or stored on backend servers.

### Data, GitHub & Resume Boundaries
- **GitHub AST Telemetry:** Read-only inspection of **public** repositories only (zero private repo access, zero `.env`/secret reading, zero source-code cloning). Enforced **1:1** GitHub-to-Disheera account binding via database partial unique index.
- **1:1 Phone Uniqueness:** One mobile number maps strictly to one account. Phone changes are handled through the Support Ticket workflow (no self-service phone change).
- **Single Resume Policy:** One active resume per student account; replacing it permanently removes the prior stored file. Resumes are never sold or shared with data brokers.
- **Secret & Dependency Hygiene:** Continuous automated checks via GitHub Actions and Dependabot. For security disclosures, follow [SECURITY.md](SECURITY.md).

---

## Documentation Index

- [CHANGELOG.md](CHANGELOG.md) — Release history and recent platform updates
- [SECURITY.md](SECURITY.md) — Security architecture, disclosure process, and triage SLA
- [CONTRIBUTING.md](CONTRIBUTING.md) — Contribution guidelines
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — Community standards
- [SUPPORT.md](SUPPORT.md) — Support channels and escalation
- [LICENSE](LICENSE) — GNU Affero General Public License v3.0 or later
