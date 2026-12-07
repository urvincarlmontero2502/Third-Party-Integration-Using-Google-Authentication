# Google Profile

A small account sign-in app built with React, Vite, and Supabase. Users can create an account or sign in with email and password, or use Google OAuth 2.0. The app stores each authenticated user's name, email, and profile-picture URL in Supabase PostgreSQL, along with their Google account ID when they use Google. Profiles are upserted by the Supabase Auth user ID, preventing duplicate rows. Row-level security lets each signed-in user access only their own row.

## Run locally

1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env.local` and set your Supabase project URL and anon/publishable key.
3. Apply the SQL migrations in `supabase/migrations/` in filename order using the Supabase SQL Editor.
4. Configure email authentication and Google sign-in in Supabase (steps below).
5. Run `npm install` and `npm run dev`, then open the local URL printed by Vite.

## Configure Google sign-in

1. In Google Cloud Console, configure the OAuth consent screen and create a Web application OAuth client.
2. In **Supabase → Authentication → Providers → Google**, enable Google and paste its OAuth client ID and client secret.
3. Add the Supabase callback URL shown on that provider page to the Google OAuth client's **Authorized redirect URIs**. It follows this format: `https://<project-ref>.supabase.co/auth/v1/callback`.
4. In **Supabase → Authentication → URL Configuration**, set the Site URL to your deployed app origin and add the local and deployed app origins to the Redirect URLs allowlist (for example `http://localhost:5173` and `https://your-app.vercel.app`).
5. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local`. The anon key is intended for browser use; never put the Google client secret or a Supabase service-role key in the frontend.

Supabase Auth redirects back to the app after Google verifies the user. The app reads the authenticated Google identity, then upserts the profile in `google_profiles`. The migration enables RLS and restricts reads/writes to the matching Supabase Auth user.

Email/password account creation and sign-in use Supabase Auth directly. If email confirmation is enabled in Supabase, new users must follow the confirmation link before they can sign in. Email-only accounts are saved in the same profile table with a null `google_id`.

## Deploy to Vercel

Import the repository into Vercel, set the build command to `npm run build`, the output directory to `dist`, and add both `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as environment variables. Redeploy after setting the variables. Add the Vercel deployment origin to Supabase's Redirect URLs allowlist. The included `vercel.json` supports client-side route fallback.

## Deploy to Render

Create a **Static Site** from this repository; Render can use the included `render.yaml` Blueprint configuration. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the Render environment settings, then deploy. Add the Render site origin to Supabase's Redirect URLs allowlist.

## Demonstration checklist

- Show the sign-in page and click **Continue with Google**.
- Complete a real Google sign-in and show the redirect to the profile page.
- Show the name, email, profile picture, and **Saved to PostgreSQL** indicator.
- In the Supabase Table Editor, open `google_profiles` to show the stored row and its `google_id`, `full_name`, `email`, `profile_picture`, and `created_at`.
- Sign out and confirm the app returns to the sign-in page.
