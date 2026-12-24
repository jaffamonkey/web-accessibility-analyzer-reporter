# Supabase Setup Guide: Systemic Accessibility Analyzer

This guide covers configuring Supabase (Postgres database, Authentication, Row Level Security, and Private Storage) for a new **Staging** or **Production** environment of the Systemic Accessibility Analyzer.

---

## 1. Project Setup

Create **two separate Supabase projects**—one for **Staging** and one for **Production**—so automated Playwright tests and schema experiments never interfere with live audits or user accounts.

Choose the region closest to your Railway deployment (e.g. EU West / London) to minimise latency between FastAPI, Celery, and Supabase.

---

## 2. Database Schema

Open the **SQL Editor** in Supabase and run the following migration to create the core tables referenced by `main.py`.

*(If your Celery worker writes additional metadata columns—such as scan duration, error messages, or engine versions—add them to `jobs` accordingly.)*

```sql
-- 1. User profiles & subscription tiers
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  subscription_tier text not null default 'free',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Automatically create a profile row whenever a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, subscription_tier)
  values (new.id, 'free')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();


-- 2. Audit jobs
create table if not exists public.jobs (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  public_slug text unique,
  status text not null default 'queued',
  job_type text,
  device_type text,
  urls jsonb not null default '[]'::jsonb,
  tools jsonb not null default '[]'::jsonb,
  login_url text,
  dashboard_url text,
  workbook_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_jobs_user_id_created_at
  on public.jobs (user_id, created_at desc);


-- 3. Tenant-specific component learning patterns
create table if not exists public.component_knowledge (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  pattern text not null,
  component text,
  count integer not null default 1,
  confidence double precision not null default 0.5,
  updated_at timestamptz not null default now(),
  constraint component_knowledge_user_pattern_key unique (user_id, pattern)
);

create index if not exists idx_component_knowledge_user_id
  on public.component_knowledge (user_id);


-- 4. Feedback & contact messages
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  sender_name text not null default 'Anonymous',
  sender_email text,
  contact_info text,
  category text not null default 'General',
  message text not null,
  page_url text,
  status text not null default 'unread',
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_created_at
  on public.messages (created_at desc);
```

> **Important constraint:** `POST /api/learn-component` uses `upsert(..., on_conflict="user_id,pattern")`, which requires the `unique (user_id, pattern)` constraint on `component_knowledge` above.

---

## 3. Row Level Security (RLS)

The FastAPI backend authenticates to Supabase using the **service_role** key (`SUPABASE_SERVICE_KEY`), which bypasses RLS after FastAPI performs its own JWT and ownership checks.

You should still **enable RLS on every table** so nobody can query or tamper with other tenants' data directly through Supabase's public `anon` key in the browser:

```sql
alter table public.profiles enable row level security;
alter table public.jobs enable row level security;
alter table public.component_knowledge enable row level security;
alter table public.messages enable row level security;

-- Profiles: users can only read their own subscription tier (never self-upgrade)
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

-- Jobs: users can only read their own jobs
create policy "Users can view own jobs"
  on public.jobs for select
  using (auth.uid() = user_id);

-- Component knowledge: users can manage only their own learned patterns
create policy "Users can view own component knowledge"
  on public.component_knowledge for select
  using (auth.uid() = user_id);

create policy "Users can insert own component knowledge"
  on public.component_knowledge for insert
  with check (auth.uid() = user_id);

create policy "Users can update own component knowledge"
  on public.component_knowledge for update
  using (auth.uid() = user_id);

create policy "Users can delete own component knowledge"
  on public.component_knowledge for delete
  using (auth.uid() = user_id);

-- Messages: no public read/write via anon key (inserted & read via FastAPI service role)
```

Notice that `profiles` deliberately has **no `UPDATE` policy** for authenticated users—this prevents anyone from using the browser's Supabase client to upgrade their own `subscription_tier` to `lifetime`.

---

## 4. Storage Bucket Setup

All generated dashboards, JSON payloads, Visual Explorer artefacts, and Excel workbooks are stored in Supabase Storage.

1. Go to **Storage → Buckets → New bucket**.
2. Name the bucket **`reports`** (exact lowercase name expected by `main.py`).
3. Leave **Public bucket** **OFF** (keep it **Private**).
   * FastAPI validates job ownership (`verify_job_ownership`) before downloading and proxying files via `_cloud_response`, and generates short-lived (60-second) signed URLs for `accessibility_analysis.xlsx`.
4. Expected object layout inside `reports`:

```text
reports/
└── <job_id>/
    ├── dashboard.html
    ├── accessibility_analysis.xlsx
    ├── data/
    │   └── analysis.json
    ├── virtual_screenreader.html
    ├── dom_tree.html
    ├── tab_map.html
    ├── contrast_report.html
    ├── colorblind_report.html
    └── ... (CSS, JS, screenshots, manifests)
```

---

## 5. Authentication & Tiers

1. In **Authentication → Providers**, enable **Email** sign-in.
2. In **Authentication → URL Configuration**:
   * Set **Site URL** to your primary environment URL (`https://accessibilityreview.co.uk` for Production, or your staging URL for Staging).
   * Add **Redirect URLs** for local development and staging as needed:
     * `http://localhost:8000/**`
     * `https://<your-staging-domain>/**`
     * `https://accessibilityreview.co.uk/**`
3. **How tokens reach FastAPI:**
   * Browser page navigation sends the Supabase JWT in the `sb-access-token` cookie.
   * API and Swagger UI requests send `Authorization: Bearer <access_token>`.
4. **Granting Lifetime / Paid Tiers:**
   `main.py` treats `lifetime`, `founder`, `pro`, and `enterprise` (case-insensitive) as paid tiers (unlocking `/docs`, `/api/generate-ai-fix`, and the 30-URL limit). Update a user's tier in the **Table Editor** or via SQL:

```sql
update public.profiles
set subscription_tier = 'lifetime'
where id = '<user-uuid-from-auth-users>';
```

---

## 6. API Keys & Where They Go

Find your keys under **Project Settings → API**:

* **`Project URL` (`SUPABASE_URL`):** Safe to share; used in both frontend login config and backend `.env` / Railway variables.
* **`anon` (`public`) key:** Used **only** in frontend JavaScript (`login.html` / `hub.js`) to sign users in and obtain a session JWT.
* **`service_role` key (`SUPABASE_SERVICE_KEY`):** **Server-side secret only.** Set in `.env` (local) and Railway Variables (Web & Worker). Never expose this key in frontend HTML/JS or commit it to Git.

---

## Troubleshooting

* **Users receive `403` on `/docs` or `/api/generate-ai-fix`:** Confirm a row exists in `public.profiles` for their `auth.users.id` and `subscription_tier` is set to `lifetime`, `founder`, `pro`, or `enterprise`.
* **Users receive `403` on a job they expect to see:** `verify_job_ownership` fails closed if `jobs.user_id` is `NULL` (orphaned rows are accessible only to emails listed in `ADMIN_EMAILS`). Backfill `user_id` on any legacy jobs if needed.
* **Workbook download fails after 60 seconds:** `/workbook/{job_id}` redirects to a 60-second signed Supabase Storage URL; callers should request `/workbook/{job_id}` fresh rather than caching the redirected Supabase URL.
* **Staging E2E tests affect live data:** Double-check that your staging Railway environment uses the **staging** Supabase `SUPABASE_URL` and `SUPABASE_SERVICE_KEY`—and that frontend login JS on staging points to the staging Supabase project URL and `anon` key.