BLOOM 4.1 — Render + PostgreSQL + Android PWA Push Notifications

WHAT IS PRESERVED
- Original BLOOM 4.0 wellness UI and modules.
- Existing localStorage data and Supabase cloud sync configuration.
- Existing PWA manifest, icons and offline app shell.

NEW BACKGROUND PUSH SYSTEM
- Express backend and PostgreSQL storage for device push subscriptions and reminders.
- Web Push (VAPID) sender and server-side once/daily reminder scheduler.
- Push notifications can arrive while the PWA is in the background or closed, provided Android/Chrome permits notifications and the server scheduler is running.
- Test notification uses a real server push.

DEPLOYMENT OVERVIEW
1. Create a PostgreSQL database (Neon PostgreSQL is suitable) and copy its pooled or direct connection string. Ensure SSL is enabled.
2. Push this folder to a GitHub repository.
3. In Render, create a new Web Service from that repository. Runtime: Node. Build command: npm install. Start command: npm start.
4. Add environment variables in Render:
   DATABASE_URL = your PostgreSQL connection string
   VAPID_PUBLIC_KEY = generated VAPID public key
   VAPID_PRIVATE_KEY = generated VAPID private key
   VAPID_SUBJECT = mailto:your-real-email@example.com (replace with your contact email)
5. Generate VAPID keys on your computer after installing dependencies: npm install, then npx web-push generate-vapid-keys. Keep the private key secret; never put it in index.html or GitHub.
6. Deploy. Open https://YOUR-RENDER-SERVICE.onrender.com in Chrome on Android. Install BLOOM from Chrome menu > Install app.
7. Open Reminders & notifications > Enable browser notifications. Allow permission. Then tap Test notification.
8. Add a one-time or daily reminder. The server stores it and sends push at its scheduled local time.

IMPORTANT NOTES
- This backend automatically creates its PostgreSQL tables on first start; no manual SQL import is needed.
- All push subscription data is device-specific. Enable notifications separately on every phone/browser.
- Use HTTPS (Render provides it).
- Android battery optimization, browser notification settings, Do Not Disturb, network availability and OS restrictions can delay or suppress notifications.
- Render free web services may spin down when idle. A sleeping service cannot run its in-process minute scheduler on time. For reliable scheduled delivery, use an always-on paid Render instance or configure an external scheduler/uptime service and understand free-tier cold-start delays.
- This is Web Push, not SMS. iPhone support depends on iOS version and installing the web app to the Home Screen.
- Existing Supabase auth/cloud backup remains as it was; PostgreSQL here is specifically for push subscriptions and scheduled reminders.

LOCAL RUN
1. Install Node.js 20+.
2. Create a PostgreSQL database.
3. Set DATABASE_URL, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT.
4. Run: npm install
5. Run: npm start
6. Open http://localhost:10000 (localhost is permitted for service worker testing).
