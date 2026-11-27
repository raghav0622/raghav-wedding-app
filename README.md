# #RAGHAVKIMEHAK — wedding planner

Simple, mobile-first planner for Er. Mehak & Er. Raghav's wedding (9–12 Dec 2026).
Plain HTML/CSS/JS, no build step. Data is stored in Firebase Firestore.

## Pages
- `/` Home: countdown, search everything, at-a-glance tiles
- `/today` Today board (now/next, arrivals, vehicles, check-ins, tasks, payments, shopping) + morning WhatsApp summary per admin
- `/schedule` Timeline: add/edit everything, duties, mark done / postpone / cancel / duplicate, map links
- `/guests` Guest families, RSVP, functions, room assignment (fills Rooms), WhatsApp invite / room / reminder messages
- `/rooms` Aggarwal Sadan (10–13 Dec): allotment, desk check-in / check-out, WhatsApp room details, printable list
- `/arrivals` Arrivals & pickups
- `/vehicles` Vehicles & trips
- `/checklists` General checklists (starter lists, progress rings, share on WhatsApp)
- `/photos` Photo checklist per function (common shots, send list to photographer)
- `/food` Food headcount per function (from RSVPs + extra)
- `/contacts` Contacts (admins only)
- `/messages` Message board (admins only)
- `/tasks` Tasks (admins only)
- `/shopping` Shopping list (admins only) — costs flow into Budget
- `/budget` Budget & payments (admins only)
- `/shagun` Shagun & gifts register (admins only)
- `/admins` Add or remove admins · Backup (Excel / JSON) · Restore
- `/print` Print sheets: guest programme card, duty lists, driver sheets, guest list, room list
- `/guest` Public programme page for guests
- `/debug` Diagnostics if saving fails

## Who can do what
- **Login is optional.** Without signing in the app is in view mode.
- **Admins** can edit everything and see Tasks. Owners (permanent): cgoyal200@gmail.com, nandinigoyal000@gmail.com, iamraghavgoyal@gmail.com.
- More admins are added on the **Admins** page (stored in Firestore `config/admins`). No code change needed.
- Everyone else (signed in or not) is **view only** and never receives sensitive data: phone numbers and notes are kept in separate admin-only documents (`<section>__p`); Contacts, Messages, Tasks, Shopping, Budget and Shagun are admin-only.
- **Install:** Android/Chrome shows an "Install app" button; on iPhone use Share → Add to Home Screen.

## On phones
- Bottom tabs: Home, Today, Guests, Rooms, Schedule; everything else under **More**.
- Deleting shows **Undo** for 10 seconds.
- Guests → **Bulk add**: paste one family per line (name, town, phone, people).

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
