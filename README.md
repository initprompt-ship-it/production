# InitPrompt

InitPrompt is a responsive editorial site for short videos and articles about AI & Technology, Leadership, Career Growth and Workplace Insights. Supabase Auth protects the publisher Studio, and Supabase Postgres stores published posts.

## Development

```sh
npm install
npm run dev
```

Run `npm run build` to type-check and create a production build.

## Local publisher sign-in

Copy `.env.example` to `.env.local`. For local development without Supabase, set `LOCAL_ADMIN_EMAIL` and `LOCAL_ADMIN_PASSWORD` in `.env.local`, then restart the Vite server. The password is read only by the Vite development server and is never embedded in the browser bundle. These settings are excluded from Git; do not rename them with a `VITE_` prefix or expose the development server publicly.

Local posts are saved in that browser's local storage and are not shared. This local sign-in is for development only, not production access control.

Article content supports bold, italic, underline, headings, bulleted and numbered lists, inline code, and links through the Studio formatting toolbar.

## Supabase setup

1. Create a Supabase project and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (or `VITE_SUPABASE_ANON_KEY`) in `.env.local`.
2. Apply migrations `supabase/migrations/0001_initprompt_posts.sql` through `0009_story_reactions.sql` in order in the Supabase SQL Editor. Migration 0008 creates the public thumbnail bucket; migration 0009 enables shared like/dislike counts.
3. Create or update the publisher account in Supabase Auth with the designated email. The database trigger assigns the admin role when that account is created or its email changes. Sign in again after applying the migration so the session JWT includes the role. Never put the role in user-editable metadata.
4. Sign in using the publisher email and password registered in Supabase Auth. Only sessions whose signed JWT contains the admin app-metadata role see Studio. New posts are published immediately and are publicly readable; row-level security restricts publishing, editing, deleting, and thumbnail uploads to admins. Readers can like or dislike a story once per browser; Supabase stores shared counts.

Only the project URL and public anon/publishable key belong in `VITE_*` browser variables. The root `.env` is loaded automatically by Vite and contains the public production Supabase settings; `.env.local` can override them for local development and is excluded from Git. Never put a Supabase service-role key or local admin password in `.env` or any `VITE_*` variable. The seeded cards are local sample content; posts created in Studio are stored in Supabase.

For production, Vite reads the root `.env` during build; equivalent variables can instead be set in the hosting provider's build environment. Rebuild the app and serve the generated `dist` directory; do not expose the Vite development server publicly. Without these variables the publisher sign-in is disabled and posts cannot be published.
