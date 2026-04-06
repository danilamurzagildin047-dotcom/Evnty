import { Link } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';

export default function Header() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);

  return (
    <header className="bg-surface border-b border-edge px-6 py-4 flex items-center justify-between">
      <Link to="/" className="text-xl font-bold text-white">
        Evnty
      </Link>
      <nav className="flex items-center gap-4">
        {isAuthenticated ? (
          <>
            <span className="text-sm text-gray-400">
              {user?.first_name} {user?.last_name}
            </span>
            <Link
              to="/admin/dashboard"
              className="bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary-hover transition-colors"
            >
              Панель управления
            </Link>
          </>
        ) : (
          <>
            <Link to="/login" className="text-gray-400 hover:text-gray-100">
              Войти
            </Link>
            <Link
              to="/register"
              className="bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary-hover transition-colors"
            >
              Регистрация
            </Link>
          </>
        )}
      </nav>
    </header>
  );
}
