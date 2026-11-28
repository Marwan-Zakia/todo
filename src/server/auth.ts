import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { cookies } from 'next/headers';
import type { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from './db/client';
import { env, isProduction } from './env';
import { HttpError } from './http';

export const SESSION_COOKIE = 'todo_sid';
const SESSION_TTL_DAYS = 365;
const APP_NAME = 'todo-server';

export interface UserRow {
  id: string;
  email: string | null;
  name: string | null;
  avatar_url: string | null;
}

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

/** Admin app. ID-token verification only needs the project id; the service account is optional. */
function adminApp(): App | null {
  const existing = getApps().find((a) => a.name === APP_NAME);
  if (existing) return existing;
  let account: { project_id: string; client_email: string; private_key: string } | null = null;
  try {
    account = env().FIREBASE_SERVICE_ACCOUNT_JSON ? JSON.parse(env().FIREBASE_SERVICE_ACCOUNT_JSON) : null;
  } catch {
    console.error('FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON');
  }
  const projectId = account?.project_id ?? env().NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) return null;
  return initializeApp(
    {
      projectId,
      ...(account && { credential: cert({ projectId, clientEmail: account.client_email, privateKey: account.private_key }) }),
    },
    APP_NAME,
  );
}

/** Verifies a Firebase ID token server-side and upserts the user. The client never tells us who it is. */
export async function signInWithGoogleToken(idToken: string): Promise<{ user: UserRow; token: string }> {
  const app = adminApp();
  if (!app) throw new HttpError(500, 'Google sign-in is not configured');
  let decoded;
  try {
    decoded = await getAuth(app).verifyIdToken(idToken);
  } catch {
    throw new HttpError(401, 'Invalid Google sign-in');
  }
  const user = await queryOne<UserRow>(
    `INSERT INTO users (google_uid, email, name, avatar_url) VALUES ($1, $2, $3, $4)
     ON CONFLICT (google_uid) DO UPDATE SET email = EXCLUDED.email, name = EXCLUDED.name, avatar_url = EXCLUDED.avatar_url
     RETURNING id, email, name, avatar_url`,
    [
      decoded.uid,
      decoded.email?.toLowerCase() ?? null,
      typeof decoded.name === 'string' ? decoded.name.slice(0, 60) : null,
      decoded.picture ?? null,
    ],
  );
  if (!user) throw new HttpError(500, 'Account creation failed');
  const token = randomBytes(32).toString('base64url');
  await query(
    `INSERT INTO sessions (id_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))`,
    [sha256(token), user.id, SESSION_TTL_DAYS],
  );
  return { user, token };
}

function findSessionUser(token: string) {
  return queryOne<UserRow>(
    `SELECT u.id, u.email, u.name, u.avatar_url
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id_hash = $1 AND s.expires_at > now()`,
    [sha256(token)],
  );
}

export async function deleteSession(token: string) {
  await query(`DELETE FROM sessions WHERE id_hash = $1`, [sha256(token)]);
}

export async function requireUser(req: NextRequest): Promise<UserRow> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user = token ? await findSessionUser(token) : null;
  if (!user) throw new HttpError(401, 'Sign in required');
  return user;
}

/** For server components. */
export async function currentUser(): Promise<UserRow | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? findSessionUser(token) : null;
}

export function writeSessionCookie(res: NextResponse, token: string) {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_DAYS * 24 * 3600,
  });
}
