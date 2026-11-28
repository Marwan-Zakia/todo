import type { NextRequest } from 'next/server';
import { requireUser } from '@/server/auth';
import { handle, ok, readJson } from '@/server/http';
import { deleteTodo, todoPatch, updateTodo } from '@/server/repo';

export const PATCH = handle(async (req: NextRequest, ctx: RouteContext<'/api/todos/[id]'>) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  return ok(await updateTodo(user.id, id, await readJson(req, todoPatch)));
});

export const DELETE = handle(async (req: NextRequest, ctx: RouteContext<'/api/todos/[id]'>) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  await deleteTodo(user.id, id);
  return ok({});
});
