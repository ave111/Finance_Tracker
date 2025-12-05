import { create } from 'zustand';

interface Entry {
  id: string;
  type: 'INCOME' | 'EXPENSE' | 'INVESTMENT';
  merchant: string;
  amount: number;
  date: string;
  category?: string;
  note?: string;
  source: 'manual' | 'sms';
}

interface AppState {
  entries: Entry[];
  isOnboardingComplete: boolean;
  smsPermissionGranted: boolean;
  smsScanDays: number;
  setEntries: (entries: Entry[]) => void;
  addEntry: (entry: Entry) => void;
  updateEntry: (id: string, entry: Partial<Entry>) => void;
  deleteEntry: (id: string) => void;
  completeOnboarding: () => void;
  setSmsPermission: (granted: boolean) => void;
  setSmsScanDays: (days: number) => void;
}

export const useStore = create<AppState>((set) => ({
  entries: [],
  isOnboardingComplete: false,
  smsPermissionGranted: false,
  smsScanDays: 90,
  
  setEntries: (entries) => set({ entries }),
  
  addEntry: (entry) => set((state) => ({ 
    entries: [entry, ...state.entries] 
  })),
  
  updateEntry: (id, updatedEntry) => set((state) => ({
    entries: state.entries.map(e => e.id === id ? { ...e, ...updatedEntry } : e)
  })),
  
  deleteEntry: (id) => set((state) => ({
    entries: state.entries.filter(e => e.id !== id)
  })),
  
  completeOnboarding: () => set({ isOnboardingComplete: true }),
  
  setSmsPermission: (granted) => set({ smsPermissionGranted: granted }),
  
  setSmsScanDays: (days) => set({ smsScanDays: days }),
}));
