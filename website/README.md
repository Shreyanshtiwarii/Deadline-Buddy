# Deadline Buddy — Download Website

Official single-page Android APK download website for **Deadline Buddy**, an offline-first assignment deadline planner with real full-screen alarms, smart daily reminders, weekly load radar, and zero tracking.

## Tech Stack

- **React + Vite + TypeScript**
- **Tailwind CSS** (`@tailwindcss/vite`)
- **Framer Motion** (`framer-motion`)
- **Lucide Icons** (`lucide-react`)
- **Supabase JS Client** (`@supabase/supabase-js`) for the live download counter

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a local environment file from `.env.example`:
   ```bash
   cp .env.example .env
   ```

3. Fill in your environment variables in `.env`:

   | Variable | Description |
   | --- | --- |
   | `VITE_SUPABASE_URL` | Your Supabase project URL (e.g. `https://xxxx.supabase.co`). Optional — if omitted, the download counter hides gracefully. |
   | `VITE_SUPABASE_ANON_KEY` | Your Supabase public anon key. |
   | `VITE_GITHUB_REPO` | `owner/repo` that hosts the Releases. The site then shows the newest version + APK size automatically and, if `VITE_APK_URL` is empty, downloads `https://github.com/<owner>/<repo>/releases/latest/download/DeadlineBuddy.apk`. |
   | `VITE_APK_URL` | Direct download URL to your release APK (e.g. a GitHub Releases asset link `https://github.com/<user>/<repo>/releases/latest/download/DeadlineBuddy.apk`). |

4. Start the development server:
   ```bash
   npm run dev
   ```

5. Build for production:
   ```bash
   npm run build
   ```

## Supabase Setup (Download Counter)

Open the **SQL Editor** in your Supabase project and run the following SQL once to create the `downloads` table, public read policy, and atomic `increment_downloads()` RPC function:

```sql
create table downloads (id int primary key default 1, count bigint not null default 0);
insert into downloads (id, count) values (1, 0);
alter table downloads enable row level security;
create policy "read" on downloads for select using (true);
create or replace function increment_downloads() returns bigint
language sql security definer as $$
  update downloads set count = count + 1 where id = 1 returning count;
$$;
grant execute on function increment_downloads() to anon;
```

## Replacing App Screenshots

Placeholder vector screenshots live in `/public/screens/`:
- `/public/screens/dashboard.svg`
- `/public/screens/assignments.svg`
- `/public/screens/calendar.svg`
- `/public/screens/alarm.svg`
- `/public/screens/settings.svg`

To replace them with real Android screenshots (e.g. `.png` or `.webp`), drop your files into `/public/screens/` and update the `src` paths in `src/lib/content.ts`.

## Deploying to Vercel

1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/new).
3. Set **Root Directory** to `website` (this site lives inside the app repo), then keep the detected **Vite** framework preset (`Build Command: npm run build`, `Output Directory: dist`).
4. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_APK_URL` under **Project Settings → Environment Variables**.
5. Click **Deploy**.
