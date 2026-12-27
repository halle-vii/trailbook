export type ExpenseCategory = 'Accommodation' | 'Food' | 'Transportation' | 'Attractions' | 'Miscellaneous';

export interface Expense {
  id: string;
  tripId: string;
  name: string;
  amount: number;
  currency: string;
  category: ExpenseCategory;
  date?: string;
  notes?: string;
  link?: string;
  emoji?: string;
  paidBy?: string;
  splitWith?: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Budget {
  id: string;
  tripId: string;
  totalAmount: number;
  currency: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CurrencyRate {
  code: string;
  name: string;
  rate: number;
  symbol: string;
}

export interface CurrencyExchangeData {
  baseCurrency: string;
  rates: Record<string, number>;
  lastUpdated: Date;
}

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Accommodation',
  'Food',
  'Transportation',
  'Attractions',
  'Miscellaneous'
];

export const CATEGORY_ICONS: Record<ExpenseCategory, string> = {
  'Accommodation': '🏨',
  'Food': '🍴',
  'Transportation': '🚆',
  'Attractions': '🏛️',
  'Miscellaneous': '📋'
};

export const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  'Accommodation': 'bg-orange-50 border-orange-200',
  'Food': 'bg-yellow-50 border-yellow-200',
  'Transportation': 'bg-green-50 border-green-200',
  'Attractions': 'bg-cyan-50 border-cyan-200',
  'Miscellaneous': 'bg-purple-50 border-purple-200'
};
