export default function Footer() {
  return (
    <footer className="bg-base border-t border-edge px-6 py-8">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        <p className="text-gray-500 text-sm">
          © {new Date().getFullYear()} Evnty. Все права защищены.
        </p>
        <div className="flex gap-6 text-sm text-gray-500">
          <a href="#" className="hover:text-gray-300">Политика конфиденциальности</a>
          <a href="#" className="hover:text-gray-300">Условия использования</a>
          <a href="#" className="hover:text-gray-300">Контакты</a>
        </div>
      </div>
    </footer>
  );
}
