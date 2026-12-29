export type TransactionType = 'income' | 'cost' | 'expense' | 'asset' | 'liability' | 'equity';

export interface Transaction {
  id: string;
  idcategoria?: string;
  title: string;
  amount: number;
  date: Date;
  dateIso?: string;
  category: string;
  type: TransactionType;
  rawTipo?: string;
  description?: string;
}

export interface AccountingCategory {
  id: string;
  nombre: string;
  tipo: string;
  codigo?: string | null;
}

export interface MonthlyMetric {
  monthKey: string;
  label: string;
  income: number;
  outflow: number;
  net: number;
}

export interface CategoryBreakdown {
  category: string;
  total: number;
  percent: number;
}
