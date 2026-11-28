'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Cloud, FolderKanban, Smartphone } from 'lucide-react';
import { firebaseConfigured, googleIdToken } from '@/lib/firebase';

export default function SignIn() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn() {
    setBusy(true);
    setError(null);
    try {
      const idToken = await googleIdToken();
      const res = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Sign-in failed');
      router.refresh();
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setError(err instanceof Error ? err.message : 'Sign-in failed');
      }
      setBusy(false);
    }
  }

  return (
    <main className="signin">
      <section className="signin-card glass">
        <img className="signin-logo" src="/icon-192.png" alt="Tasks logo" />
        <h1>
          Get things <em>done.</em>
        </h1>
        <p>Your todos, organised into categories and synced to your Google account on every device.</p>
        <ul className="signin-features">
          <li>
            <FolderKanban size={18} /> Colour-coded categories
          </li>
          <li>
            <Cloud size={18} /> Saved to your account
          </li>
          <li>
            <Smartphone size={18} /> Install it on your phone
          </li>
        </ul>
        <button id="google-signin" className="btn google-btn" onClick={signIn} disabled={busy || !firebaseConfigured}>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
          </svg>
          {busy ? 'Signing in…' : 'Continue with Google'}
        </button>
        {!firebaseConfigured && <div className="error-text">Firebase is not configured (NEXT_PUBLIC_FIREBASE_* env vars).</div>}
        {error && <div className="error-text">{error}</div>}
      </section>
    </main>
  );
}
