BLOOM 4.0 — All-in-One Personal Life & Wellness

WHAT'S INCLUDED
- Existing BLOOM wellness modules: mood, habits, hydration, sleep, fitness, nutrition, journal, goals, reports, analytics, calendar and reminders.
- Guided companion: built-in supportive responses and guided prompts. This is not a live AI model or medical service.
- Daily planner: tasks, priorities and daily top-three focus.
- Personal growth: reading/learning logs and milestones.
- Expense tracker: manually entered personal expenses; no bank connection.
- Personal notes and optional emergency contact card.
- Android installable PWA shell, offline app-shell cache and service-worker display for incoming push messages.
- Existing Supabase authentication and cloud JSON backup/sync retained.

RUN ON WEB / ANDROID
1. Upload the complete folder to an HTTPS static host.
2. Open its HTTPS URL in Chrome.
3. On Android, Chrome menu > Install app / Add to Home screen.
4. Allow browser notifications from BLOOM's Reminders page.

SUPABASE
- Existing project URL and publishable key are retained in index.html.
- If you have already run the earlier Supabase SQL setup, the existing wellness_profiles table/RLS can store all new modules too: sync snapshots all localStorage keys with the bloom20_ prefix.
- If not, run supabase_setup.sql in Supabase SQL Editor.
- Never put a Supabase service-role/secret key in this browser app.

IMPORTANT LIMITATIONS
- Built-in companion responses are rule-based/guided, not a live AI service. A real AI coach requires a secure server-side API integration.
- Reminders are checked while the app page is open. Reliable push notifications while the app is fully closed require a Web Push backend, VAPID keys, subscription storage and a scheduled push sender; these are not configured in this static package.
- Emergency contact details are stored locally and are not automatically called or notified.
- Expense data is manually entered and does not connect to banks.
- Wellness charts are personal logs, not medical assessments.
