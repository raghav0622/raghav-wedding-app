# #RAGHAVKIMEHAK — wedding planner

Simple, mobile-first planner for Er. Mehak & Er. Raghav's wedding (9–12 Dec 2026).
Plain HTML/CSS/JS, no build step. Data is stored in Firebase Firestore.

## Pages
- `/` Home: countdown, next events, rooms/tasks/messages at a glance
- `/schedule` Timeline of events (admins add/edit)
- `/rooms` Aggarwal Sadan room allotment
- `/tasks` Task list (admins only)
- `/contacts` Important contacts (tap to call / WhatsApp)
- `/messages` Message board (posts go up instantly)
- `/admins` Add or remove admins

## Who can do what
- Everyone must **sign in with Google**.
- **Admins** can edit everything and see Tasks. Owners (permanent): cgoyal200@gmail.com, nandinigoyal000@gmail.com, iamraghavgoyal@gmail.com.
- More admins are added on the **Admins** page (stored in Firestore `config/admins`). No code change needed.
- Anyone else who signs in is **view only** (no Tasks, no editing, no posting).

## How saving works
- **Autosave:** every change saves to Firebase by itself within a second.
- **Live:** other people's changes show up on your screen automatically.
- If two admins change the same page at the same moment, the later one sees a notice and the page shows the saved version.

## One-time setup
1. **Firebase** (console.firebase.google.com)
   - Project `wedding-3dd04` (config already in `assets/firebase-config.js`).
   - Build → **Firestore Database** → Create database (production mode, region asia-south1).
   - Build → **Authentication** → Sign-in method → enable **Google**.
   - Authentication → Settings → **Authorized domains** → add your Vercel domain (e.g. `raghav-wedding-app.vercel.app`).
   - Firestore → **Rules** → paste `firestore.rules` → Publish.
2. **Vercel** (vercel.com/new)
   - Import `raghav0622/raghav-wedding-app` → Framework preset **Other** → no build command → Deploy.
   - Every push to `main` redeploys automatically.

## Adding a page
1. Copy `rooms.html` as a starting point (e.g. `guests.html`).
2. Add it to `PAGES` in `assets/shell.js`.
3. Add its section name to `SECTIONS` (and a default in `DEFAULTS`) in `assets/store.js`.
4. For an admin-only page, add `data-admin-only` to `<body>` and `admin: true` in `PAGES`; also add it to `ADMIN_ONLY` in store.js and to the `tasks` read rule in firestore.rules.
