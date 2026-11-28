import type { NextRequest } from 'next/server';
import { requireUser } from '@/server/auth';
import { handle, ok, readJson } from '@/server/http';
import { clearCompleted, createTodo, listTodos, todoCreate } from '@/server/repo';

export const GET = handle(async (req: NextRequest) => {
  const user = await requireUser(req);
  return ok(await listTodos(user.id));
});

export const POST = handle(async (req: NextRequest) => {
  const user = await requireUser(req);
  return ok(await createTodo(user.id, await readJson(req, todoCreate)), { status: 201 });
});

/** Clears all completed todos. */
export const DELETE = handle(async (req: NextRequest) => {
  const user = await requireUser(req);
  await clearCompleted(user.id);
  return ok({});
});
