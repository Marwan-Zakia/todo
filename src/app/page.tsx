import SignIn from '@/components/SignIn';
import TodoApp from '@/components/TodoApp';
import { currentUser } from '@/server/auth';
import { listCategories, listTodos } from '@/server/repo';

export default async function Home() {
  const user = await currentUser();
  if (!user) return <SignIn />;

  const [categories, todos] = await Promise.all([listCategories(user.id), listTodos(user.id)]);
  return (
    <TodoApp
      user={{ name: user.name, email: user.email, avatarUrl: user.avatar_url }}
      initialCategories={categories}
      initialTodos={todos}
    />
  );
}
