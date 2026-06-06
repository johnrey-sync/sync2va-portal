# Sync2VA Training Portal — Full-Stack App

React + Vite frontend · Supabase backend

---

## Developer Setup — Step by Step

### 1. Create a Supabase project

1. Go to https://supabase.com and sign in (free tier is fine to start)
2. Click **New Project**, give it a name (e.g. `sync2va-portal`)
3. Choose a region closest to the Philippines (Singapore or Tokyo)
4. Wait for the project to provision (~1 minute)

### 2. Run the database schema

1. In your Supabase dashboard, click **SQL Editor** in the left sidebar
2. Click **New Query**
3. Open the file `supabase/schema.sql` from this project
4. Paste the entire contents into the SQL editor
5. Click **Run** — this creates all tables, indexes, and seeds the admin account

### 3. Get your API keys

1. In Supabase dashboard, go to **Project Settings → API**
2. Copy:
   - **Project URL** (looks like `https://abcdefgh.supabase.co`)
   - **anon / public** key (long JWT string)

### 4. Configure environment variables

```bash
# In the project root folder:
cp .env.example .env
```

Open `.env` and fill in your values:

```
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY_HERE
```

### 5. Install dependencies and run locally

```bash
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

### 6. Build for production

```bash
npm run build
```

This creates a `dist/` folder. Deploy that folder to any static host:
- **Vercel** (recommended — free, automatic deploys from GitHub)
- **Netlify**
- **Cloudflare Pages**
- Your own web server (Nginx / Apache — just serve the `dist/` folder)

---

## Deploying to Vercel (easiest)

1. Push this project folder to a GitHub repository
2. Go to https://vercel.com and import the repo
3. Add your environment variables in Vercel's project settings:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Click Deploy — live in ~1 minute with a free HTTPS URL

---

## Adding Real Email (OTP delivery)

Right now the OTP shows in a demo log panel. To send real emails:

1. Sign up for **Resend** (https://resend.com) — free tier sends 3,000 emails/month
2. Get your API key
3. Create a Supabase **Edge Function** (or a tiny backend route) that calls Resend:

```js
// supabase/functions/send-otp/index.ts
import { Resend } from 'npm:resend'
const resend = new Resend(Deno.env.get('RESEND_API_KEY'))

Deno.serve(async (req) => {
  const { email, otp, name } = await req.json()
  await resend.emails.send({
    from: 'noreply@sync2va.com',
    to: email,
    subject: 'Your Sync2VA OTP Code',
    html: `<h2>Hi ${name},</h2><p>Your one-time code is: <strong>${otp}</strong></p><p>Expires in 15 minutes.</p>`
  })
  return new Response('ok')
})
```

4. In `src/App.jsx`, replace the OTP log section with a `fetch` call to this edge function

---

## Security Checklist Before Going Live

- [ ] Passwords are hashed with bcrypt (already done in `src/lib/api.js`)
- [ ] Supabase anon key is safe to expose — it only has public read access
- [ ] Row Level Security (RLS) is disabled — the app uses the anon key for all DB calls from the frontend. For extra security, enable RLS and create policies, or move sensitive DB calls to a backend API using the service role key
- [ ] Remove the "Email Log (demo)" OTP panel from `src/App.jsx` before going live
- [ ] Set up a custom domain in Vercel/Netlify
- [ ] Enable Supabase **Auth Rate Limiting** in project settings

---

## Project Structure

```
sync2va-app/
├── index.html                   # Entry HTML
├── package.json                 # Dependencies
├── vite.config.js               # Vite config
├── .env.example                 # Copy to .env and fill in keys
├── supabase/
│   └── schema.sql               # Run this once in Supabase SQL Editor
└── src/
    ├── main.jsx                 # React entry point
    ├── App.jsx                  # Student portal (all steps)
    ├── lib/
    │   ├── supabase.js          # Supabase client (reads .env)
    │   └── api.js               # All database functions
    ├── pages/
    │   └── AdminDashboard.jsx   # Full admin dashboard
    └── components/
        └── ResetPasswordModal.jsx
```

---

## Admin Account

| Field    | Value                  |
|----------|------------------------|
| Email    | johnrey@sync2va.com    |
| Password | Password123!           |

To change the password after setup, sign in and use the **Reset Password** button in the dashboard header.

---

## Database Tables (Supabase)

| Table          | Purpose                                      |
|----------------|----------------------------------------------|
| `students`     | All registered students + progress tracking  |
| `admins`       | Admin accounts                               |
| `blocklist`    | Blocked emails                               |
| `videos`       | YouTube URLs per course                      |
| `reset_tokens` | Password reset tokens (expire in 15 min)     |
