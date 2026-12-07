import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase, supabaseConfigMissing } from "./lib/supabase";

type Profile = {
  id: string;
  google_id: string | null;
  full_name: string;
  email: string;
  profile_picture: string | null;
  created_at: string;
};

function getAccountProfile(user: User) {
  const identity = user.identities?.find(
    (item) => item.provider === "google",
  );
  const identityData = identity?.identity_data;
  const googleId =
    typeof identityData?.sub === "string"
      ? identityData.sub
      : typeof user.user_metadata.sub === "string"
        ? user.user_metadata.sub
        : null;

  if (!user.email) {
    throw new Error("Your account did not return an email address.");
  }
  if (identity && !googleId) {
    throw new Error("Google did not return an account ID. Please sign in again.");
  }

  return {
    id: user.id,
    google_id: googleId,
    full_name:
      user.user_metadata.full_name ??
      user.user_metadata.name ??
      user.email,
    email: user.email,
    profile_picture:
      user.user_metadata.avatar_url ?? user.user_metadata.picture ?? null,
  };
}

function formatCreatedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;
    void supabase.auth
      .getSession()
      .then(({ data, error: sessionError }) => {
        if (sessionError) throw sessionError;
        if (active) setSession(data.session);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not restore your session.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setProfile(null);
      setError("");
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !session?.user) {
      setProfile(null);
      return;
    }

    let active = true;
    async function saveProfile(user: User) {
      setBusy(true);
      setError("");
      try {
        const accountProfile = getAccountProfile(user);
        const { data, error: saveError } = await supabase!
          .from("google_profiles")
          .upsert(accountProfile, { onConflict: "id" })
          .select()
          .single();

        if (saveError) throw saveError;
        if (active) setProfile(data as Profile);
      } catch (cause) {
        if (active) {
          setError(
            cause instanceof Error
              ? `Could not save your profile: ${cause.message}`
              : "Could not save your profile.",
          );
        }
      } finally {
        if (active) setBusy(false);
      }
    }

    void saveProfile(session.user);
    return () => {
      active = false;
    };
  }, [session]);

  async function signIn() {
    if (!supabase) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin,
          scopes: "openid email profile",
        },
      });
      if (authError) throw authError;
    } catch (cause) {
      setError(
        `Could not start Google sign-in: ${cause instanceof Error ? cause.message : "Please try again."}`,
      );
      setBusy(false);
    }
  }

  async function submitEmailAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError("");
    setNotice("");

    try {
      if (authMode === "signup") {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: window.location.origin,
          },
        });
        if (authError) throw authError;
        if (!data.session) {
          setNotice("Check your email for a confirmation link to finish creating your account.");
        }
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authError) throw authError;
      }
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Authentication failed. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (!supabase) return;
    setBusy(true);
    setError("");
    setNotice("");
    const { error: authError } = await supabase.auth.signOut();
    if (authError) {
      setError(`Could not sign out: ${authError.message}`);
      setBusy(false);
      return;
    }
    setProfile(null);
    setSession(null);
    setBusy(false);
  }

  if (supabaseConfigMissing) {
    return (
      <main className="page-shell">
        <section className="card setup-card">
          <div className="brand-mark" aria-hidden="true">G</div>
          <p className="eyebrow">Google Profile</p>
          <h1>Connect your Supabase project</h1>
          <p className="muted">
            Add <code>VITE_SUPABASE_URL</code> and{" "}
            <code>VITE_SUPABASE_ANON_KEY</code> to your local environment or
            Vercel project settings, then redeploy.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="Google Profile home">
          <span className="brand-mark small" aria-hidden="true">G</span>
          <span>Google Profile</span>
        </a>
        {session && <span className="page-context">Home <span aria-hidden="true">/</span> Profile</span>}
      </header>

      <section className={`card ${session ? "profile-card" : "welcome-card"}`}>
        {!session ? (
          <>
            <div className="hero-icon" aria-hidden="true">
              <span className="brand-mark" aria-hidden="true">G</span>
            </div>
            <p className="eyebrow">Welcome to Google Profile</p>
            <h1>{authMode === "signin" ? "Sign in to your account." : "Create your account."}</h1>
            <p className="muted intro">
              {authMode === "signin"
                ? "Choose a sign-in method to continue to your profile."
                : "Create an account with your email, or continue with Google."}
            </p>
            <form className="auth-form" onSubmit={submitEmailAuth}>
              {authMode === "signup" && (
                <label className="form-field">
                  <span>Full name</span>
                  <input
                    type="text"
                    name="name"
                    autoComplete="name"
                    placeholder="Your name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    required
                    disabled={busy}
                  />
                </label>
              )}
              <label className="form-field">
                <span>Email address</span>
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  disabled={busy}
                />
              </label>
              <label className="form-field">
                <span>Password</span>
                <span className="password-input">
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete={authMode === "signup" ? "new-password" : "current-password"}
                    placeholder={authMode === "signup" ? "At least 6 characters" : "Your password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    minLength={6}
                    required
                    disabled={busy}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    disabled={busy}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </span>
              </label>
              <button className="button button-primary" type="submit" disabled={busy || loading}>
                {busy
                  ? "Please wait..."
                  : authMode === "signin"
                    ? "Sign in with email"
                    : "Create account"}
              </button>
            </form>
            <div className="auth-divider"><span>or</span></div>
            <button className="button button-google" onClick={signIn} disabled={busy || loading}>
              <GoogleIcon />
              <span>{busy ? "Connecting..." : "Continue with Google"}</span>
            </button>
            <p className="auth-switch">
              {authMode === "signin" ? "Don’t have an account?" : "Already have an account?"}{" "}
              <button
                type="button"
                onClick={() => {
                  setAuthMode((mode) => mode === "signin" ? "signup" : "signin");
                  setError("");
                  setNotice("");
                }}
              >
                {authMode === "signin" ? "Create account" : "Sign in"}
              </button>
            </p>
            <p className="footnote">Your profile is saved securely to PostgreSQL.</p>
          </>
        ) : (
          <>
            <p className="eyebrow">Account dashboard</p>
            <h1>Welcome{profile?.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}.</h1>
            <p className="muted intro">Here are your account details.</p>
            {busy && !profile ? (
              <div className="loading-state" role="status">Loading your profile…</div>
            ) : profile ? (
              <div className="account-dashboard">
                <div className="account-summary">
                  <div className="avatar-wrap">
                    {profile.profile_picture ? (
                      <img
                        className="avatar"
                        src={profile.profile_picture}
                        alt={`${profile.full_name}'s profile`}
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="avatar avatar-fallback" role="img" aria-label="No profile picture">
                        {profile.full_name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span className="online-dot" aria-label="Signed in" />
                  </div>
                  <div className="account-summary-copy">
                    <strong>{profile.full_name}</strong>
                    <span>{profile.google_id ? "Google account" : "Email account"}</span>
                  </div>
                </div>
                <div className="details-heading">User details</div>
                <table className="profile-table">
                  <tbody>
                    <tr>
                      <th scope="row">Name</th>
                      <td>{profile.full_name}</td>
                    </tr>
                    <tr>
                      <th scope="row">Email</th>
                      <td>{profile.email}</td>
                    </tr>
                    <tr>
                      <th scope="row">Google ID</th>
                      <td>{profile.google_id ?? "Email account"}</td>
                    </tr>
                    <tr>
                      <th scope="row">Account created</th>
                      <td>{formatCreatedAt(profile.created_at)}</td>
                    </tr>
                  </tbody>
                </table>
                <div className="saved-badge">
                  <span aria-hidden="true">✓</span> Saved to PostgreSQL
                </div>
              </div>
            ) : (
              <div className="loading-state">Your profile details are unavailable.</div>
            )}
            <button className="button button-outline" onClick={signOut} disabled={busy}>
              {busy ? "Please wait..." : "Log out"}
            </button>
          </>
        )}
        {error && <p className="error-message" role="alert">{error}</p>}
        {notice && <p className="notice-message" role="status">{notice}</p>}
      </section>
      <footer className="page-footer">Google OAuth 2.0 · Email authentication · PostgreSQL</footer>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg className="google-icon" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.25 5.48-4.73 7.18l7.72 6C44.43 37.92 46.98 31.7 46.98 24.55Z" />
      <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.72-6c-2.14 1.45-4.89 2.3-8.19 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
    </svg>
  );
}
