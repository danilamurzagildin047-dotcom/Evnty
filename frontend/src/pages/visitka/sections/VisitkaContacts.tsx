import { useGoogleFont } from '../useGoogleFont';
import { getSectionColors } from '../utils/contrastColor';

interface VisitkaContactsProps {
  data: Record<string, unknown>;
}

export default function VisitkaContacts({ data }: VisitkaContactsProps) {
  const email = (data.email as string) || '';
  const phone = (data.phone as string) || '';
  const address = (data.address as string) || '';
  const socialLinks = (data.social_links as Record<string, string>) || {};
  const fontFamily = (data.font_family as string) || '';
  const bgColor = (data.bg_color as string) || '';

  useGoogleFont(fontFamily);
  const colors = getSectionColors(bgColor);
  const headingStyle = { color: colors ? colors.heading : '#f3f4f6' };
  const mutedStyle = { color: colors ? colors.muted : '#9ca3af' };
  const bodyStyle = { color: colors ? colors.body : '#d1d5db' };

  return (
    <section
      className="w-full"
      style={{ ...(bgColor ? { backgroundColor: bgColor } : {}) }}
    >
      <div
        className="max-w-4xl mx-auto px-6 py-16"
        style={{ ...(fontFamily ? { fontFamily } : {}) }}
      >
      <h2 className="text-3xl font-bold mb-6" style={headingStyle}>Контакты</h2>
      <div className="grid md:grid-cols-2 gap-8">
        <div className="space-y-4">
          {email && (
            <div>
              <p className="text-sm" style={mutedStyle}>Email</p>
              <a href={`mailto:${email}`} className="text-gray-400 hover:underline">
                {email}
              </a>
            </div>
          )}
          {phone && (
            <div>
              <p className="text-sm" style={mutedStyle}>Телефон</p>
              <a href={`tel:${phone}`} className="text-gray-400 hover:underline">
                {phone}
              </a>
            </div>
          )}
          {address && (
            <div>
              <p className="text-sm" style={mutedStyle}>Адрес</p>
              <p className="text-gray-400" style={bodyStyle}>{address}</p>
            </div>
          )}
        </div>
        {Object.keys(socialLinks).length > 0 && (
          <div>
            <p className="text-sm mb-2" style={mutedStyle}>Социальные сети</p>
            <div className="flex gap-3">
              {socialLinks.vk && (
                <a
                  href={socialLinks.vk}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-blue-500 text-white rounded-lg text-sm hover:bg-blue-600"
                >
                  VK
                </a>
              )}
              {socialLinks.telegram && (
                <a
                  href={socialLinks.telegram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-sky-500 text-white rounded-lg text-sm hover:bg-sky-600"
                >
                  Telegram
                </a>
              )}
            </div>
          </div>
        )}
      </div>
      </div>
    </section>
  );
}
