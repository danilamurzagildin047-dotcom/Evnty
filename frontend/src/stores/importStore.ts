import { create } from 'zustand';
import apiClient from '../api/client';

export interface ImportError {
  row: number;
  column: string;
  message: string;
}

export interface ImportResult {
  total: number;
  success: number;
  errors: ImportError[];
  created_event_ids: string[];
}

export interface ImportHistoryItem {
  id: string;
  filename: string;
  total: number;
  success: number;
  errors_count: number;
  status: 'processing' | 'completed' | 'failed';
  created_at: string;
}

export interface ImportHistoryDetail extends ImportHistoryItem {
  error_details: ImportError[] | null;
  created_event_ids: string[] | null;
  file_url: string | null;
}

export interface ImportHistoryListResponse {
  items: ImportHistoryItem[];
  total: number;
}

interface ImportState {
  importing: boolean;
  result: ImportResult | null;
  history: ImportHistoryItem[];
  historyTotal: number;
  historyDetail: ImportHistoryDetail | null;
  loading: boolean;
  error: string | null;
  historyError: string | null;

  importCSV: (file: File) => Promise<ImportResult | null>;
  downloadTemplate: () => Promise<void>;
  fetchHistory: (page?: number, perPage?: number) => Promise<void>;
  fetchHistoryDetail: (id: string) => Promise<void>;
  clearResult: () => void;
}

export const useImportStore = create<ImportState>((set) => ({
  importing: false,
  result: null,
  history: [],
  historyTotal: 0,
  historyDetail: null,
  loading: false,
  error: null,
  historyError: null,

  importCSV: async (file: File) => {
    set({ importing: true, error: null, result: null });
    try {
      const formData = new FormData();
      formData.append('file', file);
      const { data } = await apiClient.post<ImportResult>('/import/csv', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      set({ result: data, importing: false });
      return data;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Ошибка импорта';
      set({ error: message, importing: false });
      return null;
    }
  },

  downloadTemplate: async () => {
    try {
      const { data } = await apiClient.get('/import/template', {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(data as Blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'import_template.csv';
      link.click();
      window.URL.revokeObjectURL(url);
    } catch {
      // silent
    }
  },

  fetchHistory: async (page = 1, perPage = 20) => {
    set({ loading: true, historyError: null });
    try {
      const { data } = await apiClient.get<ImportHistoryListResponse>('/import/history', {
        params: { page, per_page: perPage },
      });
      set({ history: data.items, historyTotal: data.total, loading: false });
    } catch {
      set({ loading: false, historyError: 'Не удалось загрузить историю импортов' });
    }
  },

  fetchHistoryDetail: async (id: string) => {
    set({ loading: true, historyDetail: null });
    try {
      const { data } = await apiClient.get<ImportHistoryDetail>(`/import/history/${id}`);
      set({ historyDetail: data, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  clearResult: () => set({ result: null, error: null }),
}));
