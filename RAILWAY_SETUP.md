# Railway Deployment Guide: Systemic Accessibility Analyzer

This guide covers deploying and maintaining the **Systemic Accessibility Analyzer** on Railway across **Production** and **Staging** environments.

---

## Architecture Overview

Each Railway environment (`production` and `staging`) runs three core components:

1. **Web / API Service (FastAPI):** Serves the Hub, dashboards, Visual Explorer asset proxies, Swagger `/docs`, and REST API.
2. **Background Worker / SaaS Service (Celery + Node.js + Playwright):** Pulls queued jobs from Redis, runs headless Chromium accessibility engines and visual capture scripts, compiles reports, and uploads artefacts to Supabase Storage.
3. **Redis Service:** Managed Railway Redis database acting as the Celery broker and result backend.

---

## 1. Environments (Production vs. Staging)

Keep **Production** and **Staging** strictly isolated inside Railway (either as separate Railway environments within one project or separate projects):

* Point **Staging** at a dedicated staging Supabase project so E2E tests (job creation, deletions, and Component Learning bulk purges) never touch live user data.
* **Hostname convention for Staging:** Ensure the staging frontend domain contains the word `staging` (for example, `staging.accessibilityreview.co.uk` or `...-staging.up.railway.app`). Frontend routing (`hub.js`) typically checks for `staging` in `window.location.hostname` to route job submissions to the staging worker instead of production.

---

## 2. Provision Redis

In each Railway environment:

1. Click **+ New** → **Database** → **Add Redis**.
2. Once provisioned, note its internal connection reference variable (typically `${{Redis.REDIS_URL}}`).
3. Prefer Railway's private network URL (`REDIS_PRIVATE_URL` or internal `REDIS_URL`) when the Web and Worker services live in the same Railway environment to avoid public egress fees and latency.

---

## 3. Configure the FastAPI Web Service

1. Click **+ New** → **GitHub Repo** and select your repository.
2. Configure the **Start Command** in **Settings → Deploy**:

```bash
uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}
```

*(Adjust `main:app` to your module path, e.g. `analyzer.web.main:app`, if `uvicorn` runs from the repo root.)*

3. Set a **Healthcheck Path** (optional but recommended), such as `/` or a lightweight `/health` route, so Railway verifies a fresh container is responding before routing traffic.
4. Add the required environment variables (see Section 5).

---

## 4. Configure the Celery Worker Service

Because accessibility scans run Node.js tools and headless Chromium via Playwright, the worker service needs both Python and Node/Chromium system libraries available in its container.

1. Add a second service from the same repository (or your dedicated worker repo) and point it at your worker `Dockerfile` (recommended over default buildpacks when combining Python, Node.js, and Playwright Chromium).
2. Ensure the container image installs Playwright's Chromium binary and OS dependencies during build:

```dockerfile
RUN npx playwright install --with-deps chromium
```

3. Set the **Start Command** for the worker service:

```bash
celery -A accessibility_tasks worker --loglevel=info --concurrency=2
```

> **Concurrency & memory sizing:** Headless Chromium instances are memory-heavy. Start with `--concurrency=2` on smaller Railway plans and scale up to `--concurrency=4` only once you have observed peak RAM usage during full Visual Review runs.

---

## 5. Environment Variables

Configure these in **Variables** for each service (use Railway's Shared Variables where values apply across both Web and Worker in the same environment):

| Variable | Services | Required | Purpose |
| :--- | :--- | :--- | :--- |
| `SUPABASE_URL` | Web, Worker | Yes | Supabase project URL (`https://<project-ref>.supabase.co`) |
| `SUPABASE_SERVICE_KEY` | Web, Worker | Yes | Supabase **service_role** key used by `main.py` for JWT checks, DB queries, and Storage access |
| `SUPABASE_KEY` | Worker | If used | Alias for `SUPABASE_SERVICE_KEY` if your Celery worker reads `SUPABASE_KEY` |
| `ADMIN_EMAILS` | Web | Yes | Comma-separated lowercase admin emails (unlocks `/jobs-list`, `/messages_list`, `/admin/messages`, `/api/recent-jobs`) |
| `INTERNAL_API_KEY` | Web, Worker | Yes | Long random secret (e.g. `openssl rand -hex 32`) sent via `X-Internal-API-Key` for internal pipeline calls |
| `CELERY_BROKER_URL` | Web, Worker | Yes | Set to `${{Redis.REDIS_URL}}` |
| `CELERY_RESULT_BACKEND` | Web, Worker | Yes | Set to `${{Redis.REDIS_URL}}` |
| `ANALYSIS_JOBS_BASE_DIR` | Web, Worker | Optional | Working directory for temporary local job files before cloud upload |
| *(AI Provider Key)* | Web | Optional | API key required by `analyzer/services/ai_agent_service.py` for `/api/generate-ai-fix` |

Never commit `.env` files to Git; manage all production and staging secrets directly inside Railway's Variables panel.

---

## 6. Custom Domains, Redirects & Staging Checks

1. In the **Production Web Service → Settings → Networking**, attach your custom domain (`accessibilityreview.co.uk` and `www.accessibilityreview.co.uk`) and add the CNAME / ALIAS records Railway provides in your DNS registrar.
2. **Canonical domain middleware (`main.py`):** `enforce_canonical_domain` issues a `301` redirect from `www.accessibilityreview.co.uk` and your default Railway production hostname to `accessibilityreview.co.uk`.
   * If you regenerate a Railway production domain, update the `aliases` list in `main.py`.
   * Do **not** add your staging hostname to `aliases`, or staging requests will redirect to production.
3. **Feedback form redirects (`main.py`):** `POST /api/submit-message` restricts post-submit redirects to `allowed_hosts`. Add your staging hostname to `allowed_hosts` (or load it from an env var) if you want `/feedback` submissions on staging to redirect back cleanly instead of falling back to `/?submitted=true`.
4. **SSRF protection on both services:** If the Hub posts new jobs directly to a separate Railway SaaS/worker API service rather than `/api/jobs` on the web service, ensure target URL validation (blocking `localhost`, `file://`, and private/metadata IPs) is deployed on both services.

---

## 7. Post-Deploy Verification & Troubleshooting

After each deployment, run a quick smoke check:

* Open `/login.html` and sign in with a test account.
* Confirm `/hub` loads your recent jobs list without console `401` or `500` errors.
* Open an existing completed job's Dashboard and one Visual Explorer view to verify Supabase Storage proxying.
* Confirm `/docs` returns `401` when logged out and loads Swagger UI when signed in as a Lifetime tier user.

### Common Railway Issues

* **502 Bad Gateway on startup:** Confirm your start command binds to `--host 0.0.0.0` and uses `${PORT:-8000}` rather than a hardcoded port.
* **Worker OOM kills during Visual Review or ZIP downloads:** Lower Celery `--concurrency` (e.g. from `4` to `2`), ensure Playwright closes browser contexts in `finally` blocks, and confirm `/jobs/{job_id}/download` uses `SpooledTemporaryFile` rather than buffering full archives in RAM.
* **Admin routes return `403`:** Check `ADMIN_EMAILS` is set in Railway Variables (no quotes, comma-separated) and redeploy/restart the Web service.
* **Intermittent `401` or slow asset loads on Visual Explorer:** Ensure the in-memory TTL cache for auth/ownership lookups is active and blocking `supabase-py` routes are declared as `def` rather than `async def`.
* **Staging tests trigger production scans:** Check that your staging frontend hostname contains `staging` and that the staging Web and Worker services point to the staging Redis and staging Supabase instances.