import axios from 'axios';
import Constants from 'expo-constants';

const BACKEND_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:8001';

const api = axios.create({
  baseURL: `${BACKEND_URL}/api`,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface Entry {
  id?: string;
  type: 'INCOME' | 'EXPENSE' | 'INVESTMENT';
  merchant: string;
  amount: number;
  date: string;
  category?: string;
  note?: string;
  source?: 'manual' | 'sms';
}

export interface MerchantMapping {
  id?: string;
  merchant_normalized: string;
  mapped_type: 'EXPENSE' | 'INVESTMENT';
  category?: string;
}

export interface DashboardSummary {
  total_income: number;
  total_expense: number;
  total_investment: number;
  income_count: number;
  expense_count: number;
  investment_count: number;
  expense_by_category: Record<string, number>;
  investment_by_category: Record<string, number>;
}

export interface ParsedTransaction {
  merchant: string;
  amount: number;
  date: string;
  type: 'credit' | 'debit';
  original_sms: string;
  confidence: string;
}

export const apiService = {
  // Entries
  async createEntry(entry: Entry): Promise<Entry> {
    const response = await api.post('/entries', entry);
    return response.data;
  },

  async getEntries(params?: { type?: string; start_date?: string; end_date?: string }): Promise<Entry[]> {
    const response = await api.get('/entries', { params });
    return response.data;
  },

  async updateEntry(id: string, entry: Partial<Entry>): Promise<Entry> {
    const response = await api.put(`/entries/${id}`, entry);
    return response.data;
  },

  async deleteEntry(id: string): Promise<void> {
    await api.delete(`/entries/${id}`);
  },

  // Merchant mappings
  async createMerchantMapping(mapping: MerchantMapping): Promise<MerchantMapping> {
    const response = await api.post('/merchant-mappings', mapping);
    return response.data;
  },

  async getMerchantMappings(): Promise<MerchantMapping[]> {
    const response = await api.get('/merchant-mappings');
    return response.data;
  },

  async getMerchantMapping(merchant: string): Promise<MerchantMapping> {
    const response = await api.get(`/merchant-mappings/${merchant}`);
    return response.data;
  },

  // SMS parsing
  async parseSMS(messages: Array<{ sender: string; body: string; date: string }>): Promise<ParsedTransaction[]> {
    const response = await api.post('/parse-sms', { sms_messages: messages });
    return response.data;
  },

  // Dashboard
  async getDashboard(params?: { start_date?: string; end_date?: string }): Promise<DashboardSummary> {
    const response = await api.get('/dashboard', { params });
    return response.data;
  },

  // Export
  async exportCSV(params?: { start_date?: string; end_date?: string }): Promise<string> {
    const response = await api.get('/export-csv', { params });
    return response.data.csv_content;
  },
};
