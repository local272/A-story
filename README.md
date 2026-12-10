# A Story Called Us

A private, romantic interactive keepsake. A visitor passes a secret gate, then explores an
enchanted garden filled with chapters about a relationship: a timeline, a photo gallery, ten
love notes, and more. The owner writes and publishes that content from a separate studio.

The site is private by design. It is not indexed by search engines.

## Current stage

Implementation phase: **4**. These parts are complete:

- Cupid bow entrance animation and a 6-digit passcode gate.
- Protected enchanted garden with 15 chapter landmarks and 4 hidden blooms.
- Three working chapters: Relationship Timeline, Memories Gallery, Ten Reasons.
- Owner Studio with draft and publish for all three chapters, plus photo upload.
- Guest and owner authentication, rate limiting, and private photo storage.

Twelve garden chapters are still placeholders. The database tables are ready for real content.

## Technology

| Part | What it uses |
| --- | --- |
| Framework | Next.js 16.5 (App Router, Turbopack) |
| UI | React 19, TypeScript (strict), Tailwind CSS 4 |
| Motion | framer-motion, with reduced-motion support |
| Icons | lucide-react |
| Database, auth, files | Supabase (Postgres, Auth, Storage) |

## Requirements

- Node.js 20 or newer. This project was tested with Node.js 24.
- npm 10 or newer.
- A Supabase project.

## Install and run locally

```bash
cd "C:/Project/a-story-called-us - Copy"
npm install
npm run dev
```

Open <http://localhost:3000>.

Check that the server and Supabase are ready:

```
http://localhost:3000/api/health
```

The answer must contain `"ok": true` and `"supabaseConfigured": true`.

If port 3000 is busy, Next.js prints the port it used. Use that port. Only one dev server can
run per project folder.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server with hot reload |
| `npm run build` | Make an optimized production build |
| `npm start` | Run the production build (run `npm run build` first) |
| `npm run lint` | Run ESLint |
| `npx tsc --noEmit` | Run the TypeScript check |

## Environment variables

Create a file named `.env.local` in the project root. Use `.env.example` as the template.
Never commit `.env.local`. Git ignores all `.env*` files, and `.env.local` holds secrets.

| Variable | Secret | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | No | Public site address, for example `http://localhost:3000` |
| `NEXT_PUBLIC_SUPABASE_URL` | No | Supabase project URL. Use the origin only, without `/rest/v1/` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | No | Supabase anon (public) key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Yes** | Server-only key. Bypasses row security. Never send it to the browser |
| `GUEST_ACCESS_PASSWORD_HASH` | **Yes** | Salted hash of the 6-digit guest passcode |
| `SESSION_SIGNING_SECRET` | **Yes** | Signs the guest cookie. Use 16 characters or more |
| `OWNER_EMAIL` | **Yes** | Owner account email. Used as an allow list |
| `OWNER_USER_ID` | **Yes** | Owner Supabase user id. Used as an allow list |

Notes:

- Server-only values must never start with `NEXT_PUBLIC_`.
- If you set both `OWNER_EMAIL` and `OWNER_USER_ID`, both must match the signed-in user.
  If you set neither, no one can open `/owner`. This check fails closed.
- Restart `npm run dev` after you change `.env.local`.

## Guest access setup

The guest gate asks for a 6-digit passcode. The app never stores the passcode. It stores a
salted scrypt hash in `GUEST_ACCESS_PASSWORD_HASH`.

Make a hash for a passcode (replace `123456` with your own 6 digits):

```bash
node -e "const c=require('crypto'),s=c.randomBytes(16).toString('hex');console.log('scrypt$'+s+'$'+c.scryptSync('123456',s,64).toString('hex'))"
```

Put the printed value in `GUEST_ACCESS_PASSWORD_HASH`. The app accepts two hash formats:
`scrypt$salt$hash` and `salt:hash`. Keep the value secret and do not share the hash.

How the gate works:

- A correct passcode sets the HTTP-only cookie `ascu_guest_session` for 7 days.
- A wrong passcode counts toward a limit of 5 failures per 15 minutes per IP address.
- Failed attempts are stored in the `auth_rate_limits` table.

## Supabase setup

1. Create a project at <https://supabase.com>.
2. In **Project Settings > API**, copy the project URL, the anon key and the service role key
   into `.env.local`. Put only the origin in `NEXT_PUBLIC_SUPABASE_URL` (no `/rest/v1/`).
3. Run the migrations. See the next section.
4. In **Authentication > Users**, create the owner user with an email and a password.
5. Put the owner email in `OWNER_EMAIL` and/or the user id (UID) in `OWNER_USER_ID`.
6. Open `/owner/login` and sign in.

The migrations create a private storage bucket named `story-media`. Keep it private. The app
reads photos with short-lived signed URLs that it makes on the server.

## Database migrations

The SQL files are in `supabase/migrations/`. Run them by hand in the Supabase dashboard:

1. Open **SQL Editor**.
2. Open `supabase/migrations/001_auth_rate_limits.sql`, paste it, and run it.
3. Open `supabase/migrations/002_story_content_and_storage.sql`, paste it, and run it.

Order matters because the app expects all tables and the bucket. The scripts use
`create table if not exists`, so it is safe to run them again.

Tables:

| Table | Holds |
| --- | --- |
| `timeline_events` | Relationship milestones, with an optional photo |
| `memories` | Gallery photos, caption, date and story |
| `love_reasons` | Ten love notes, slots 1 to 10 |
| `auth_rate_limits` | Failed sign-in counters |

Row Level Security is on for all tables and no public policies exist. The app reads and writes
only through server route handlers, after it checks the guest or owner session.

## Owner authentication

- Owner sign-in is separate from the guest passcode. It uses Supabase email and password.
- `/owner` and every `/api/owner/*` route check the Supabase user and the owner allow list.
- Owner sign-in has the same rate limit as the guest gate.
- The Owner Studio has four tabs: Timeline, Memories Gallery, Ten Reasons, Guest Preview.
- Every item can be saved as a draft or published. Guests see published items only.
- Owner preview can include drafts before you publish them.

## Routes

| Route | Access |
| --- | --- |
| `/` | Public. Cupid intro, then the passcode keypad |
| `/garden` | Guest cookie or owner session |
| `/owner` | Owner only |
| `/owner/login` | Public sign-in form |
| `/api/auth/guest` | Public, rate limited |
| `/api/auth/owner` | Public, rate limited |
| `/api/auth/logout` | Public, clears the session |
| `/api/owner/*` | Owner only |
| `/api/health` | Public status check |

## Build and deploy

Local production check:

```bash
npm run build
npm start
```

Deploy on Vercel:

1. Push the repository to GitHub and import it in Vercel.
2. Add every variable from the table above in **Settings > Environment Variables**.
3. Set `NEXT_PUBLIC_SITE_URL` to the real site address.
4. Run both migrations in the production Supabase project.
5. Deploy, then open `/api/health` on the live site. It must report
   `"supabaseConfigured": true`.

Keep the service role key and all secrets in the host's environment settings only.

## Project structure

```
src/app/            Pages and API route handlers
src/components/     Entrance, garden, story, owner and design-system UI
src/lib/auth/       Guest cookie, password hash, rate limit, guards
src/lib/supabase/   Browser, server and admin Supabase clients
src/lib/story/      Story content queries and signed photo URLs
src/lib/garden/     Garden chapter manifest
supabase/           SQL migrations
public/flowers/     Flower artwork used across the garden
```

## Known limits

- Twelve of fifteen garden chapters are placeholders.
- Photo signed URLs last one hour. A very long open page can show broken images.
- Replacing a photo does not delete the old file from storage.
