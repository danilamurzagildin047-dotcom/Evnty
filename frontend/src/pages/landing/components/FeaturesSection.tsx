const features = [
  {
    icon: '📅',
    title: 'Управление мероприятиями',
    description: 'Создавайте и редактируйте мероприятия с описанием, датами, локацией и фото.',
  },
  {
    icon: '🗺️',
    title: 'Карта событий',
    description: 'Все мероприятия отображаются на интерактивной карте с фильтрацией.',
  },
  {
    icon: '🎟️',
    title: 'Продажа билетов',
    description: 'Гибкая система тарифов, промокоды и аналитика продаж в реальном времени.',
  },
  {
    icon: '🧩',
    title: 'Виджет для сайта',
    description: 'Встраиваемый виджет билетов — добавьте на свой сайт одной строкой кода.',
  },
  {
    icon: '🌐',
    title: 'Визитка организатора',
    description: 'Персональная страница с вашим брендом на поддомене eventlist.ru.',
  },
  {
    icon: '📊',
    title: 'Аналитика и отчёты',
    description: 'Подробная статистика по продажам, посещаемости и эффективности.',
  },
];

export default function FeaturesSection() {
  return (
    <section className="bg-base px-6 py-20">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-3xl font-bold text-gray-100 text-center mb-4">
          Всё для организаторов
        </h2>
        <p className="text-gray-400 text-center mb-12 max-w-2xl mx-auto">
          Полный набор инструментов для создания, продвижения и монетизации мероприятий.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((f) => (
            <div
              key={f.title}
              className="border border-edge rounded-lg p-6 hover:shadow-md transition-shadow"
            >
              <div className="text-3xl mb-4">{f.icon}</div>
              <h3 className="text-lg font-semibold text-gray-100 mb-2">{f.title}</h3>
              <p className="text-gray-400 text-sm">{f.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
