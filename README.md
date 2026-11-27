# #RAGHAVKIMEHAK — wedding planner

Simple, mobile-first planner for Er. Raghav & Er. Mehak's wedding (9–12 Dec 2026).
Plain HTML/CSS/JS, no build step. Data is stored in Firebase Firestore.

## Pages
Built with Bootstrap 5.3 + Bootstrap Icons + NProgress (CDN), no build step.
- `/` Home: photo hero, countdown, search everything, at a glance
- `/today` Today board: now/next, functions, check-ins, tasks, checklists, morning WhatsApp summary
- `/schedule` Timeline: add/edit, duties, nek/rasam list (who performs, shagun ₹, remarks — admins only), mark done / postpone / cancel / duplicate, maps
- `/rooms` (admins only) Rooms across venues: Aggarwal Sadan floor plan (10–13 Dec, fixed) + add other venues with their own room lists: floor plan, desk check-in/out, WhatsApp room details, print
- `/checklists` (admins only) General checklists with starters
- `/contacts` · `/messages` · `/tasks` (admins only)
- `/print` Programme card, duty lists, room list
- `/admins` Admins, Excel/JSON backup, restore
- `/guest` Public programme page for guests
- `/debug` (admins only) Diagnostics

## Who can do what
- **Login is optional.** Without signing in the app is in view mode.
- **Admins** can edit everything and see Rooms, Contacts, Messages and Tasks. Owners (permanent): cgoyal200@gmail.com, nandinigoyal000@gmail.com, iamraghavgoyal@gmail.com.
- More admins are added on the **Admins** page (stored in Firestore `config/admins`). No code change needed.
- Everyone else (signed in or not) is **view only** and never receives sensitive data: phone numbers and notes are kept in separate admin-only documents (`<section>__p`); Contacts, Messages, Tasks, Shopping, Budget and Shagun are admin-only.
- **Install:** Android/Chrome shows an "Install app" button; on iPhone use Share → Add to Home Screen.

## On phones
- Bottom tabs: Home, Today, Guests, Rooms, Schedule; everything else under **More**.
- Deleting shows **Undo** for 10 seconds.
- Guests → **Bulk add**: paste one family per line (name, town, phone, people).

## Groom's side / bride's side
- Each schedule event has **For**: both sides (default), groom's side or bride's side.
- On first visit the app asks which side you are from and remembers it on that phone (local storage + cookie); functions for the other side are hidden. Tap the *change* badge to switch or show everything.

## Activity log
- Every change is recorded in plain words (e.g. “Raghav allotted Room 207 at Aggarwal Sadan to “Sharma family””).
- Each page has an **Activity** accordion at the bottom (admins only) showing that page's history; Home and Today show everything.
- Stored in Firestore `log`; admins can read and add, nobody can edit or delete entries.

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
