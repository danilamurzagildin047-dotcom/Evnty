import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import LandingPage from '../pages/landing/LandingPage';
import AdminLayout from '../components/layout/AdminLayout';
import VisitkaPage from '../pages/visitka/VisitkaPage';
import OrderStatusPage from '../pages/checkout/OrderStatusPage';
import CheckoutPage from '../pages/checkout/CheckoutPage';
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage';
import PrivateRoute from '../components/PrivateRoute';
import SiteSettingsPage from '../pages/admin/SiteSettingsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
    },
  },
});

function AppRouter() {
  const hostname = window.location.hostname;

  // Production domain routing
  if (hostname === 'eventlist.ru' || hostname === 'www.eventlist.ru') {
    return (
      <Routes>
        <Route path="/*" element={<LandingPage />} />
      </Routes>
    );
  }

  if (hostname === 'app.eventlist.ru') {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/admin/sites/:siteId" element={<PrivateRoute><SiteSettingsPage /></PrivateRoute>} />
        <Route path="/admin/*" element={<PrivateRoute><AdminLayout /></PrivateRoute>} />
        <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
      </Routes>
    );
  }

  // Wildcard subdomain → Visitka
  if (
    hostname.endsWith('.eventlist.ru') &&
    hostname !== 'app.eventlist.ru' &&
    hostname !== 'www.eventlist.ru'
  ) {
    const slug = hostname.replace('.eventlist.ru', '');
    return (
      <Routes>
        <Route path="/checkout/:eventId" element={<CheckoutPage />} />
        <Route path="/order/:orderId/status" element={<OrderStatusPage />} />
        <Route path="/*" element={<VisitkaPage slug={slug} />} />
      </Routes>
    );
  }

  // Dev routing (localhost)
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/landing" replace />} />
      <Route path="/landing" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="/admin/sites/:siteId" element={<PrivateRoute><SiteSettingsPage /></PrivateRoute>} />
      <Route path="/admin/*" element={<PrivateRoute><AdminLayout /></PrivateRoute>} />
      <Route path="/sites/:slug" element={<VisitkaPage />} />
      <Route path="/sites/preview/:previewId" element={<VisitkaPage />} />
      <Route path="/checkout/:eventId" element={<CheckoutPage />} />
      <Route path="/order/:orderId/status" element={<OrderStatusPage />} />
    </Routes>
  );
}

export default function Router() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRouter />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
