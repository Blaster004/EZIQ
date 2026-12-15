# EZIQ — Practice Smart. Perform Better.

SSC English 2nd Paper grammar platform: practice, exams, battles, live & recorded classes, community and an AI tutor.
Plain HTML/CSS/JS — **no build step**. Backend: Supabase (Auth, Postgres + RLS, Realtime, Storage).

## Run it
Serve the folder with any static server and open it:

    python3 -m http.server 8000      # then open http://localhost:8000

After updating files, hard-refresh (Ctrl+Shift+R). Script/CSS links carry a `?v=` number — bump it in `index.html` when you ship changes so browsers don't use stale cache.

## Two modes
* **Cloud mode** (default): `config.js` points at the Supabase project. Real sign-up/login, progress saved to your account, shared leaderboard/community/admin, online features. Demo accounts and fake students are off.
* **Offline demo mode**: used only if Supabase can't be reached. Data stays in the browser (localStorage); online features (friends, chat, lobbies, classes, uploaded classes, ratings) are unavailable. Offline demo logins: `demo@eziq.app` / `demo1234` (student) and `admin@eziq.app` / `Admin@123` (admin).

## Demo account (for judges / competition)
Cloud mode has a ready-made demo account. There is no demo button — type these on the normal login form:

    Email:    demo@eziq.app
    Password: Demo@EZIQ2026

A floating **Switch role** button (top-right, under the account button) switches the demo's role instantly: **Student → Teacher → Admin → Super Admin**, so every feature can be tried (scheduling/live classes, uploading videos, admin panel, super-admin Roles tab…). Safety: the demo account can never edit, ban or re-role *other* users' profiles (enforced in the database). It is a shared account — progress is shared by everyone who uses it.

## Features
* **Learning**: 15 grammar topics (EN/বাংলা lessons), Quick Practice, Daily Challenge, Mistakes Notebook, Exam Mode (timer, palette, review marks, auto-submit, topic analysis), Board Questions (only admin-verified items are labelled "official"). Bundled bank: ~210 original practice questions (about 14 per topic), **no** official board questions — add verified ones in Admin → Questions or bulk-import JSON.
* **EZIQ AI tutor**: answers any English question (grammar, vocabulary, writing, translation, comprehension) and replies in Bangla or English; 🔊 reads answers aloud (Bangla needs a bn-BD voice on the device, e.g. Chrome/Edge on Android/Windows). Powered by the Supabase Edge Function `eziq-ai` (see *AI setup*). Until an API key is added it falls back to the built-in rule-based tutor (lessons, hints, sentence checker, quizzes) which can't answer arbitrary questions.
* **XP, levels, badges** with daily caps; **Leaderboards** (Global/Weekly/Monthly/Friends/Battle) include every profile — students, teachers, admins and super admins (unless a user hides themselves in Settings). Tap any name/avatar to open `#/user/<id>`.
* **Role icons** on avatars/profiles: Super Admin (crown), Admin (shield), Teacher (cap). Students have none.
* **Friends & Chat**: send/accept requests, real-time chat, online green dot (can be hidden in Settings → Privacy). Admins can message any user from their profile ("Message as Admin"); it arrives in chat and as a notification, and the user can reply.
* **Community**: posts, comments, likes, saves, reports, student quizzes, photo/video sharing (compressed in the browser: photos → WebP ≤1280 px, videos → ≤480p WebM ≤60 s, bucket `media`).
* **Settings**: theme, Bangla/English, privacy, data export. Fully responsive (desktop, tablet, mobile).

## Battle
* **vs AI** — Easy / Medium / Hard. The opponent is always labelled "EZIQ AI"; rating changes are halved.
* **Classic (real players)** — public or private lobbies, 2–4 players (you choose), 2v2 team mode (4 players), live public-lobby list with Join, Quick match (real players only; if nobody is found it opens a public lobby), join by code, link or friend invite. Lobbies use Supabase Realtime broadcast — no extra tables.
* Same questions for everyone, fair-play checks (answers under 1 s count as guesses), rating + XP at the end. Leaving mid-match is a forfeit.

## Classes
* **Live classes**: teachers/admins schedule a class (all classes are free); students get notifications (also 10 min and 1 min before). The teacher can **Enter room early** to prepare (students can't join yet) and press **Go live**. Rooms support camera, mic, screen share, chat, raise hand, "allow student to speak", fullscreen. A class ends **only** when the teacher presses **End class**; leaving keeps it live.
  Uses WebRTC (teacher ⇄ each student) signalled through Supabase Realtime — best for ~15 students or fewer. Optionally set `ICE_SERVERS` in `config.js` (your own TURN) for strict networks; a public fallback is built in.
* **Rating**: a student must have joined a class; after leaving (or when it ends) a 1–5 ★ box appears (review optional, can be skipped). Teachers/admins see the average on the class card. Table `class_ratings`.
* **Uploaded classes** (Classes → "Uploaded classes"): teachers/admins/super admin upload recorded videos (MP4/WebM/MOV, **≤ 50 MB**, not re-compressed; bucket `videos`). Everyone can watch, like, comment, share and change playback speed (keys: Space/K, J/L ±10 s, M, F). Tables `class_videos`, `video_likes`, `video_comments`.

## AI setup (one-time, owner only)
The function `eziq-ai` is already deployed. Add **one** secret in Supabase → Edge Functions → Secrets (or Project Settings → Edge Functions):
* `ANTHROPIC_API_KEY` — Claude (optional `AI_MODEL`, default `claude-sonnet-4-5`), **or**
* `GEMINI_API_KEY` — free key from Google AI Studio (optional `GEMINI_MODEL`, default `gemini-2.0-flash`).
No redeploy is needed. Only signed-in users can call it. Without a key the app silently uses the built-in tutor.

## Roles & admin
Roles in the database: `student`, `teacher`, `admin`, `superadmin`.
* **Make the first admin / super admin** — Supabase → SQL editor, then log in again:
  `update public.profiles set role='superadmin' where id=(select id from auth.users where email='YOUR@EMAIL');` (use `'admin'` for a normal admin).
* **Super admin** can manage everyone: Admin → **Roles** (monitor all admins/teachers/students, change roles, suspend). Normal admins manage students and teachers only.
* **Make a teacher**: Admin → Students → "Make teacher".
* Admin panel is responsive (tabs scroll, tables become cards on phones).

## Supabase setup notes
* Project is already connected through `config.js` (URL + public anon key). Schema and RLS are applied via migrations; storage buckets: `media` (≤15 MB per file), `videos` (≤50 MB).
* Sign-up confirmation emails are on by default; to test quickly turn off Authentication → Providers → Email → "Confirm email". Add your site address under Authentication → URL Configuration.
* **"Continue with Google"** uses Supabase OAuth. To enable it: create a Google OAuth client (redirect URI `https://<project>.supabase.co/auth/v1/callback`, JavaScript origin = your site), paste the Client ID/Secret in Supabase → Authentication → Providers → Google, and add your site URL under Authentication → URL Configuration.
* Free-plan Realtime allows ~200 concurrent connections.
* The Supabase security advisor will list `SECURITY DEFINER` helper functions (e.g. `is_admin`, `is_teacher`, `admin_message`, `notify_all`, `video_view`) as callable by signed-in users — this is intentional; each checks permissions inside. Leaked-password protection is off (Auth settings).

## Known limits
* XP/rating are reported by the browser — a technical user could cheat the leaderboard. Move scoring to server functions before a competitive launch.
* Live-class quality depends on the teacher's upload bandwidth (one stream per student).
* The "must have joined" rule for class ratings is enforced in the app, not the database.
* Free Supabase plan caps video uploads at 50 MB per file.

## Project layout
`index.html` (shell, script order) · `config.js` · `css/styles.css` · `assets/` (logo, hero images, AI logo) · `js/`:
`store`/`sync` (local state + Supabase sync), `app` (router/nav), `ui`/`icons`/`i18n`, `pages`/`practice`/`exam`/`data` (learning), `battle`/`arena` (AI + lobby battles), `online` (presence, friends, chat, invites), `social` (leaderboard, profiles, community), `classes`/`videos`/`roles`/`media` (classroom, recordings, super-admin tools, uploads), `admin`, `ai`.
