# Systemic Accessibility Analyzer

The **Systemic Accessibility Analyzer** is a multi-engine digital accessibility auditing, deduplication, and remediation platform. Rather than dumping raw lists of isolated rule failures, it aggregates output from multiple automated accessibility scanners, clusters recurring issues by component and DOM pattern, and prioritises root-cause fixes (**Fix Once, Benefit Many**).

### Core Capabilities

* **Multi-Engine Analysis & Deduplication:** Normalises and cross-references findings across automated engines (including Axe, Pa11y, Oobee, and related adapters) to surface tool consensus, confidence levels, and an Accessibility Debt Index.
* **Interactive Dashboard & Excel Exports:** Serves a web-based BI dashboard (charts, component heatmaps, grouped remediation tables, and issue drilldowns) alongside downloadable `.xlsx` workbooks.
* **Visual Explorer Suite:** Generates per-page visual inspection artefacts via Playwright, including:
  * **Virtual Screenreader Output** (linearised accessibility tree transcript)
  * **DOM Tree Explorer** (interactive hierarchical DOM & role viewer)
  * **Tab Map** (keyboard focus order overlay and visual preview)
  * **Color Contrast Report** (flagged foreground/background pairs with suggested fixes)
  * **Color Vision Deficiency (CVD) Report** (Protanopia, Deuteranopia, Tritanopia, and Achromatopsia simulations)
* **Component Learning:** Persists tenant-specific pattern-to-component mappings in Supabase (`component_knowledge`) so recurring UI patterns are classified more accurately across runs.
* **API & AI Remediation Support:** Provides authenticated REST endpoints, interactive Swagger documentation (`/docs`) for Lifetime/Pro tiers, and AI-assisted code fix suggestions (`/api/generate-ai-fix`).

> **Looking for end-to-end testing docs?** See [TESTING_README.md](./TESTING_README.md) for the Playwright E2E suite, staging configuration, and Playwright Test Agents workflow.

---

## Local Development Setup

This guide covers running the Systemic Accessibility Analyzer pipeline locally. The stack requires **Python** (FastAPI & Celery), **Node.js** (analysis engines & Playwright), **Redis** (task broker), and **Supabase** (auth, database, and report storage).

### How It Works Locally (API, Redis, & Celery)

Because accessibility scans take several minutes to run, they cannot be handled synchronously inside the web server without blocking requests.

1. **Web Server (FastAPI):** Serves the Hub, dashboards, Visual Explorer proxies, and REST API. When you click **Start Audit**, the API validates the target URLs, creates a job record, and drops a job ticket onto the queue.
2. **Message Broker (Redis):** Holds queued job tickets and coordinates task state between the web tier and background workers.
3. **Background Worker (Celery):** Watches Redis, executes the Node.js scanners and Playwright visual capture scripts, runs the Python clustering/metrics pipeline, and uploads the resulting dashboard, JSON payloads, images, and Excel workbook to Supabase Storage.

---

## Prerequisites

* **Python 3.11+**
* **Node.js 18+**
* **Redis** (task broker for Celery)
* **Git**

---

## 1. Install System Dependencies & Redis

On macOS, install and start Redis via Homebrew:

```bash
# Install and start Redis as a background service
brew install redis
brew services start redis

# Verify Redis is running (should reply "PONG")
redis-cli ping
```

---

## 2. Python Environment Setup (API & Celery)

Create an isolated virtual environment and install the Python dependencies:

```bash
python3 -m venv venv
source venv/bin/activate

pip install -r requirements.txt
```

---

## 3. Node.js Environment Setup (Analysis Engines)

The underlying scanners (Oobee, Pa11y, Axe, and the Playwright visual tools) require Node dependencies and Chromium binaries:

```bash
# Run from the directory containing package.json (adjust if in a subfolder)
npm install

# Install Chromium for Playwright-based visual checks (Tab Map, Contrast, CVD, etc.)
npx playwright install chromium
```

---

## 4. Environment Variables

Create a `.env` file in the project root (ensure `.env` is listed in `.gitignore` and never committed):

```ini
# Supabase
SUPABASE_URL=[https://your-project-ref.supabase.co](https://your-project-ref.supabase.co)
SUPABASE_SERVICE_KEY=your_supabase_service_role_key
# Include SUPABASE_KEY if your Celery worker reads this alias:
# SUPABASE_KEY=your_supabase_service_role_key

# Access Control & Internal Endpoints
ADMIN_EMAILS=you@example.com
INTERNAL_API_KEY=generate_a_long_random_secret

# Local Redis Broker & Result Backend
CELERY_BROKER_URL=redis://localhost:6379/0
CELERY_RESULT_BACKEND=redis://localhost:6379/0

# Optional: Local job working directory override
# ANALYSIS_JOBS_BASE_DIR=/path/to/tools/jobs
```

**Notes on auth variables:**
* `SUPABASE_SERVICE_KEY` is used by FastAPI (`main.py`) for JWT verification, job ownership checks, and downloading report artefacts from Supabase Storage.
* `ADMIN_EMAILS` (comma-separated) unlocks admin-only routes (`/jobs-list`, `/messages_list`, `/admin/messages`, `/api/recent-jobs`).
* `INTERNAL_API_KEY` allows worker/internal services to call protected pipeline routes via the `X-Internal-API-Key` header.

---

## 5. Booting the Stack

Run two terminals side-by-side from the project root:

**Terminal 1 — FastAPI Web Server**
Serves the frontend pages, authenticated report proxies, and REST endpoints.

```bash
source venv/bin/activate
uvicorn main:app --reload --port 8000
```

**Terminal 2 — Celery Background Worker**
Consumes queued jobs from Redis and runs the analysis engines.

```bash
source venv/bin/activate
celery -A accessibility_tasks worker --loglevel=info --concurrency=4
```

---

## 6. Triggering a Local Audit

1. Open `http://localhost:8000/login.html` and sign in with a valid Supabase account.
2. Navigate to the Hub (`http://localhost:8000/hub`). When running locally, the frontend points to your local API endpoints rather than Railway.
3. Enter target URLs, choose **Code Check** or **Visual Review**, select engines/device type, and click **Start Audit**.
4. Watch job execution and upload logs in **Terminal 2**.

### Key Local Routes

| Route | Auth | Purpose |
| :--- | :--- | :--- |
| `/` | Public | Landing page |
| `/login.html` | Public | Supabase sign-in |
| `/hub` | Authenticated | Main audit launcher & recent jobs list |
| `/jobs/{job_id}/dashboard` | Owner / Admin | Interactive HTML dashboard (hydrates from `data/analysis.json`) |
| `/api/jobs/{job_id}/analysis` | Owner / Admin | Structured JSON metrics & findings (`?summary_only=true` supported) |
| `/jobs/{job_id}/download` | Owner / Admin | Streamed `.zip` archive of all report artefacts |
| `/component_learning_editor.html` | Authenticated | Manage & purge tenant component patterns |
| `/docs` | Lifetime / Pro | Interactive Swagger UI with session token banner |
| `/jobs-list`, `/admin/messages` | Admin | Internal job & feedback queues |

---

## Troubleshooting

* **Celery isn't picking up tasks:** Confirm Redis is running (`redis-cli ping`) and `CELERY_BROKER_URL` points to `redis://localhost:6379/0`.
* **Playwright or visual capture crashes:** Run `npx playwright install chromium` (and `npx playwright install-deps` on Linux) so headless browser binaries are available.
* **Supabase 401 / 403 / 404 errors:** Verify `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` match the target environment (local/staging vs. production), and confirm your user owns the job ID being requested.
* **Dashboard cards show `0` in API calls:** `/dashboard/{job_id}` returns the static HTML shell; numbers hydrate client-side via `data/analysis.json`. Use `/api/jobs/{job_id}/analysis` (or `/jobs/{job_id}/data/analysis.json`) for programmatic access.
* **Admin pages return `403`:** Ensure your login email is listed in `ADMIN_EMAILS` in `.env` and restart `uvicorn`.