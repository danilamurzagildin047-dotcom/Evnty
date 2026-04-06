import { useNavigate } from 'react-router-dom';
import type { EventItem } from '../../stores/eventStore';

interface EventCardProps {
  event: EventItem;
  isHighlighted?: boolean;
  onClick?: () => void;
}

export default function EventCard({ event, isHighlighted, onClick }: EventCardProps) {
  const navigate = useNavigate();
  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const formatPrice = () => {
    if (event.price_min == null && event.price_max == null) return 'Бесплатно';
    if (event.price_min != null && event.price_max != null && event.price_min !== event.price_max)
      return `${event.price_min} – ${event.price_max} ₽`;
    return `${event.price_min ?? event.price_max} ₽`;
  };

  return (
    <div
      onClick={onClick}
      className={`bg-surface rounded-lg border overflow-hidden cursor-pointer transition-all hover:shadow-md ${
        isHighlighted ? 'border-purple-500 ring-2 ring-purple-200' : 'border-edge'
      }`}
    >
      {event.image_url && (
        <img
          src={event.image_url}
          alt={event.title}
          className="w-full h-40 object-cover"
        />
      )}
      <div className="p-4 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-gray-100 line-clamp-2">{event.title}</h3>
          {event.category && (
            <span
              className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium text-white shrink-0"
              style={{ backgroundColor: event.category.color }}
            >
              {event.category.name}
            </span>
          )}
        </div>

        <p className="text-sm text-gray-500">{formatDate(event.start_date)}</p>

        {event.address && (
          <p className="text-sm text-gray-400 flex items-center gap-1">
            <span className="text-gray-400">📍</span> {event.address}
            {event.city && `, ${event.city}`}
          </p>
        )}

        <p className="text-sm font-medium text-purple-400">{formatPrice()}</p>

        {event.description && (
          <p className="text-sm text-gray-500 line-clamp-2">{event.description}</p>
        )}

        <button
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/events/${event.id}`);
          }}
          className="text-xs text-purple-400 hover:text-purple-300 font-medium"
        >
          Подробнее →
        </button>
      </div>
    </div>
  );
}
