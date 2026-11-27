# #RAGHAVKIMEHAK — wedding planner

Simple, mobile-first planner for Er. Mehak & Er. Raghav's wedding (9–12 Dec 2026).
Plain HTML/CSS/JS, no build step. Data is stored in Firebase Firestore.

## Pages
- `/` Home: countdown, next events, everything at a glance
- `/schedule` Timeline: add/edit everything, duties per function, mark done / postpone / cancel / duplicate, map links
- `/guests` Guest families, RSVP, functions; assigning a room fills the Rooms page
- `/rooms` Aggarwal Sadan room allotment, WhatsApp room details, printable desk list
- `/arrivals` Who arrives when, pickup person, mark arrived
- `/contacts` Vendors & people: call, WhatsApp, save to phone, confirmed / paid
- `/messages` Message board, pin to top
- `/tasks` Tasks (admins only): assign to an admin, My tasks, link to a function
- `/budget` Budget & payments (admins only)
- `/admins` Add or remove admins
- `/guest` Public programme page for guests (schedule + maps, no phone numbers)
- `/debug` Diagnostics if saving fails

## Who can do what
- **Login is optional.** Without signing in the app is in view mode.
- **Admins** can edit everything and see Tasks. Owners (permanent): cgoyal200@gmail.com, nandinigoyal000@gmail.com, iamraghavgoyal@gmail.com.
- More admins are added on the **Admins** page (stored in Firestore `config/admins`). No code change needed.
- Everyone else (signed in or not) is **view only**: no Tasks, no Budget, no editing, no posting.
- **Install:** Android/Chrome shows an "Install app" button; on iPhone use Share → Add to Home Screen.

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
