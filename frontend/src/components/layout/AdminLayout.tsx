import { lazy, Suspense, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import Sidebar from './Sidebar';

const DashboardPage = lazy(() => import('../../pages/admin/DashboardPage'));
const EventsPage = lazy(() => import('../../pages/admin/EventsPage'));
const EventCreatePage = lazy(() => import('../../pages/admin/EventCreatePage'));
const EventEditPage = lazy(() => import('../../pages/admin/EventEditPage'));
const SiteListPage = lazy(() => import('../../pages/admin/SiteListPage'));
const WidgetListPage = lazy(() => import('../../pages/admin/WidgetListPage'));
const WidgetSettingsPage = lazy(() => import('../../pages/admin/WidgetSettingsPage'));
const TicketsPage = lazy(() => import('../../pages/admin/TicketsPage'));
const TicketVerifyPage = lazy(() => import('../../pages/admin/TicketVerifyPage'));
const PaymentSettingsPage = lazy(() => import('../../pages/admin/PaymentSettingsPage'));


export default function AdminLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem('sidebar-collapsed') === 'true'
  );

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      localStorage.setItem('sidebar-collapsed', String(!prev));
      return !prev;
    });
  };

  const fallback = (
    <div className="flex items-center justify-center py-12">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
    </div>
  );

  return (
    <div className="flex min-h-screen">
      <div className="fixed top-0 left-0 h-screen z-40">
        <Sidebar collapsed={sidebarCollapsed} onToggle={toggleSidebar} />
      </div>
      <div className={`flex-1 flex flex-col ${sidebarCollapsed ? 'ml-16' : 'ml-64'} transition-[margin] duration-200`}>
        <main className="flex-1 bg-base p-6">
          <Suspense fallback={fallback}>
            <Routes>
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="events" element={<EventsPage />} />
              <Route path="events/create" element={<EventCreatePage />} />
              <Route path="events/:eventId/edit" element={<EventEditPage />} />
              <Route path="tickets" element={<TicketsPage />} />
              <Route path="tickets/verify" element={<TicketVerifyPage />} />
              <Route path="widgets" element={<WidgetListPage />} />
              <Route path="widgets/:widgetId" element={<WidgetSettingsPage />} />
              <Route path="sites" element={<SiteListPage />} />
              <Route path="payment-settings" element={<PaymentSettingsPage />} />
            </Routes>
          </Suspense>
        </main>
      </div>
    </div>
  );
}
