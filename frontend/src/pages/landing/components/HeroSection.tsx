import { Link } from 'react-router-dom';

export default function HeroSection() {
  return (
    <section className="flex-1 flex items-center justify-center bg-linear-to-br from-purple-950 to-base px-6 py-20">
      <div className="max-w-3xl text-center">
        <h1 className="text-5xl font-bold text-gray-100 mb-6">
          Платформа для организаторов мероприятий
        </h1>
        <p className="text-xl text-gray-400 mb-8">
          Создавайте мероприятия, размещайте на карте, продавайте билеты
          и встраивайте виджет на свой сайт.
        </p>
        <div className="flex gap-4 justify-center">
          <Link
            to="/register"
            className="bg-primary text-white px-6 py-3 rounded-lg text-lg font-medium hover:bg-primary-hover transition-colors"
          >
            Создать мероприятие
          </Link>
          <Link
            to="/login"
            className="border border-edge-strong text-gray-300 px-6 py-3 rounded-lg text-lg font-medium hover:bg-surface-hover transition-colors"
          >
            Войти
          </Link>
        </div>
      </div>
    </section>
  );
}
