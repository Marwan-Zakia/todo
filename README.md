# Tasks — Todos & Categories

Next.js (App Router, TypeScript) todo app with categories. It's installable as a PWA and uses Google sign-in.

- **Auth**: uses the same Firebase project and flow as know-me-more. Google popup → Firebase ID token → the server checks it with `firebase-admin` → an httpOnly session cookie stored (hashed) in Postgres.
- **Data**: Postgres (`users`, `sessions`, `categories`, `todos`). Every query is scoped to the signed-in user.
- **PWA**: `src/app/manifest.ts`, `public/sw.js`, and an install banner on mobile ([InstallPrompt](src/components/InstallPrompt.tsx)).

## Run locally

```bash
pnpm install
cp .env.example .env.local      # fill in the NEXT_PUBLIC_FIREBASE_* values
docker run -d --name todo-pg -e POSTGRES_USER=todo -e POSTGRES_PASSWORD=todo -e POSTGRES_DB=todo \
  -p 54330:5432 -v todo-pg:/var/lib/postgresql/data postgres:17-alpine
pnpm db:migrate
pnpm dev
```

## Testing "Install this app" on a phone

Chrome only offers to install over **HTTPS** (or on `localhost`). From a phone, use one of these:

- `ngrok http 3000`, then open the https URL in Chrome on Android, **or**
- deploy (e.g. Vercel + Neon).

Then add that domain under Firebase Console → Authentication → Settings → **Authorized domains**. Otherwise Google sign-in will be blocked.

## API

| Method | Path | |
| --- | --- | --- |
| POST / DELETE | `/api/session` | sign in with `{ idToken }` / sign out |
| GET / POST | `/api/categories` | list / create |
| PATCH / DELETE | `/api/categories/:id` | update / delete (its todos are kept, uncategorised) |
| GET / POST / DELETE | `/api/todos` | list / create / clear completed |
| PATCH / DELETE | `/api/todos/:id` | update (incl. `done`) / delete |
