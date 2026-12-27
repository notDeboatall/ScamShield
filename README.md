# ScamShield

Offline-first scam triage for **UPI requests, QR codes, web links, and SMS/WhatsApp messages** in **English, Hindi, and Odia**. Built for students, shopkeepers, and elderly users with a calm, high-contrast interface and deterministic scoring that never sends raw user input to an AI model or saves it to disk.

> **Safety principle:** ScamShield never labels anything **"Safe"**. A low score (`0–29`) means *"No warning signs found, not a guarantee."*

---

## Key Features

- **Offline, deterministic fraud engine (`backend/app/engine/`):**
  - Never opens or fetches URLs being analyzed.
  - Standard library only; scores are repeatable and explainable.
  - **24 rules** across UPI, URLs, messages, and multi-signal combinations.
  - **Look-alike domain protection:** detects mixed-script/homograph hostnames (e.g., Cyrillic `а` in `www.аmazon.com`), typosquats (`rn→m`, `vv→w`, `0→o`, `1→l`, Damerau-Levenshtein distance 1 for length ≥ 5), brand-plus-word domains, and brands hidden in subdomains — without falsely flagging pure single-script Devanagari/Odia domains or short words (`crossbill`, `taxis`, `praxis`).
  - **Clause-level negation & context:** distinguishes warnings (*"Do not share your OTP"*, *"We never ask for PIN"*, *"Do not pay anyone by phone; use the college office counter only"*) from pressure/mixed scams (*"Pay the fee now, do not delay"*, *"Do not share with others, send OTP to us"*), and avoids flagging Hindi/Odia bank credit alerts (`जमा किए गए` / `ଜମା ହେଲା`) as fee requests.
  - **Indian scam categories:** digital arrest threats, fake electricity disconnection notices, parcel/customs holds, task-based jobs, instant loan advance-fee traps, screen-sharing app requests (`AnyDesk`, `TeamViewer`, `QuickSupport`), and *"enter PIN to receive money"* / refund QR traps.
- **Exact Unicode highlight spans:** `/api/v1/analyze` returns `{start, end, text}` code-point offsets into the original `raw_input` even after NFKC normalization, zero-width stripping, refanging (`hxxp`, `[.]`, `[@]`, `[dot]`), and UTF-8 percent-decoding (`%E0%A4%...`, `%E0%AC%...`). Matches are **never** stored, cached, sent to AI, or logged.
- **Optional guarded Gemini explanations:** AI only explains warning metadata in Hindi/Odia — it never sets or changes `risk_score` or `verdict`. Enforces redaction, `Semaphore(1)`, 15 calls/60s window, 4.0s budget (1 retry), Pydantic schema validation, helpline `1930` threshold (`risk_score >= 60`), and automatic offline template fallback.
- **Calm, accessible Next.js 16 frontend (`frontend/`):**
  - Client-side QR decoding via `jsQR` (upload, drag-drop, clipboard paste, and camera modal — **images never leave the browser**).
  - Lone phone numbers are blocked with a link to Chakshu (`sancharsaathi.gov.in`) instead of looking low risk.
  - Locally bundled `@fontsource` fonts (**Inter**, **Noto Sans Devanagari**, **Noto Sans Oriya**); zero external font CDN calls.
  - Exact 7-block result layout, semicircle spring meter (`tabular-nums`, reduced-motion safe), plain-text-only input display (never HTML or clickable links), persistent **Call 1930** help (desktop popup / mobile `tel:1930` bar), and full **English / Hindi / Odia** UI switching.
  - Next.js rewrites `/api/v1/*` to the backend so local use and single-tunnel sharing work same-origin without CORS issues.

---

## Architecture

```mermaid
flowchart LR
    User["User (Student / Shopkeeper / Elder)"] --> UI["Next.js 16 Frontend\n(frontend/, port 3000)"]
    UI -->|"Client-side only\n(never uploaded)"| QR["jsQR Canvas Decoder\n(upload / drop / paste / camera)"]
    QR --> UI
    UI -->|"Same-origin proxy\n/api/v1/*"| API["FastAPI Backend\n(backend/, port 8000)"]

    subgraph Backend["FastAPI Backend"]
        API --> Routes["Routes & Rate Limiters\n(30/min overall, 10/min AI)"]
        Routes --> Engine["Offline Engine\n(normalizer, url, upi, text, scorer)"]
        Routes --> Redact["PII Redactor + SHA-256"]
        Routes --> Cache["Explanation Cache\n(Gemini successes only)"]
        Routes --> Templates["Offline Templates\n(EN / HI / OR)"]
        Routes --> Gemini["Optional Gemini Client\n(HI / OR, 4s budget, 15/min)"]
        Redact --> DB[("SQLite (WAL)\nbusy_timeout=5000")]
        Cache --> DB
    end

    Gemini -.->|"Redacted flag metadata only\n(never raw input)"| GoogleAI["Google AI Studio\n(gemini-2.5-flash)"]
```

---

## Request & Privacy Pipeline

```mermaid
sequenceDiagram
    actor U as User
    participant F as Frontend (Next.js)
    participant A as FastAPI (/api/v1/analyze)
    participant E as Offline Engine
    participant D as SQLite (WAL)
    participant G as Gemini (optional)

    U->>F: Paste text / link / decode QR locally
    F->>F: Guard empty & phone-only, detect input_type
    F->>A: POST /api/v1/analyze {raw_input, input_type, language, use_ai}
    A->>E: analyze_with_matches(raw_input, input_type)
    E-->>A: risk_score, verdict, flags + Unicode match spans
    Note over A: Strip matches before cache, AI, DB & logs
    A->>A: input_hash = sha256(redact(normalize(raw_input)))
    alt use_ai=false OR language="en" OR no API key
        A->>A: Offline template (EN / HI / OR)
    else AI enabled (HI / OR)
        A->>D: Check explanation_cache by sha256(flags + verdict + lang)
        alt Cache hit
            D-->>A: Cached Gemini JSON (source="gemini_cached")
        else Cache miss
            A->>G: Send redacted flag codes/titles/severity + risk_score
            G-->>A: JSON explanation OR template_fallback (never raises)
            opt source == "gemini"
                A->>D: Store in explanation_cache
            end
        end
    end
    A->>D: Save Scan (input_hash, type, score, verdict, flags_json without matches)
    A-->>F: 200 JSON (includes transient match spans for UI highlighting)
    F->>U: Render 7-block verdict + numbered highlights + 1930 help
```

---

## Detection Engine & Scoring

```mermaid
flowchart TD
    Raw["raw_input (1..2000 chars)"] --> Norm["normalize_with_map()\nNFKC, strip zero-width, refang hxxp/[.]/[@]"]
    Norm --> Dispatch{"input_type"}
    Dispatch -->|"upi_qr"| UPI["upi_parser.py\nVPA check, brand mismatch, amount,\nlure words, collect/PIN receive trap"]
    Dispatch -->|"url"| URL["url_inspector.py\nhomograph, typosquat, lookalike,\nIP, punycode, @, TLD, shortener, HTTP"]
    Dispatch -->|"text"| TXT["text_scorer.py\nclause negation, urgency, OTP/PIN, fee,\n7 scam phrase detectors + embedded links/UPI"]
    UPI --> Merge["scorer.py\ndedupe codes, merge highlight spans"]
    URL --> Merge
    TXT --> Merge
    Merge --> Combo{"Disjoint active signals\nmatch combo_rules?"}
    Combo -->|"Yes (max once)"| AddCombo["Add COMBO_HIGH_RISK (+25, matches: [])"]
    Combo -->|"No"| Sum["Sum unique weights, cap at 100"]
    AddCombo --> Sum
    Sum --> Band["0-29: LOW_RISK\n30-59: CAUTION\n60-100: HIGH_RISK"]
```

```mermaid
flowchart LR
    Low["0–29 · LOW_RISK\nNo warning signs found\n(or minor signs)"]
    Caution["30–59 · CAUTION\nSuspicious — pause & verify"]
    High["60–100 · HIGH_RISK\nHigh-risk scam — stop & 1930"]
    Low --- Caution --- High
```

### Rule Reference (weights live in `backend/app/engine/rules.json`)

| Code | Severity | Weight | Category | Inline highlights |
|---|---|---:|---|---|
| `URL_HOMOGRAPH` | `HIGH` | 60 | URL | Hostname |
| `URL_BRAND_TYPOSQUAT` | `HIGH` | 60 | URL | Hostname |
| `TEXT_DIGITAL_ARREST` | `HIGH` | 45 | Text | Matched phrase(s) |
| `URL_BRAND_LOOKALIKE` | `HIGH` | 40 | URL | Hostname |
| `TEXT_ASKS_OTP_PIN` | `HIGH` | 40 | Text | OTP/PIN term + unnegated request verb(s) |
| `TEXT_SCREEN_SHARE` | `HIGH` | 40 | Text | Matched app/phrase |
| `UPI_COLLECT_RECEIVE_TRAP` | `HIGH` | 40 | UPI / Text | Matched phrase / URI |
| `UPI_NAME_VPA_MISMATCH` | `HIGH` | 35 | UPI | Brand match in payee name |
| `URL_IP_HOST` | `HIGH` | 35 | URL | IP address host |
| `URL_PUNYCODE` | `HIGH` | 35 | URL | `xn--...` label |
| `TEXT_TASK_JOB_SCAM` | `HIGH` | 35 | Text | Matched phrase(s) |
| `UPI_INVALID_VPA` | `HIGH` | 30 | UPI | Invalid `pa` (or `[]` if missing) |
| `URL_AT_SIGN` | `HIGH` | 30 | URL | `@` / `[@]` in netloc |
| `TEXT_ASKS_FEE` | `HIGH` | 30 | Text | Matched fee term(s) |
| `TEXT_UTILITY_THREAT` | `MEDIUM` | 28 | Text | Matched phrase(s) |
| `TEXT_PARCEL_CUSTOMS` | `MEDIUM` | 28 | Text | Matched phrase(s) |
| `TEXT_LOAN_SCAM` | `MEDIUM` | 28 | Text | Matched phrase(s) |
| `UPI_PREFILLED_AMOUNT` | `MEDIUM` | 25 | UPI | Amount value |
| `COMBO_HIGH_RISK` | `HIGH` | 25 | Combo | Always `[]` |
| `SCAM_LURE_WORDS` | `MEDIUM` | 22 | UPI / URL / Text | Matched lure word(s) |
| `URL_SUSPICIOUS_TLD` | `MEDIUM` | 20 | URL | TLD suffix |
| `URL_SHORTENER` | `MEDIUM` | 20 | URL | Shortener host |
| `TEXT_URGENCY` | `MEDIUM` | 20 | Text | Matched urgency term(s) |
| `URL_NO_HTTPS` | `LOW` | 10 | URL | Scheme (or `[]` if schemeless) |

---

## Tech Stack

| Layer | Technologies (pinned) |
|---|---|
| **Backend** | Python 3.12+, `fastapi==0.168.5`, `pydantic==2.14.4`, `pydantic-settings==2.16.4`, `sqlalchemy==2.1.10`, SQLite (WAL, `busy_timeout=5000`), `google-genai==3.12.0`, `httpx==0.29.0`, `uvicorn==0.58.0`, `pytest==9.2.0` |
| **Frontend** | Node.js 20+, `next@16.5.3` (App Router, Turbopack), `react@19.3.1`, `tailwindcss@4.3.5`, `typescript@7.1.2`, `jsqr@1.4.0`, `vitest@5.1.2`, `@fontsource/inter`, `@fontsource/noto-sans-devanagari`, `@fontsource/noto-sans-oriya` |

---

## Quick Start

### Windows (PowerShell)

```powershell
# Terminal 1 — Backend (http://127.0.0.1:8000, Swagger at /docs)
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
# Optional: copy ..\.env.example to .env and set GEMINI_API_KEY
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# Terminal 2 — Frontend (http://127.0.0.1:3000)
cd frontend
npm ci
npm run dev
```

For a production frontend build:

```powershell
cd frontend
npm run typecheck
npm run test
npm run build
npm run start
```

### macOS / Linux

```bash
# Terminal 1 — Backend
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000

# Terminal 2 — Frontend
cd frontend
npm ci
npm run dev
```

---

## Environment Variables

### Backend (`backend/.env`, see `.env.example`)

| Variable | Default | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | `""` | Optional Google AI Studio key. When empty, offline EN/HI/OR templates are used with zero network calls. |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model ID used by `google-genai`. |
| `DATABASE_URL` | `sqlite:///./scamshield.db` | SQLAlchemy database URL (relative to `backend/`). |
| `CORS_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3000` | Comma-separated allowed origins. |
| `MAX_AI_TIMEOUT_SEC` | `4.0` | Total AI timeout budget in seconds (capped at `4.0`, including 1 retry). |

### Frontend (`frontend/.env.local`, see `frontend/.env.example`)

| Variable | Default | Purpose |
|---|---|---|
| `BACKEND_INTERNAL_URL` | `http://127.0.0.1:8000` | Server-side target for Next.js `/api/v1/*` proxy rewrites. |
| `NEXT_PUBLIC_API_BASE_URL` | `""` | Optional direct browser API base URL. Leave empty to use same-origin proxying (recommended for tunnels/port-forwards). |

---

## API Reference (`/api/v1`)

| Method & Path | Purpose |
|---|---|
| `GET /api/v1/health` | Health check → `{"status": "ok"}` |
| `GET /api/v1/samples` | Returns 12 synthetic demo examples (10 scams, 2 genuine; `.example` links & fake VPAs/numbers only) |
| `POST /api/v1/analyze` | Scores input offline, returns flags + Unicode `matches` + explanation + latency |
| `GET /api/v1/history?limit=20&offset=0` | Paginated scan history (`limit` 1..100, newest first, no raw input or matches) |

### Example `POST /api/v1/analyze`

Request:
```json
{
  "raw_input": "upi://pay?pa=helpdeskkyc99@ybl&pn=SBI%20Reward%20Refund&am=4999&cu=INR",
  "input_type": "upi_qr",
  "language": "en",
  "use_ai": false
}
```

Response (`200 OK`):
```json
{
  "scan_id": 1,
  "risk_score": 82,
  "verdict": "HIGH_RISK",
  "flags": [
    {
      "code": "UPI_NAME_VPA_MISMATCH",
      "severity": "HIGH",
      "weight": 35,
      "title": "Payee name mentions a brand but UPI ID is unverified",
      "matches": [{ "start": 33, "end": 36, "text": "SBI" }]
    },
    {
      "code": "UPI_PREFILLED_AMOUNT",
      "severity": "MEDIUM",
      "weight": 25,
      "title": "UPI request includes a prefilled amount",
      "matches": [{ "start": 56, "end": 60, "text": "4999" }]
    },
    {
      "code": "SCAM_LURE_WORDS",
      "severity": "MEDIUM",
      "weight": 22,
      "title": "Contains common scam lure keywords",
      "matches": [
        { "start": 19, "end": 22, "text": "kyc" },
        { "start": 39, "end": 45, "text": "Reward" },
        { "start": 48, "end": 54, "text": "Refund" }
      ]
    }
  ],
  "explanation": {
    "source": "template",
    "language": "en",
    "summary": "Strong scam warning signs were found (3). Treat this as likely fraud and do not proceed.",
    "do_not_do": ["..."],
    "next_steps": ["..."]
  },
  "latency_ms": 3.04
}
```

### Error Codes & Rate Limits

- **`422 Unprocessable Entity`:** empty/whitespace-only or >2,000 char `raw_input`, invalid `input_type`/`language`, or out-of-range pagination. Raw input is stripped from error responses.
- **`429 Too Many Requests`:** `POST /api/v1/analyze` exceeds **30 requests / 60s per client IP**.
- **AI soft cap:** **10 AI calls / 60s per client IP** (plus global `Semaphore(1)` and **15 calls / 60s** in `gemini_client.py`); over cap returns `200` with `source: "template_fallback"`.
- **`500 Internal Server Error`:** `{"detail": "Internal server error"}` (no stack trace or raw input).

---

## Database Schema (SQLite WAL)

```mermaid
erDiagram
    SCANS {
        int id PK
        string input_hash "IDX — sha256(redact(normalize(raw_input)))"
        string input_type "upi_qr | url | text"
        int risk_score "0..100"
        string verdict "LOW_RISK | CAUTION | HIGH_RISK"
        text flags_json "no matches or raw text"
        datetime created_at "IDX"
    }
    EXPLANATION_CACHE {
        string cache_key PK "sha256(flags_json + verdict + language)"
        string language "en | hi | or"
        text response_json "Gemini successes only"
        string source "gemini"
        datetime created_at
    }
    THREAT_RULES {
        int id PK
        string rule_type
        string pattern "UNIQUE"
        int weight
        text note
    }
```

- `scans.input_hash` hashes the **redacted** normalized text (redaction order: email, phone-based UPI, phone, 9–18 digit account, 4–8 digit OTP).
- `explanation_cache` stores **only** successful Gemini responses (`source == "gemini"`), never templates or fallbacks.
- `threat_rules` mirrors `backend/app/engine/rules.json` via idempotent startup seeding (`init_db()` + `seed_db()`).
- Server logs record only `scan_id`, `score`, and `latency_ms`.

---

## Repository Layout

```text
.
├── .env.example                 # Backend environment variable template
├── .gitignore
├── README.md
├── backend/
│   ├── requirements.txt         # Pinned Python dependencies
│   └── app/
│       ├── config.py            # pydantic-settings configuration
│       ├── main.py              # FastAPI app, lifespan seeding, CORS, error handlers
│       ├── ai/                  # Guarded Gemini client, prompts, output schema
│       ├── api/                 # /api/v1 routes, rate limiters, Pydantic schemas
│       ├── db/                  # SQLAlchemy 2 engine, ORM models, idempotent seed & 12 samples
│       └── engine/              # Offline scoring rules, normalizer, UPI/URL/text analyzers, templates
└── frontend/
    ├── README.md                # Frontend-specific guide
    ├── .env.example
    ├── next.config.ts           # /api/v1 proxy rewrite
    ├── package.json             # Pinned JS dependencies & scripts
    └── src/
        ├── app/                 # layout.tsx (bundled fonts), globals.css (tokens), page.tsx
        ├── components/          # Header, VerdictMeter, HighlightedInput, ResultView, HistoryView, Helpline, CameraModal, LoadingView, Icons
        └── lib/                 # api.ts, i18n.ts, input.ts, qr.ts, types.ts
```

*(Automated test suites and internal planning notes are kept local and excluded from GitHub by `.gitignore`.)*

---

## Evaluation & Verification Notes

Latest local verification before release (run locally; `tests/` is gitignored):

- **Backend tests (`pytest`):** `155 passed` (unit, DB, AI mocked, API, acceptance, homograph/typosquat/negation/combo invariants, match-span invariants).
- **Frontend tests (`vitest`):** `41 passed` (`input_type`, phone-only guard, Unicode code-point highlighting incl. emoji/Hindi/Odia/defanged links, `COMBO_HIGH_RISK` no-highlight rule, all 24 flags in EN/HI/OR, `"never safe"` check, API error mapping).
- **Frontend build:** `tsc --noEmit` exit `0`, `next build` exit `0` (Turbopack).
- **112-example offline evaluation** (`80` dev + `32` held back in a sealed holdout set unseen during engine edits):

| Set | Metric | Baseline | Current |
|---|---|---|---|
| **DEV (80)** | Exact verdict | 48/80 (60.0%) | **73/80 (91.2%)** |
| | Missed scams (FN, `< 30`) | 16/40 (40.0%) | **0/40 (0.0%)** |
| | False alarms (FP, `>= 30`) | 5/40 (12.5%) | **0/40 (0.0%)** |
| | Genuine `HIGH_RISK` (`>= 60`) | 1/40 | **0/40** |
| **HOLDOUT (32, sealed)** | Exact verdict | 20/32 (62.5%) | **24/32 (75.0%)** |
| | Missed scams (FN, `< 30`) | 7/16 (43.8%) | **1/16 (6.2%)** |
| | False alarms (FP, `>= 30`) | 2/16 (12.5%) | **1/16 (6.2%)** |
| | Genuine `HIGH_RISK` (`>= 60`) | 0/16 | **0/16** |
| **COMBINED (112)** | Precision / Recall / Span errors | 82.5% / 58.9% / 0 | **98.2% / 98.2% / 0** |

- **Load test (100 concurrent `POST /api/v1/analyze`, `use_ai=false`, rate limit bypassed):** `100/100` HTTP `200`, `0` 5xx, `247 RPS`, server `p95 = 235.48 ms` (SQLite write serialization on 100 simultaneous commits).
- **Browser QA (Chrome):** verified at `1280×800` and `360×780` across fake KYC UPI, fake SMS, Cyrillic `amazon`, college internship reminder, normal message, phone-only guard, EN/HI/OR switching (before and after checks, `use_ai: false`), `History`, `Call 1930` dialog/bottom bar, and backend-off offline states.

---

## Known Limits & Open Items

- **Native translation review:** Hindi and Odia UI copy, templates, and keywords are marked *unreviewed* in the app and need native-speaker sign-off.
- **Live Gemini untested:** AI client guardrails are verified with mocks only; live quota/latency against `GEMINI_API_KEY` has not been run yet.
- **QR upload & camera hardware:** `jsQR` decoding is implemented, but real QR PNG drag-drop/upload and physical camera (`getUserMedia`) scanning have not yet been verified in Chrome.
- **Language switch adds a History entry:** `POST /api/v1/analyze` always records a scan (no `save: false` or re-explain endpoint exists on the backend yet).
- **Single-worker in-memory rate limits:** Per-IP limiters reset on restart and are not shared across multiple uvicorn workers.
- **Empty `official_vpas`:** `rules.json` currently has `"official_vpas": []`, so legitimate brand VPAs whose payee name mentions a listed brand will trigger `UPI_NAME_VPA_MISMATCH` until official VPAs are populated.
- **Minor UI notes:** Chromium falls back to English month/meridiem for `or-IN` History timestamps; `/api/v1/samples` preset titles are English-only; no `/favicon.ico` file is included yet.
- **Auth / multi-user:** `/api/v1/history` is global (single-device / demo scope); user scoping is needed for public multi-user deployment.
