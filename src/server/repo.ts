import 'server-only';
import { z } from 'zod';
import type { Category, Todo } from '@/lib/types';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '@/lib/types';
import { query, queryOne } from './db/client';
import { HttpError } from './http';

// ─── Schemas ────────────────────────────────────────────────────────────────
const uuid = z.uuid();

export const categoryInput = z.object({
  name: z.string().trim().min(1, 'Name is required').max(40),
  color: z.enum(CATEGORY_COLORS as [string, ...string[]]),
  icon: z.enum(CATEGORY_ICONS),
});

export const todoCreate = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  notes: z.string().max(2000).optional().default(''),
  categoryId: uuid.nullable().optional().default(null),
  priority: z.union([z.literal(0), z.literal(1), z.literal(2)]).optional().default(0),
  dueDate: z.iso.date().nullable().optional().default(null),
});

export const todoPatch = z
  .object({
    title: z.string().trim().min(1).max(200),
    notes: z.string().max(2000),
    categoryId: uuid.nullable(),
    priority: z.union([z.literal(0), z.literal(1), z.literal(2)]),
    dueDate: z.iso.date().nullable(),
    done: z.boolean(),
  })
  .partial();

// ─── Mapping ────────────────────────────────────────────────────────────────
interface TodoRow {
  id: string;
  category_id: string | null;
  title: string;
  notes: string;
  done: boolean;
  priority: number;
  due_date: string | null;
  created_at: Date;
}

const TODO_COLS = `id, category_id, title, notes, done, priority, to_char(due_date, 'YYYY-MM-DD') AS due_date, created_at`;

const toTodo = (r: TodoRow): Todo => ({
  id: r.id,
  categoryId: r.category_id,
  title: r.title,
  notes: r.notes,
  done: r.done,
  priority: r.priority as Todo['priority'],
  dueDate: r.due_date,
  createdAt: r.created_at.toISOString(),
});

// ─── Categories ─────────────────────────────────────────────────────────────
export function listCategories(userId: string) {
  return query<Category>(`SELECT id, name, color, icon FROM categories WHERE user_id = $1 ORDER BY created_at`, [userId]);
}

export async function createCategory(userId: string, input: z.infer<typeof categoryInput>) {
  const count = await queryOne<{ n: number }>(`SELECT count(*)::int AS n FROM categories WHERE user_id = $1`, [userId]);
  if ((count?.n ?? 0) >= 50) throw new HttpError(400, 'Category limit reached');
  return (await queryOne<Category>(
    `INSERT INTO categories (user_id, name, color, icon) VALUES ($1, $2, $3, $4) RETURNING id, name, color, icon`,
    [userId, input.name, input.color, input.icon],
  ))!;
}

export async function updateCategory(userId: string, id: string, input: z.infer<typeof categoryInput>) {
  const row = await queryOne<Category>(
    `UPDATE categories SET name = $3, color = $4, icon = $5 WHERE id = $1 AND user_id = $2 RETURNING id, name, color, icon`,
    [uuid.parse(id), userId, input.name, input.color, input.icon],
  );
  if (!row) throw new HttpError(404, 'Category not found');
  return row;
}

export async function deleteCategory(userId: string, id: string) {
  await query(`DELETE FROM categories WHERE id = $1 AND user_id = $2`, [uuid.parse(id), userId]);
}

async function assertOwnCategory(userId: string, categoryId: string | null | undefined) {
  if (!categoryId) return;
  const row = await queryOne(`SELECT 1 FROM categories WHERE id = $1 AND user_id = $2`, [categoryId, userId]);
  if (!row) throw new HttpError(400, 'Unknown category');
}

// ─── Todos ──────────────────────────────────────────────────────────────────
export async function listTodos(userId: string) {
  const rows = await query<TodoRow>(
    `SELECT ${TODO_COLS} FROM todos WHERE user_id = $1 ORDER BY done, priority DESC, created_at DESC LIMIT 2000`,
    [userId],
  );
  return rows.map(toTodo);
}

export async function createTodo(userId: string, input: z.infer<typeof todoCreate>) {
  await assertOwnCategory(userId, input.categoryId);
  const row = await queryOne<TodoRow>(
    `INSERT INTO todos (user_id, category_id, title, notes, priority, due_date)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${TODO_COLS}`,
    [userId, input.categoryId, input.title, input.notes, input.priority, input.dueDate],
  );
  return toTodo(row!);
}

const PATCH_COLUMNS = {
  title: 'title',
  notes: 'notes',
  categoryId: 'category_id',
  priority: 'priority',
  dueDate: 'due_date',
  done: 'done',
} as const;

export async function updateTodo(userId: string, id: string, patch: z.infer<typeof todoPatch>) {
  await assertOwnCategory(userId, patch.categoryId);
  const sets: string[] = [];
  const args: unknown[] = [uuid.parse(id), userId];
  for (const [key, col] of Object.entries(PATCH_COLUMNS) as [keyof typeof PATCH_COLUMNS, string][]) {
    if (patch[key] === undefined) continue;
    args.push(patch[key]);
    sets.push(`${col} = $${args.length}`);
  }
  if (patch.done !== undefined) sets.push(`completed_at = ${patch.done ? 'now()' : 'NULL'}`);
  if (!sets.length) throw new HttpError(400, 'Nothing to update');
  const row = await queryOne<TodoRow>(
    `UPDATE todos SET ${sets.join(', ')} WHERE id = $1 AND user_id = $2 RETURNING ${TODO_COLS}`,
    args,
  );
  if (!row) throw new HttpError(404, 'Todo not found');
  return toTodo(row);
}

export async function deleteTodo(userId: string, id: string) {
  await query(`DELETE FROM todos WHERE id = $1 AND user_id = $2`, [uuid.parse(id), userId]);
}

export async function clearCompleted(userId: string) {
  await query(`DELETE FROM todos WHERE user_id = $1 AND done`, [userId]);
}
