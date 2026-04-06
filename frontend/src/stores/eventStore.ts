import { create } from 'zustand';
import apiClient from '../api/client';

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string | null;
  created_at: string;
}

export interface EventItem {
  id: string;
  title: string;
  description: string | null;
  category_id: string | null;
  address: string | null;
  city: string | null;
  venue_name: string | null;
  latitude: number | null;
  longitude: number | null;
  start_date: string;
  end_date: string | null;
  price_min: number | null;
  price_max: number | null;
  image_url: string | null;
  max_tickets: number | null;
  created_at: string;
  updated_at: string | null;
  category: Category | null;
}

export interface EventListResponse {
  items: EventItem[];
  total: number;
  page: number;
  per_page: number;
}

export interface EventFilters {
  category_id?: string;
  city?: string;
  date_from?: string;
  date_to?: string;
  price_from?: number;
  price_to?: number;
  search?: string;
  sort?: string;
  page?: number;
  per_page?: number;
  event_ids?: string;
}

interface EventState {
  events: EventItem[];
  total: number;
  page: number;
  perPage: number;
  loading: boolean;
  error: string | null;
  categories: Category[];
  categoriesLoading: boolean;

  fetchMyEvents: (filters?: EventFilters) => Promise<void>;
  fetchCategories: () => Promise<void>;
  createCategory: (data: { name: string; color: string; icon?: string }) => Promise<Category>;
  updateCategory: (id: string, data: { name?: string; color?: string; icon?: string }) => Promise<Category>;
  deleteCategory: (id: string) => Promise<void>;
}

export const useEventStore = create<EventState>((set) => ({
  events: [],
  total: 0,
  page: 1,
  perPage: 20,
  loading: false,
  error: null,
  categories: [],
  categoriesLoading: false,

  fetchMyEvents: async (filters?: EventFilters) => {
    set({ loading: true, error: null });
    try {
      const params = new URLSearchParams();
      if (filters?.category_id) params.set('category_id', filters.category_id);
      if (filters?.city) params.set('city', filters.city);
      if (filters?.date_from) params.set('date_from', filters.date_from);
      if (filters?.date_to) params.set('date_to', filters.date_to);
      if (filters?.price_from != null) params.set('price_from', String(filters.price_from));
      if (filters?.price_to != null) params.set('price_to', String(filters.price_to));
      if (filters?.search) params.set('search', filters.search);
      if (filters?.sort) params.set('sort', filters.sort);
      if (filters?.event_ids) params.set('event_ids', filters.event_ids);
      params.set('page', String(filters?.page || 1));
      params.set('per_page', String(filters?.per_page || 20));
      const { data } = await apiClient.get<EventListResponse>(`/events/my?${params}`);
      set({ events: data.items, total: data.total, page: data.page, perPage: data.per_page });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ошибка загрузки мероприятий';
      set({ error: message });
    } finally {
      set({ loading: false });
    }
  },

  fetchCategories: async () => {
    set({ categoriesLoading: true });
    try {
      const { data } = await apiClient.get<Category[]>('/events/categories/');
      set({ categories: data });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ошибка загрузки категорий';
      set({ error: message });
    } finally {
      set({ categoriesLoading: false });
    }
  },

  createCategory: async (body) => {
    const { data } = await apiClient.post<Category>('/events/categories/', body);
    set((s) => ({ categories: [...s.categories, data] }));
    return data;
  },

  updateCategory: async (id, body) => {
    const { data } = await apiClient.put<Category>(`/events/categories/${id}`, body);
    set((s) => ({ categories: s.categories.map((c) => (c.id === id ? data : c)) }));
    return data;
  },

  deleteCategory: async (id) => {
    await apiClient.delete(`/events/categories/${id}`);
    set((s) => ({ categories: s.categories.filter((c) => c.id !== id) }));
  },
}));
