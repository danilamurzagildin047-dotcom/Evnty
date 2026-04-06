import { Link } from 'react-router-dom';

export default function ForgotPasswordPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-base px-4">
      <div className="w-full max-w-md bg-surface rounded-lg border border-edge p-8">
        <h1 className="text-2xl font-bold text-gray-100 mb-2 text-center">Сброс пароля</h1>
        <p className="text-gray-500 text-center mb-6">Функция в разработке</p>
        <Link
          to="/login"
          className="block text-center text-purple-400 hover:underline"
        >
          Вернуться ко входу
        </Link>
      </div>
    </div>
  );
}
