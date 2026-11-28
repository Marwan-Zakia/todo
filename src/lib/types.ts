/** Shared between server and client. */
export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export interface Todo {
  id: string;
  categoryId: string | null;
  title: string;
  notes: string;
  done: boolean;
  priority: 0 | 1 | 2;
  dueDate: string | null;
  createdAt: string;
}

export interface PublicUser {
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
}

export const CATEGORY_COLORS = ['#8b5cf6', '#ec4899', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#64748b'];
export const CATEGORY_ICONS = ['folder', 'briefcase', 'home', 'heart', 'shopping', 'book', 'dumbbell', 'star'] as const;
