'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CalendarDays, Check, Flag, Inbox, Layers, LogOut, Pencil, Plus, Search, Sparkles, Sun, Tag, Trash2,
} from 'lucide-react';
import type { Category, PublicUser, Todo } from '@/lib/types';
import { firebaseSignOut } from '@/lib/firebase';
import { CategoryModal, TodoModal, type CategoryDraft, type TodoPatch } from './Modals';
import { api, CategoryDot } from './ui';

type View = 'all' | 'today' | 'inbox' | string; // string = category id
type Status = 'active' | 'done' | 'all';

const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function formatDue(date: string, today: string) {
  if (date === today) return 'Today';
  const tomorrow = localDate(new Date(Date.now() + 86_400_000));
  if (date === tomorrow) return 'Tomorrow';
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function Avatar({ user }: { user: PublicUser }) {
  if (user.avatarUrl) return <img className="avatar" src={user.avatarUrl} alt="" referrerPolicy="no-referrer" />;
  return <span className="avatar">{(user.name ?? user.email ?? '?').trim().charAt(0).toUpperCase()}</span>;
}

export default function TodoApp({
  user,
  initialCategories,
  initialTodos,
}: {
  user: PublicUser;
  initialCategories: Category[];
  initialTodos: Todo[];
}) {
  const router = useRouter();
  const [categories, setCategories] = useState(initialCategories);
  const [todos, setTodos] = useState(initialTodos);
  const [view, setView] = useState<View>('all');
  const [status, setStatus] = useState<Status>('active');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<Set<string>>(new Set());

  // Composer
  const [title, setTitle] = useState('');
  const [newCat, setNewCat] = useState<string>('');
  const [newPriority, setNewPriority] = useState<Todo['priority']>(0);
  const [newDue, setNewDue] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  // Modals
  const [catModal, setCatModal] = useState<{ category: Category | null } | null>(null);
  const [editing, setEditing] = useState<Todo | null>(null);

  const today = localDate();
  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const showError = (err: unknown) => {
    setToast(err instanceof Error ? err.message : 'Something went wrong');
    window.setTimeout(() => setToast(null), 3000);
  };

  // ─── Derived ───────────────────────────────────────────────────────────────
  const inView = (t: Todo) =>
    view === 'all' ? true
    : view === 'today' ? t.dueDate !== null && t.dueDate <= today
    : view === 'inbox' ? t.categoryId === null
    : t.categoryId === view;

  const counts = useMemo(() => {
    const active = todos.filter((t) => !t.done);
    const byCat = new Map<string, number>();
    for (const t of active) if (t.categoryId) byCat.set(t.categoryId, (byCat.get(t.categoryId) ?? 0) + 1);
    return {
      all: active.length,
      today: active.filter((t) => t.dueDate && t.dueDate <= today).length,
      inbox: active.filter((t) => !t.categoryId).length,
      byCat,
    };
  }, [todos, today]);

  const viewTodos = todos.filter(inView);
  const doneInView = viewTodos.filter((t) => t.done).length;
  const pct = viewTodos.length ? Math.round((doneInView / viewTodos.length) * 100) : 0;

  const q = search.trim().toLowerCase();
  const visible = viewTodos
    .filter((t) => (status === 'all' ? true : status === 'done' ? t.done : !t.done))
    .filter((t) => !q || t.title.toLowerCase().includes(q) || t.notes.toLowerCase().includes(q))
    .sort((a, b) => Number(a.done) - Number(b.done) || b.priority - a.priority || (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9') || b.createdAt.localeCompare(a.createdAt));

  const activeCat = catById.get(view);
  const viewTitle = view === 'all' ? 'All tasks' : view === 'today' ? 'Today' : view === 'inbox' ? 'Uncategorised' : (activeCat?.name ?? 'Tasks');
  const greeting = (() => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  })();

  // ─── Mutations (optimistic) ────────────────────────────────────────────────
  async function addTodo(e: React.FormEvent) {
    e.preventDefault();
    const text = title.trim();
    if (!text) return;
    const categoryId = newCat || (activeCat ? activeCat.id : null);
    const dueDate = newDue || (view === 'today' ? today : null);
    const tempId = `tmp-${Date.now()}`;
    const optimistic: Todo = { id: tempId, title: text, notes: '', categoryId, priority: newPriority, dueDate, done: false, createdAt: new Date().toISOString() };
    setTodos((ts) => [optimistic, ...ts]);
    setTitle('');
    setNewPriority(0);
    setNewDue('');
    setStatus((s) => (s === 'done' ? 'active' : s));
    try {
      const created = await api<Todo>('/api/todos', 'POST', { title: text, categoryId, priority: optimistic.priority, dueDate });
      setTodos((ts) => ts.map((t) => (t.id === tempId ? created : t)));
    } catch (err) {
      setTodos((ts) => ts.filter((t) => t.id !== tempId));
      setTitle(text);
      showError(err);
    }
  }

  async function patchTodo(id: string, patch: TodoPatch) {
    const prev = todos;
    setTodos((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    try {
      const updated = await api<Todo>(`/api/todos/${id}`, 'PATCH', patch);
      setTodos((ts) => ts.map((t) => (t.id === id ? updated : t)));
    } catch (err) {
      setTodos(prev);
      showError(err);
    }
  }

  function toggle(todo: Todo) {
    if (todo.id.startsWith('tmp-')) return;
    const willHide = (status === 'active' && !todo.done) || (status === 'done' && todo.done);
    if (willHide) {
      setLeaving((s) => new Set(s).add(todo.id));
      window.setTimeout(() => {
        setLeaving((s) => { const n = new Set(s); n.delete(todo.id); return n; });
        void patchTodo(todo.id, { done: !todo.done });
      }, 380);
    } else {
      void patchTodo(todo.id, { done: !todo.done });
    }
  }

  async function removeTodo(id: string) {
    const prev = todos;
    setTodos((ts) => ts.filter((t) => t.id !== id));
    try {
      await api(`/api/todos/${id}`, 'DELETE');
    } catch (err) {
      setTodos(prev);
      showError(err);
    }
  }

  async function clearDone() {
    const prev = todos;
    setTodos((ts) => ts.filter((t) => !t.done));
    try {
      await api('/api/todos', 'DELETE');
    } catch (err) {
      setTodos(prev);
      showError(err);
    }
  }

  async function saveCategory(draft: CategoryDraft, existing: Category | null) {
    try {
      if (existing) {
        const updated = await api<Category>(`/api/categories/${existing.id}`, 'PATCH', draft);
        setCategories((cs) => cs.map((c) => (c.id === updated.id ? updated : c)));
      } else {
        const created = await api<Category>('/api/categories', 'POST', draft);
        setCategories((cs) => [...cs, created]);
        setView(created.id);
      }
    } catch (err) {
      showError(err);
      throw err;
    }
  }

  async function removeCategory(cat: Category) {
    try {
      await api(`/api/categories/${cat.id}`, 'DELETE');
      setCategories((cs) => cs.filter((c) => c.id !== cat.id));
      setTodos((ts) => ts.map((t) => (t.categoryId === cat.id ? { ...t, categoryId: null } : t)));
      if (view === cat.id) setView('all');
    } catch (err) {
      showError(err);
    }
  }

  async function signOut() {
    await Promise.allSettled([api('/api/session', 'DELETE'), firebaseSignOut()]);
    router.refresh();
  }

  // ─── Render helpers ────────────────────────────────────────────────────────
  const smartViews = [
    { id: 'all', label: 'All tasks', icon: <Layers size={15} />, color: '#8b5cf6', count: counts.all },
    { id: 'today', label: 'Today', icon: <Sun size={15} />, color: '#f59e0b', count: counts.today },
    { id: 'inbox', label: 'Uncategorised', icon: <Inbox size={15} />, color: '#64748b', count: counts.inbox },
  ];

  const avatar = <Avatar user={user} />;

  const circumference = 2 * Math.PI * 22;

  return (
    <div className="shell">
      {/* ── Desktop sidebar ── */}
      <aside className="sidebar">
        <div className="brand">
          <img src="/icon-192.png" alt="" />
          <strong>Tasks</strong>
        </div>

        <nav className="nav-section" aria-label="Views">
          {smartViews.map((v) => (
            <button key={v.id} id={`view-${v.id}`} className={`nav-item ${view === v.id ? 'active' : ''}`} style={{ ['--item-color' as string]: v.color }} onClick={() => setView(v.id)}>
              <span className="cat-dot" style={{ background: `${v.color}26`, color: v.color }}>{v.icon}</span>
              {v.label}
              <span className="count">{v.count || ''}</span>
            </button>
          ))}
        </nav>

        <nav className="nav-section" aria-label="Categories">
          <div className="nav-title">
            Categories
            <button id="add-category" className="icon-btn" style={{ width: 26, height: 26 }} onClick={() => setCatModal({ category: null })} aria-label="New category">
              <Plus size={15} />
            </button>
          </div>
          {categories.length === 0 && (
            <button className="nav-item" onClick={() => setCatModal({ category: null })}>
              <span className="cat-dot" style={{ border: '1px dashed var(--border-strong)' }}><Plus size={14} /></span>
              Create your first category
            </button>
          )}
          {categories.map((c) => (
            <div key={c.id} role="button" tabIndex={0} id={`cat-${c.id}`} className={`nav-item ${view === c.id ? 'active' : ''}`} style={{ ['--item-color' as string]: c.color }}
              onClick={() => setView(c.id)} onKeyDown={(e) => e.key === 'Enter' && setView(c.id)}>
              <CategoryDot icon={c.icon} color={c.color} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
              <span className="count">{counts.byCat.get(c.id) || ''}</span>
              <button className="icon-btn edit" style={{ width: 26, height: 26 }} onClick={(e) => { e.stopPropagation(); setCatModal({ category: c }); }} aria-label={`Edit ${c.name}`}>
                <Pencil size={13} />
              </button>
            </div>
          ))}
        </nav>

        <div className="user-box glass">
          {avatar}
          <div className="meta">
            <div>{user.name ?? 'Signed in'}</div>
            <small>{user.email}</small>
          </div>
          <button id="sign-out" className="icon-btn" onClick={signOut} aria-label="Sign out" title="Sign out">
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <main className="main">
        {/* ── Mobile top bar ── */}
        <div className="topbar">
          <div className="brand">
            <img src="/icon-192.png" alt="" />
            <strong>Tasks</strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {avatar}
            <button id="sign-out-mobile" className="icon-btn" onClick={signOut} aria-label="Sign out">
              <LogOut size={18} />
            </button>
          </div>
        </div>

        {/* ── Mobile category chips ── */}
        <div className="chips" role="tablist" aria-label="Categories">
          {smartViews.map((v) => (
            <button key={v.id} className={`chip ${view === v.id ? 'active' : ''}`} style={{ ['--item-color' as string]: v.color }} onClick={() => setView(v.id)}>
              <span className="cat-dot" style={{ background: `${v.color}26`, color: v.color }}>{v.icon}</span>
              {v.label === 'Uncategorised' ? 'Inbox' : v.label}
              {v.count > 0 && <span style={{ color: 'var(--text-faint)', fontSize: 12 }}>{v.count}</span>}
            </button>
          ))}
          {categories.map((c) => (
            <button key={c.id} className={`chip ${view === c.id ? 'active' : ''}`} style={{ ['--item-color' as string]: c.color }}
              onClick={() => (view === c.id ? setCatModal({ category: c }) : setView(c.id))}>
              <CategoryDot icon={c.icon} color={c.color} size={13} />
              {c.name}
              {view === c.id ? <Pencil size={12} style={{ opacity: 0.6 }} /> : (counts.byCat.get(c.id) ?? 0) > 0 && <span style={{ color: 'var(--text-faint)', fontSize: 12 }}>{counts.byCat.get(c.id)}</span>}
            </button>
          ))}
          <button id="add-category-mobile" className="chip add" onClick={() => setCatModal({ category: null })}>
            <Plus size={15} /> Category
          </button>
        </div>

        <header className="main-header">
          <div>
            <h1>
              {activeCat && <CategoryDot icon={activeCat.icon} color={activeCat.color} size={18} />}
              {viewTitle}
            </h1>
            <div className="sub">
              {view === 'all' ? `${greeting}, ${user.name?.split(' ')[0] ?? 'there'} · ` : ''}
              {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
            </div>
          </div>
          {viewTodos.length > 0 && (
            <div className="progress" aria-label={`${pct}% complete`}>
              <svg className="ring" viewBox="0 0 52 52">
                <defs>
                  <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#a78bfa" />
                    <stop offset="100%" stopColor="#6366f1" />
                  </linearGradient>
                </defs>
                <circle className="track" cx="26" cy="26" r="22" />
                <circle className="bar" cx="26" cy="26" r="22" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - pct / 100)} />
              </svg>
              <div className="pct"><b>{pct}%</b>{doneInView}/{viewTodos.length} done</div>
            </div>
          )}
        </header>

        {/* ── Composer ── */}
        <form className="composer glass" onSubmit={addTodo}>
          <div className="composer-row">
            <span className="plus"><Plus size={20} /></span>
            <input
              id="new-todo"
              ref={titleRef}
              className="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onFocus={() => setComposerOpen(true)}
              placeholder={activeCat ? `Add a task to ${activeCat.name}…` : 'Add a task…'}
              maxLength={200}
              autoComplete="off"
              enterKeyHint="done"
            />
            <button id="add-todo" className="btn btn-primary" disabled={!title.trim()} aria-label="Add task">
              <Plus size={16} /> <span>Add</span>
            </button>
          </div>
          {composerOpen && (
            <div className="composer-opts">
              <label className={`pill ${newCat ? 'on' : ''}`}>
                <Tag size={13} />
                <select id="new-todo-category" value={newCat || activeCat?.id || ''} onChange={(e) => setNewCat(e.target.value)} aria-label="Category">
                  <option value="">No category</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label className={`pill ${newPriority ? 'on' : ''}`}>
                <Flag size={13} />
                <select id="new-todo-priority" value={newPriority} onChange={(e) => setNewPriority(Number(e.target.value) as Todo['priority'])} aria-label="Priority">
                  <option value={0}>Normal</option>
                  <option value={1}>Medium</option>
                  <option value={2}>High</option>
                </select>
              </label>
              <label className={`pill ${newDue ? 'on' : ''}`}>
                <CalendarDays size={13} />
                <input id="new-todo-due" type="date" value={newDue} onChange={(e) => setNewDue(e.target.value)} aria-label="Due date" />
              </label>
            </div>
          )}
        </form>

        {/* ── Toolbar ── */}
        <div className="toolbar">
          <div className="segmented glass" role="tablist">
            {(['active', 'done', 'all'] as Status[]).map((s) => (
              <button key={s} id={`filter-${s}`} className={status === s ? 'on' : ''} onClick={() => setStatus(s)} role="tab" aria-selected={status === s}>
                {s === 'active' ? 'To do' : s === 'done' ? 'Done' : 'All'}
              </button>
            ))}
          </div>
          <div className="search">
            <Search size={15} />
            <input id="search" className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tasks" />
          </div>
        </div>

        {/* ── List ── */}
        {visible.length === 0 ? (
          <div className="empty">
            <div className="empty-icon">{status === 'done' ? <Check size={30} /> : <Sparkles size={30} />}</div>
            <h3>{q ? 'No matches' : status === 'done' ? 'Nothing completed yet' : 'All clear!'}</h3>
            <p>{q ? 'Try a different search.' : status === 'done' ? 'Finished tasks will show up here.' : 'Add a task above to get started.'}</p>
          </div>
        ) : (
          <ul className="list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {visible.map((t) => {
              const cat = t.categoryId ? catById.get(t.categoryId) : undefined;
              const overdue = !t.done && t.dueDate !== null && t.dueDate < today;
              return (
                <li key={t.id} className={`todo glass ${t.done ? 'done' : ''} ${leaving.has(t.id) ? 'leaving' : ''}`}>
                  <button
                    className={`check ${t.done !== leaving.has(t.id) ? 'on' : ''}`}
                    style={cat ? { ['--check-color' as string]: cat.color } : undefined}
                    onClick={() => toggle(t)}
                    aria-label={t.done ? 'Mark as not done' : 'Mark as done'}
                  >
                    <Check size={15} strokeWidth={3.2} />
                  </button>
                  <div className="todo-body" onClick={() => !t.id.startsWith('tmp-') && setEditing(t)}>
                    <div className="todo-title">{t.title}</div>
                    {t.notes && <div className="todo-notes">{t.notes}</div>}
                    {(cat || t.dueDate || t.priority > 0) && (
                      <div className="todo-meta">
                        {cat && view !== cat.id && (
                          <span className="tag" style={{ background: `${cat.color}1f`, color: cat.color }}>{cat.name}</span>
                        )}
                        {t.dueDate && (
                          <span className={`tag ${overdue ? 'overdue' : t.dueDate === today && !t.done ? 'today' : ''}`}>
                            <CalendarDays size={11} /> {overdue ? 'Overdue · ' : ''}{formatDue(t.dueDate, today)}
                          </span>
                        )}
                        {t.priority > 0 && (
                          <span className={`tag p${t.priority}`}><Flag size={11} /> {t.priority === 2 ? 'High' : 'Medium'}</span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="todo-actions">
                    <button className="icon-btn" onClick={() => setEditing(t)} aria-label="Edit" disabled={t.id.startsWith('tmp-')}><Pencil size={15} /></button>
                    <button className="icon-btn" onClick={() => removeTodo(t.id)} aria-label="Delete" disabled={t.id.startsWith('tmp-')}><Trash2 size={15} /></button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {todos.some((t) => t.done) && status !== 'active' && (
          <div className="footer-row">
            <span>{todos.filter((t) => t.done).length} completed</span>
            <button id="clear-done" className="btn btn-ghost" onClick={clearDone}><Trash2 size={14} /> Clear completed</button>
          </div>
        )}
      </main>

      {catModal && (
        <CategoryModal
          category={catModal.category}
          onClose={() => setCatModal(null)}
          onSave={(draft) => saveCategory(draft, catModal.category)}
          onDelete={catModal.category ? () => removeCategory(catModal.category!) : undefined}
        />
      )}
      {editing && (
        <TodoModal
          todo={editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSave={(patch) => patchTodo(editing.id, patch)}
          onDelete={() => removeTodo(editing.id)}
        />
      )}
      {toast && <div className="toast" role="alert">{toast}</div>}
    </div>
  );
}
