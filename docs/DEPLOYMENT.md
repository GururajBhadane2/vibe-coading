# Cloud Deployment Guide — BizOS AI

## 1. Supabase Setup

1. Create a new project at [supabase.com](https://supabase.com) (Mumbai `ap-south-1` recommended for India).
2. Open **SQL Editor** and execute the migrations in exact order:
   1. `supabase/migrations/001_initial_schema.sql` (27 normalized tables + indexes + constraints)
   2. `supabase/migrations/002_rls_and_rpcs.sql` (RLS policies, auth profile trigger, `is_business_member`, and atomic RPCs)
3. In **Authentication → URL Configuration**:
   - Set **Site URL** to your production Vercel URL (`https://your-app.vercel.app`).
   - Add Redirect URL: `https://your-app.vercel.app/auth/callback`.
4. Copy from **Project Settings → API**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`

## 2. Google Gemini API Setup

1. Create an API key in [Google AI Studio](https://aistudio.google.com/).
2. Set `GEMINI_API_KEY` (server-side only — never expose with `NEXT_PUBLIC_`) and optionally `GEMINI_MODEL=gemini-3.5-flash-lite`.

## 3. GitHub & Vercel Deployment

1. Push the repository to a **public GitHub repository** on the `main` branch:
   ```bash
   git init -b main
   git add .
   git commit -m "feat: initial production-ready BizOS AI platform"
   git remote add origin https://github.com/<your-username>/bizos-ai.git
   git push -u origin main
   ```
2. Import the GitHub repository in **Vercel** (`vercel.com/new`):
   - Framework Preset: **Next.js**
   - Build Command: `pnpm build`
   - Install Command: `pnpm install`
3. Add all Environment Variables in Vercel Project Settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL` (`gemini-3.5-flash-lite`)
   - `NEXT_PUBLIC_APP_URL` (`https://<your-vercel-domain>.vercel.app`)
4. Deploy and verify `GET /api/health` returns `supabaseConfigured: true` and `geminiConfigured: true`.
