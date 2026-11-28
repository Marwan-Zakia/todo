'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Trash2, X } from 'lucide-react';
import { CATEGORY_COLORS, CATEGORY_ICONS, type Category, type Todo } from '@/lib/types';
import { CategoryIcon } from './ui';

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <h2>
          {title}
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </h2>
        {children}
      </div>
    </div>
  );
}

export type CategoryDraft = Pick<Category, 'name' | 'color' | 'icon'>;

export function CategoryModal({
  category,
  onSave,
  onDelete,
  onClose,
}: {
  category: Category | null;
  onSave: (draft: CategoryDraft) => Promise<void>;
  onDelete?: () => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(category?.name ?? '');
  const [color, setColor] = useState(category?.color ?? CATEGORY_COLORS[0]);
  const [icon, setIcon] = useState(category?.icon ?? 'folder');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await onSave({ name: name.trim(), color, icon });
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={category ? 'Edit category' : 'New category'} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="field">
          <label className="label" htmlFor="cat-name">Name</label>
          <input id="cat-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="e.g. Work, Groceries" autoFocus />
        </div>
        <div className="field">
          <span className="label">Colour</span>
          <div className="swatches">
            {CATEGORY_COLORS.map((c) => (
              <button type="button" key={c} className={`swatch ${c === color ? 'on' : ''}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={`Colour ${c}`} />
            ))}
          </div>
        </div>
        <div className="field">
          <span className="label">Icon</span>
          <div className="icon-grid">
            {CATEGORY_ICONS.map((i) => (
              <button type="button" key={i} className={i === icon ? 'on' : ''} style={i === icon ? { background: color } : undefined} onClick={() => setIcon(i)} aria-label={i}>
                <CategoryIcon icon={i} size={17} />
              </button>
            ))}
          </div>
        </div>
        <div className="modal-actions">
          {onDelete && (
            <button
              type="button"
              id="cat-delete"
              className="btn btn-danger"
              onClick={async () => {
                if (!confirm(`Delete "${category?.name}"? Its todos will be kept without a category.`)) return;
                await onDelete();
                onClose();
              }}
            >
              <Trash2 size={16} /> Delete
            </button>
          )}
          <div className="right">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button id="cat-save" className="btn btn-primary" disabled={busy || !name.trim()}>{category ? 'Save' : 'Create'}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export type TodoPatch = Partial<Pick<Todo, 'title' | 'notes' | 'categoryId' | 'priority' | 'dueDate' | 'done'>>;

export function TodoModal({
  todo,
  categories,
  onSave,
  onDelete,
  onClose,
}: {
  todo: Todo;
  categories: Category[];
  onSave: (patch: TodoPatch) => Promise<void>;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(todo.title);
  const [notes, setNotes] = useState(todo.notes);
  const [categoryId, setCategoryId] = useState(todo.categoryId ?? '');
  const [priority, setPriority] = useState<Todo['priority']>(todo.priority);
  const [dueDate, setDueDate] = useState(todo.dueDate ?? '');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    onClose();
    await onSave({ title: title.trim(), notes, categoryId: categoryId || null, priority, dueDate: dueDate || null });
  }

  return (
    <Modal title="Edit task" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="field">
          <label className="label" htmlFor="todo-title">Title</label>
          <input id="todo-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} autoFocus />
        </div>
        <div className="field">
          <label className="label" htmlFor="todo-notes">Notes</label>
          <textarea id="todo-notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} placeholder="Add details…" />
        </div>
        <div className="field row">
          <div>
            <label className="label" htmlFor="todo-cat">Category</label>
            <select id="todo-cat" className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">No category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="todo-priority">Priority</label>
            <select id="todo-priority" className="input" value={priority} onChange={(e) => setPriority(Number(e.target.value) as Todo['priority'])}>
              <option value={0}>Normal</option>
              <option value={1}>Medium</option>
              <option value={2}>High</option>
            </select>
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="todo-due">Due date</label>
          <input id="todo-due" type="date" className="input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </div>
        <div className="modal-actions">
          <button
            type="button"
            id="todo-delete"
            className="btn btn-danger"
            onClick={() => {
              onClose();
              onDelete();
            }}
          >
            <Trash2 size={16} /> Delete
          </button>
          <div className="right">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button id="todo-save" className="btn btn-primary" disabled={!title.trim()}>Save</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
