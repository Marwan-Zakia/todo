/**
 * Ordered, append-only schema migrations. Never edit an applied one; add a new entry instead.
 */
export const migrations: { id: string; sql: string }[] = [
  {
    id: '001_init',
    sql: `
      CREATE TABLE users (
        id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        google_uid  text NOT NULL UNIQUE,
        email       text,
        name        text,
        avatar_url  text,
        created_at  timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE sessions (
        id_hash     text PRIMARY KEY,
        user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at  timestamptz NOT NULL,
        created_at  timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX sessions_user_idx ON sessions(user_id);

      CREATE TABLE categories (
        id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name        text NOT NULL,
        color       text NOT NULL,
        icon        text NOT NULL DEFAULT 'folder',
        created_at  timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX categories_user_idx ON categories(user_id);

      CREATE TABLE todos (
        id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        category_id  uuid REFERENCES categories(id) ON DELETE SET NULL,
        title        text NOT NULL,
        notes        text NOT NULL DEFAULT '',
        done         boolean NOT NULL DEFAULT false,
        priority     smallint NOT NULL DEFAULT 0,
        due_date     date,
        created_at   timestamptz NOT NULL DEFAULT now(),
        completed_at timestamptz
      );
      CREATE INDEX todos_user_idx ON todos(user_id, done, created_at DESC);
    `,
  },
];
