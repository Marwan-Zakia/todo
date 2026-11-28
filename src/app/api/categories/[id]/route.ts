import type { NextRequest } from 'next/server';
import { requireUser } from '@/server/auth';
import { handle, ok, readJson } from '@/server/http';
import { categoryInput, deleteCategory, updateCategory } from '@/server/repo';

export const PATCH = handle(async (req: NextRequest, ctx: RouteContext<'/api/categories/[id]'>) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  return ok(await updateCategory(user.id, id, await readJson(req, categoryInput)));
});

/** Todos in the deleted category are kept and become uncategorised (ON DELETE SET NULL). */
export const DELETE = handle(async (req: NextRequest, ctx: RouteContext<'/api/categories/[id]'>) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  await deleteCategory(user.id, id);
  return ok({});
});
