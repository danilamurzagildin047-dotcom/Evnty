import { create } from 'zustand';
import apiClient from '../api/client';

export interface TicketCategory {
  id: string;
  event_id: string;
  name: string;
  price: number;
  max_quantity: number;
  sold_count: number;
  is_active: boolean;
  created_at: string;
}

export interface Order {
  id: string;
  event_id: string;
  customer_email: string;
  customer_name: string;
  customer_phone: string | null;
  total_amount: number;
  status: 'pending' | 'paid' | 'cancelled' | 'refunded';
  payment_id: string | null;
  items_data: { category_id: string; quantity: number }[] | null;
  created_at: string;
  updated_at: string | null;
}

export interface OrderListResponse {
  items: Order[];
  total: number;
  page: number;
  per_page: number;
}

export interface TicketItem {
  id: string;
  order_id: string;
  ticket_category_id: string;
  qr_code_url: string | null;
  qr_data: string;
  is_used: boolean;
  used_at: string | null;
  deactivation_reason: 'used' | 'deactivated' | 'refunded' | null;
  created_at: string;
}

export interface TicketTableItem {
  id: string;
  order_id: string;
  ticket_category_id: string;
  qr_code_url: string | null;
  qr_data: string;
  is_used: boolean;
  used_at: string | null;
  deactivation_reason: 'used' | 'deactivated' | 'refunded' | null;
  created_at: string;
  customer_name: string;
  customer_email: string;
  order_status: string;
  category_name: string | null;
  category_price: number | null;
  payment_id: string | null;
  order_created_at: string;
}

export interface TicketTableListResponse {
  items: TicketTableItem[];
  total: number;
  page: number;
  per_page: number;
}

export interface CategoryStats {
  name: string;
  sold: number;
  max_quantity: number;
  revenue: number;
}

export interface TicketStats {
  total_tickets: number;
  sold_tickets: number;
  total_revenue: number;
  categories: CategoryStats[];
}

export interface VerifyResult {
  valid: boolean;
  message: string;
  ticket?: TicketItem;
  category_name?: string;
}

interface TicketState {
  categories: TicketCategory[];
  orders: Order[];
  ordersTotal: number;
  ordersPage: number;
  ordersPerPage: number;
  ticketsList: TicketTableItem[];
  ticketsTotal: number;
  ticketsPage: number;
  ticketsPerPage: number;
  stats: TicketStats | null;
  loading: boolean;
  error: string | null;

  fetchCategories: (eventId: string) => Promise<void>;
  createCategory: (data: {
    event_id: string;
    name: string;
    price: number;
    max_quantity: number;
    is_active?: boolean;
  }) => Promise<TicketCategory>;
  updateCategory: (
    id: string,
    data: { name?: string; price?: number; max_quantity?: number; is_active?: boolean },
  ) => Promise<TicketCategory>;
  deleteCategory: (id: string) => Promise<void>;

  fetchOrders: (params?: {
    event_id?: string;
    status?: string;
    page?: number;
    per_page?: number;
  }) => Promise<void>;
  refundOrder: (orderId: string) => Promise<void>;

  fetchTicketsList: (params: { event_id: string; page?: number; per_page?: number }) => Promise<void>;

  fetchStats: (eventId: string) => Promise<void>;
  verifyTicket: (qrData: string) => Promise<VerifyResult>;

  createOrder: (data: {
    event_id: string;
    customer_email: string;
    customer_name: string;
    customer_phone?: string;
    items: { ticket_category_id: string; quantity: number }[];
  }) => Promise<{ order_id: string; confirmation_url: string }>;
  fetchOrder: (orderId: string) => Promise<Order>;
  fetchOrderTickets: (orderId: string) => Promise<TicketItem[]>;
  deactivateTicket: (ticketId: string) => Promise<TicketItem>;
  reactivateTicket: (ticketId: string) => Promise<TicketItem>;
  refundTicket: (ticketId: string) => Promise<TicketItem>;
}

export const useTicketStore = create<TicketState>((set) => ({
  categories: [],
  orders: [],
  ordersTotal: 0,
  ordersPage: 1,
  ordersPerPage: 20,
  ticketsList: [],
  ticketsTotal: 0,
  ticketsPage: 1,
  ticketsPerPage: 50,
  stats: null,
  loading: false,
  error: null,

  fetchCategories: async (eventId) => {
    const { data } = await apiClient.get<TicketCategory[]>(
      `/tickets/categories/?event_id=${eventId}`,
    );
    set({ categories: data });
  },

  createCategory: async (body) => {
    const { data } = await apiClient.post<TicketCategory>('/tickets/categories/', body);
    set((s) => ({ categories: [...s.categories, data] }));
    return data;
  },

  updateCategory: async (id, body) => {
    const { data } = await apiClient.put<TicketCategory>(`/tickets/categories/${id}`, body);
    set((s) => ({ categories: s.categories.map((c) => (c.id === id ? data : c)) }));
    return data;
  },

  deleteCategory: async (id) => {
    await apiClient.delete(`/tickets/categories/${id}`);
    set((s) => ({ categories: s.categories.filter((c) => c.id !== id) }));
  },

  fetchOrders: async (params) => {
    set({ loading: true, error: null });
    try {
      const qs = new URLSearchParams();
      if (params?.event_id) qs.set('event_id', params.event_id);
      if (params?.status) qs.set('status', params.status);
      qs.set('page', String(params?.page || 1));
      qs.set('per_page', String(params?.per_page || 20));
      const { data } = await apiClient.get<OrderListResponse>(`/tickets/orders/?${qs}`);
      set({
        orders: data.items,
        ordersTotal: data.total,
        ordersPage: data.page,
        ordersPerPage: data.per_page,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ошибка загрузки заказов';
      set({ error: message });
    } finally {
      set({ loading: false });
    }
  },

  refundOrder: async (orderId) => {
    const { data } = await apiClient.post<Order>(`/tickets/orders/${orderId}/refund`);
    set((s) => ({ orders: s.orders.map((o) => (o.id === orderId ? data : o)) }));
  },

  fetchTicketsList: async (params) => {
    set({ loading: true, error: null });
    try {
      const qs = new URLSearchParams();
      qs.set('event_id', params.event_id);
      qs.set('page', String(params.page || 1));
      qs.set('per_page', String(params.per_page || 50));
      const { data } = await apiClient.get<TicketTableListResponse>(`/tickets/tickets/?${qs}`);
      set({
        ticketsList: data.items,
        ticketsTotal: data.total,
        ticketsPage: data.page,
        ticketsPerPage: data.per_page,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ошибка загрузки билетов';
      set({ error: message });
    } finally {
      set({ loading: false });
    }
  },

  fetchStats: async (eventId) => {
    const { data } = await apiClient.get<TicketStats>(
      `/tickets/tickets/stats?event_id=${eventId}`,
    );
    set({ stats: data });
  },

  verifyTicket: async (qrData) => {
    const { data } = await apiClient.post<VerifyResult>(`/tickets/tickets/verify/${qrData}`);
    return data;
  },

  createOrder: async (body) => {
    const { data } = await apiClient.post<{ order_id: string; confirmation_url: string }>(
      '/tickets/orders/',
      body,
    );
    return data;
  },

  fetchOrder: async (orderId) => {
    const { data } = await apiClient.get<Order>(`/tickets/orders/${orderId}`);
    return data;
  },

  fetchOrderTickets: async (orderId) => {
    const { data } = await apiClient.get<TicketItem[]>(`/tickets/orders/${orderId}/tickets`);
    return data;
  },

  deactivateTicket: async (ticketId) => {
    const { data } = await apiClient.patch<TicketItem>(`/tickets/tickets/${ticketId}/deactivate`);
    set((s) => ({
      ticketsList: s.ticketsList.map((t) =>
        t.id === ticketId
          ? { ...t, is_used: data.is_used, used_at: data.used_at, deactivation_reason: data.deactivation_reason }
          : t
      ),
    }));
    return data;
  },

  reactivateTicket: async (ticketId) => {
    const { data } = await apiClient.patch<TicketItem>(`/tickets/tickets/${ticketId}/reactivate`);
    set((s) => ({
      ticketsList: s.ticketsList.map((t) =>
        t.id === ticketId
          ? { ...t, is_used: data.is_used, used_at: data.used_at, deactivation_reason: data.deactivation_reason }
          : t
      ),
    }));
    return data;
  },

  refundTicket: async (ticketId) => {
    const { data } = await apiClient.post<TicketItem>(`/tickets/tickets/${ticketId}/refund`);
    set((s) => ({
      ticketsList: s.ticketsList.map((t) =>
        t.id === ticketId
          ? { ...t, is_used: data.is_used, used_at: data.used_at, deactivation_reason: data.deactivation_reason }
          : t
      ),
    }));
    return data;
  },
}))
