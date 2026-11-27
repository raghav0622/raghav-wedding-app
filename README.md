# #RAGHAVKIMEHAK — wedding planner

Simple, mobile-first planner for Er. Mehak & Er. Raghav's wedding (9–12 Dec 2026).
Plain HTML/CSS/JS, no build step. Data is stored in Firebase Firestore.

## Pages
- `/` Home: countdown and functions
- `/rooms` Aggarwal Sadan room allotment (tap a room → allot family, guests, dates)

## How saving works
- Changes are kept on your phone straight away.
- **Save** (top bar) sends them to Firebase so the family sees them.
- **Refetch** pulls the latest saved version.
- If two people edit at once, Save warns before overwriting.

## One-time setup
1. **Firebase** (console.firebase.google.com)
   - Create a project → add a **Web app** → copy its config into `assets/firebase-config.js`.
   - Build → **Firestore Database** → Create database (production mode, region asia-south1).
   - Build → **Authentication** → Sign-in method → enable **Google**.
   - Authentication → Settings → **Authorized domains** → add your Vercel domain (e.g. `raghav-wedding-app.vercel.app`).
   - Firestore → **Rules** → paste `firestore.rules` with your family's Gmail addresses → Publish.
2. **Vercel** (vercel.com/new)
   - Import `raghav0622/raghav-wedding-app` → Framework preset **Other** → no build command → Deploy.
   - Every push to `main` redeploys automatically.

## Adding a page
1. Copy `rooms.html` as a starting point (e.g. `guests.html`).
2. Add it to `PAGES` in `assets/shell.js`.
3. Add its section name to `SECTIONS` in `assets/store.js`.
