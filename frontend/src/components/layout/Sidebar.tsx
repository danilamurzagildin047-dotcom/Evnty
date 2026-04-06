import { useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { BarChart3, CalendarDays, Ticket, LayoutGrid, Globe, CreditCard, LogOut, CheckCircle, AlertCircle, PanelLeftClose, PanelLeftOpen, type LucideIcon } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';

const navItems: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/admin/dashboard', label: 'Дашборд', icon: BarChart3 },
  { to: '/admin/events', label: 'Мероприятия', icon: CalendarDays },
  { to: '/admin/tickets', label: 'Билеты', icon: Ticket },
  { to: '/admin/widgets', label: 'Виджеты', icon: LayoutGrid },
  { to: '/admin/sites', label: 'Сайты', icon: Globe },
  { to: '/admin/payment-settings', label: 'Оплата', icon: CreditCard },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export default function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const yookassaConfigured = useAuthStore((s) => s.yookassaConfigured);
  const fetchYookassaStatus = useAuthStore((s) => s.fetchYookassaStatus);
  const navigate = useNavigate();

  useEffect(() => {
    fetchYookassaStatus();
  }, [fetchYookassaStatus]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside className={`${collapsed ? 'w-16' : 'w-64'} bg-[#0d0d0d] text-white h-screen flex flex-col overflow-y-auto transition-[width] duration-200`}>
      <div className={`flex items-center ${collapsed ? 'justify-center px-2' : 'justify-between px-6'} py-5`}>
        {!collapsed && <h1 className="text-xl font-bold text-white">Evnty</h1>}
        <button
          onClick={onToggle}
          className="text-gray-400 hover:text-white transition-colors p-1 rounded-lg hover:bg-white/5"
        >
          {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
        </button>
      </div>
      <nav className={`flex-1 ${collapsed ? 'px-2' : 'px-3'} py-4 space-y-1`}>
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            title={collapsed ? item.label : undefined}
            className={({ isActive }) =>
              `flex items-center ${collapsed ? 'justify-center' : 'gap-3'} px-3 py-2.5 rounded-lg text-sm transition-colors ${
                isActive
                  ? 'bg-white/10 text-white'
                  : 'text-gray-400 hover:bg-white/5 hover:text-white'
              }`
            }
          >
            <item.icon className="h-5 w-5 shrink-0" />
            {!collapsed && <span className="flex-1">{item.label}</span>}
            {!collapsed && item.to === '/admin/payment-settings' && yookassaConfigured !== null && (
              yookassaConfigured
                ? <CheckCircle className="h-4 w-4 text-green-500 shrink-0" />
                : <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
            )}
          </NavLink>
        ))}
      </nav>
      <div className={`${collapsed ? 'px-2' : 'px-3'} py-4 border-t border-white/10`}>
        {user && !collapsed && (
          <p className="px-3 mb-2 text-sm text-gray-400 truncate">
            {user.first_name} {user.last_name}
          </p>
        )}
        <button
          onClick={handleLogout}
          title={collapsed ? 'Выйти' : undefined}
          className={`flex items-center ${collapsed ? 'justify-center' : 'gap-3'} px-3 py-2.5 rounded-lg text-sm text-gray-400 hover:bg-white/5 hover:text-white transition-colors w-full`}
        >
          <LogOut className="h-5 w-5 shrink-0" />
          {!collapsed && <span>Выйти</span>}
        </button>
      </div>
    </aside>
  );
}
