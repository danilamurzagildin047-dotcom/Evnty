import { useState } from 'react';
import FontPicker from '../FontPicker';
import ColorPicker from '../ColorPicker';

interface ContactsEditorProps {
  data: Record<string, unknown>;
  onSave: (data: Record<string, unknown>) => void;
}

export default function ContactsEditor({ data, onSave }: ContactsEditorProps) {
  const [email, setEmail] = useState((data.email as string) || '');
  const [phone, setPhone] = useState((data.phone as string) || '');
  const [address, setAddress] = useState((data.address as string) || '');
  const [vk, setVk] = useState(
    ((data.social_links as Record<string, string>) || {}).vk || '',
  );
  const [telegram, setTelegram] = useState(
    ((data.social_links as Record<string, string>) || {}).telegram || '',
  );
  const [fontFamily, setFontFamily] = useState((data.font_family as string) || 'Inter');
  const [bgColor, setBgColor] = useState((data.bg_color as string) || '');

  const handleSave = () => {
    const social_links: Record<string, string> = {};
    if (vk) social_links.vk = vk;
    if (telegram) social_links.telegram = telegram;
    onSave({ email, phone, address, social_links, font_family: fontFamily, bg_color: bgColor });
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1">Email</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full border border-edge-strong rounded-lg px-3 py-2 text-sm"
          placeholder="info@example.com"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1">Телефон</label>
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="w-full border border-edge-strong rounded-lg px-3 py-2 text-sm"
          placeholder="+7 (999) 123-45-67"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1">Адрес</label>
        <input
          type="text"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          className="w-full border border-edge-strong rounded-lg px-3 py-2 text-sm"
          placeholder="Город, улица, дом"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">VK</label>
          <input
            type="url"
            value={vk}
            onChange={(e) => setVk(e.target.value)}
            className="w-full border border-edge-strong rounded-lg px-3 py-2 text-sm"
            placeholder="https://vk.com/..."
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Telegram</label>
          <input
            type="url"
            value={telegram}
            onChange={(e) => setTelegram(e.target.value)}
            className="w-full border border-edge-strong rounded-lg px-3 py-2 text-sm"
            placeholder="https://t.me/..."
          />
        </div>
      </div>
      <FontPicker value={fontFamily} onChange={setFontFamily} />
      <ColorPicker label="Цвет фона секции" value={bgColor} onChange={setBgColor} />
      <button
        onClick={handleSave}
        className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-hover"
      >
        Сохранить
      </button>
    </div>
  );
}
