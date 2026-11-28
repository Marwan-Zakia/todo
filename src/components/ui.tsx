import { Book, Briefcase, Dumbbell, Folder, Heart, House, ShoppingCart, Star, type LucideProps } from 'lucide-react';
import type { ComponentType } from 'react';

const ICONS: Record<string, ComponentType<LucideProps>> = {
  folder: Folder,
  briefcase: Briefcase,
  home: House,
  heart: Heart,
  shopping: ShoppingCart,
  book: Book,
  dumbbell: Dumbbell,
  star: Star,
};

export function CategoryIcon({ icon, ...props }: { icon: string } & LucideProps) {
  const Icon = ICONS[icon] ?? Folder;
  return <Icon {...props} />;
}

/** Coloured rounded tile with the category icon. */
export function CategoryDot({ icon, color, size = 15 }: { icon: string; color: string; size?: number }) {
  return (
    <span className="cat-dot" style={{ background: `${color}26`, color }}>
      <CategoryIcon icon={icon} size={size} strokeWidth={2.2} />
    </span>
  );
}

/** Tiny fetch wrapper around the `{ ok, data | error }` envelope. */
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401) {
    window.location.reload();
    throw new Error('Session expired');
  }
  if (!res.ok || !json.ok) throw new Error(json.error ?? 'Request failed');
  return json.data as T;
}
