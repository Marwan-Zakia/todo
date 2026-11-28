import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { deleteSession, SESSION_COOKIE, signInWithGoogleToken, writeSessionCookie } from '@/server/auth';
import { handle, ok, readJson } from '@/server/http';

/** Exchanges a Firebase ID token for a session cookie. */
export const POST = handle(async (req: NextRequest) => {
  const { idToken } = await readJson(req, z.object({ idToken: z.string().min(10).max(5000) }));
  const { user, token } = await signInWithGoogleToken(idToken);
  const old = req.cookies.get(SESSION_COOKIE)?.value;
  if (old) await deleteSession(old);
  const res = ok({ user: { name: user.name, email: user.email, avatarUrl: user.avatar_url } });
  writeSessionCookie(res, token);
  return res;
});

/** Signs out. */
export const DELETE = handle(async (req: NextRequest) => {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(token);
  const res = ok({});
  res.cookies.delete(SESSION_COOKIE);
  return res;
});
