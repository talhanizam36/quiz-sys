# DevQuest.arena — Web Development Student Quiz Platform

A modern, gaming-inspired web development assessment platform built with **React + Vite + TypeScript + Tailwind CSS**, **Vercel Serverless Functions**, and **Supabase PostgreSQL + Auth**.

## Features

- **Student Portal**: Common access password gate (rate-limited), student name & email collection, one-attempt-per-email enforcement, MCQ (single/multi) + Code Writing & Practical tasks with CodeMirror 6 and sandboxed `<iframe>` live preview, autosave, session restoration on refresh, and neutral submission confirmation (scores/answers never exposed to students).
- **Admin Dashboard**: Separate Supabase Auth login, overview KPIs, Quiz CRUD, manual Question Builder, CSV/Excel bulk question import with template & validation, submission review with isolated code preview & manual mark adjustment, and CSV/Excel results export.

## Local Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure Supabase**:
   - Create a Supabase project.
   - Run `supabase/migrations/001_initial_schema.sql` in the Supabase SQL Editor.
   - Optionally run `supabase/seed.sql` for sample quizzes and questions.
   - Create an Admin user in Supabase Authentication, then insert their `id` and `email` into `public.profiles` with `role = 'admin'`.

3. **Configure Environment Variables**:
   - Copy `.env.example` to `.env.local` and fill in your Supabase keys.
   - Generate a `STUDENT_ACCESS_PASSWORD_HASH` (SHA-256 hex or `salt:scrypt_hex`):
     ```bash
     node -e "const c=require('crypto'); const s=c.randomBytes(16).toString('hex'); console.log(s+':'+c.scryptSync('YOUR_PASSWORD', s, 64).toString('hex'))"
     ```

4. **Run Locally**:
   - Frontend only: `npm run dev`
   - Full-stack (Frontend + `/api/*` Serverless Functions): `npx vercel dev`

## Deployment (GitHub -> Vercel -> Supabase)

1. Push this repository to GitHub.
2. Import the repository in Vercel.
3. Add all environment variables from `.env.example` in Vercel Project Settings.
4. Deploy.
