import type { NextRequest } from 'next/server';
import { requireUser } from '@/server/auth';
import { handle, ok, readJson } from '@/server/http';
import { categoryInput, createCategory, listCategories } from '@/server/repo';

export const GET = handle(async (req: NextRequest) => {
  const user = await requireUser(req);
  return ok(await listCategories(user.id));
});

export const POST = handle(async (req: NextRequest) => {
  const user = await requireUser(req);
  return ok(await createCategory(user.id, await readJson(req, categoryInput)), { status: 201 });
});
