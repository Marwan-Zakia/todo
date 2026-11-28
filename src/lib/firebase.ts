import type { FirebaseApp } from 'firebase/app';

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseConfigured = Boolean(config.apiKey && config.projectId);

let appPromise: Promise<FirebaseApp> | null = null;

/** Firebase is loaded on demand so the signed-in app never downloads it. */
function app(): Promise<FirebaseApp> {
  appPromise ??= import('firebase/app').then(({ getApps, initializeApp }) => getApps()[0] ?? initializeApp(config));
  return appPromise;
}

/** Opens the Google popup and returns a Firebase ID token for the server to verify. */
export async function googleIdToken(): Promise<string> {
  const [{ getAuth, GoogleAuthProvider, signInWithPopup }, instance] = await Promise.all([import('firebase/auth'), app()]);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(getAuth(instance), provider);
  return result.user.getIdToken();
}

export async function firebaseSignOut() {
  if (!firebaseConfigured) return;
  const [{ getAuth, signOut }, instance] = await Promise.all([import('firebase/auth'), app()]);
  await signOut(getAuth(instance));
}
