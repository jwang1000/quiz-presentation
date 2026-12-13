# Quiz Presentation

A slideshow with a live multiple-choice quiz. The site is static (Svelte +
Vite, hosted on GitHub Pages); live state — current slide, participants,
answers, scores — lives in Firebase Realtime Database.

| URL | Who | What |
|---|---|---|
| `#/present` | Projector / shared screen | Full-screen slides that follow the host; live answer counts, results, leaderboard |
| `#/host` | Host (laptop or phone) | Password login; Start / End / Reset; slide, question and timer controls; speaker notes; CSV export |
| `#/join` | Participants (phones) — the default page | Enter a name, answer with big A/B/C/D buttons, see right/wrong, points and rank |

## Running a quiz

1. Open `#/host` (works on a phone) and sign in. Open `#/present` on the
   projector / shared screen and press **F** for fullscreen.
2. **Start session** — participants scan the QR code on the welcome slide (or
   open the site) and enter a name.
3. Move through the slides. A question opens when you reach it and its timer
   (if any) starts. **Close** answers or let the timer run out, then
   **Reveal** to show the results chart and score the question.
4. **End session** locks answers and shows the final leaderboard everywhere.
5. **Export CSV** for the results, then **Reset…** to clear everything for the
   next run (it offers to download the CSV first).

The host panel can be closed or the phone locked between actions — timers,
answer counts and the leaderboard keep working on the presenter screen and
phones. Host and presenter screens ask the device not to sleep (on https).

### Scoring

A correct answer earns **1000 points if instant, sliding to 500** at the end of
the question's `timeLimit` (or over 30 s for untimed questions). Wrong or no
answer = 0. Times use Firebase server timestamps. Ties are broken by total time
on correct answers. Tune `MAX_POINTS`, `MIN_POINTS` and `UNTIMED_WINDOW_S` in
[`src/lib/scoring.js`](src/lib/scoring.js).

Participants can change their answer until answers close; the last one counts
(and its time is what's scored).

## Editing slides

Edit [`src/slides.json`](src/slides.json). Slide types:

```jsonc
{ "type": "content", "title": "…", "body": "…", "bullets": ["…"],
  "image": "images/pic.png", "imageAlt": "…", "showJoinQR": true, "notes": "…" }

{ "type": "question", "id": "q1", "prompt": "…", "options": ["A", "B", "C", "D"],
  "correct": 1, "timeLimit": 20, "image": "images/pic.png", "notes": "…" }

{ "type": "leaderboard", "title": "…", "notes": "…" }
```

- A "get ready" slide showing just the question is added automatically before
  every question, so slide numbers on screen are higher than in the file.
- `correct` is the 0-based index into `options` (2–4 options).
- `timeLimit` (seconds) is optional; without it the host closes answers.
- Question `id`s must be unique — answers are stored under them. Don't rename
  ids mid-session.
- `showJoinQR` shows a QR code + address for `#/join`, next to the `image` if
  there is one. While the session is live, the slide also lists who has joined.
- Images go in `public/images/`; reference them without a leading `/`.
- `notes` are shown only on the host screen.

Mistakes in the file are listed on screen when the page loads.

## Development

```
npm install
npm run dev            # http://localhost:5173
npm run dev -- --host  # also reachable from phones on the same Wi-Fi
npm run build          # production build into dist/
```

Requires Node 22.12+.

Without Firebase configured the app runs in **local mode**: `#/present` works
with the keyboard (← → Home End, F = fullscreen). `#/present?local` forces local
mode even when Firebase is configured (for rehearsing), and
`#/present?local&slide=5` opens at slide 5.

To test as host and participant on one computer, use a private/incognito
window for the participant — a browser signed in as host can't also join.

## Firebase setup

One-time, about 10 minutes. The free "Spark" plan is plenty.

The console menu gets reorganised from time to time. If you can't find a page,
expand the left sidebar (☰ / » at top-left), use the console's search bar, or
go directly to `https://console.firebase.google.com/project/<project-id>/<page>`
where `<page>` is `database` or `authentication`.

1. **Create a project** at <https://console.firebase.google.com>. Google
   Analytics is not needed.
2. **Realtime Database** (not Cloud Firestore): *Databases & Storage →
   Realtime Database → Create database*. Pick a location, start in **locked
   mode**.
3. **Rules**: in the database's *Rules* tab, replace everything with the
   contents of [`database.rules.json`](database.rules.json) and click
   *Publish*. Re-publish whenever that file changes.
4. **Authentication**: *Authentication → Get started → Sign-in method*.
   Enable **Email/Password** (host) and **Anonymous** (participants and the
   presenter screen).
5. **Host account**: *Authentication → Users → Add user*. Email: the
   `HOST_EMAIL` from `src/firebase.config.js` (default
   `host@quiz-presentation.example` — it doesn't need to be real). Password:
   whatever you want the host password to be.
   - If you change the email, change it in **both** `src/firebase.config.js`
     and `database.rules.json` (it appears several times there).
6. **Web config**: *Project settings (gear) → General → Your apps → Web
   (`</>`)*. Register an app (no Firebase Hosting needed) and copy the values
   into `src/firebase.config.js`, including `databaseURL` (shown at the top of
   the Realtime Database page if it's missing from the snippet).
7. **Authorized domains** (before deploying): *Authentication → Settings →
   Authorized domains → Add domain* → `<your-github-username>.github.io`.
   `localhost` is already allowed.

To change the host password later, delete the host user in *Authentication →
Users* and add it again with the new password (password-reset emails can't
reach the made-up address).

## Deploying to GitHub Pages

1. Create a GitHub repository and push this project to its `main` branch.
   Pages on a free account requires a **public** repository.
2. Repo *Settings → Pages → Build and deployment → Source*: **GitHub Actions**.
3. Every push to `main` builds and deploys via
   [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). The site is
   at `https://<username>.github.io/<repo>/` (the Actions tab shows progress).
4. Add `<username>.github.io` to Firebase authorized domains (setup step 7).

Share `https://<username>.github.io/<repo>/` with participants (it opens the
join page); open `…/#/host` and `…/#/present` yourself.

## Security notes

- **Firebase web config is not secret** — it identifies the project and is in
  every deployed Firebase site. Access is enforced by
  [`database.rules.json`](database.rules.json):
  - only the host account can change the session, reveal, end or reset;
  - participants can only write their own name and answer, only while the
    session is live, only for the open question, within its time limit (+2 s
    grace) by the server clock, with server-set answer times;
  - only the host can read individual answers; others see who answered, not
    what.
- **Correct answers are in the site's JavaScript** (they come from
  `slides.json`), so a determined participant could find them with developer
  tools. Fine for a friendly quiz; don't use this for anything with stakes.
- `npm audit` reports advisories in `@grpc/grpc-js`, a server-side dependency
  of Firebase's Firestore package. This app never imports Firestore, so it is
  not part of the built site.

## Project layout

```
src/
  slides.json              the deck (edit this)
  firebase.config.js       Firebase web config + host email
  routes/                  Present, Host, Join pages
  components/              Stage (16:9 scaler) and slide layouts
  lib/
    session.svelte.js      live session state, timers, host actions
    quiz.svelte.js         participants, answers
    scoring.js             points + leaderboard
    export.js              CSV export
    auth.svelte.js         host login, anonymous sign-in
    slides.js              loads + validates slides.json
database.rules.json        Realtime Database security rules
.github/workflows/         GitHub Pages deploy
```
