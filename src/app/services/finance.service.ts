import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import {
  AccountingCategory,
  CategoryBreakdown,
  MonthlyMetric,
  Transaction,
  TransactionType,
} from '../models/transaction.model';
import { environment } from '../../environments/environment';

function mapTipo(tipo: string): TransactionType {
  switch (tipo) {
    case 'Ingreso':    return 'income';
    case 'Costo':      return 'cost';
    case 'Gasto':      return 'expense';
    case 'Activo':     return 'asset';
    case 'Pasivo':     return 'liability';
    case 'Patrimonio': return 'equity';
    default:           return 'expense';
  }
}

export function mapTypeToBackend(type: TransactionType | string): string {
  switch (type) {
    case 'income':    return 'Ingreso';
    case 'cost':      return 'Costo';
    case 'expense':   return 'Gasto';
    case 'asset':     return 'Activo';
    case 'liability': return 'Pasivo';
    case 'equity':    return 'Patrimonio';
    default:          return type || 'Gasto';
  }
}

/**
 * Location-agnostic calendar date parser (prevents UTC midnight -> previous day drift in UTC-5).
 * Uses Temporal.PlainDate when natively available, with a safe local Y/M/D fallback.
 */
export function parseCalendarDate(raw: string | Date | null | undefined): { date: Date; iso: string } {
  if (!raw) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return { date: new Date(y, now.getMonth(), now.getDate()), iso: `${y}-${m}-${d}` };
  }
  if (raw instanceof Date && !isNaN(raw.getTime())) {
    const y = raw.getFullYear();
    const m = String(raw.getMonth() + 1).padStart(2, '0');
    const d = String(raw.getDate()).padStart(2, '0');
    return { date: new Date(y, raw.getMonth(), raw.getDate()), iso: `${y}-${m}-${d}` };
  }
  const str = String(raw).trim();
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const iso = `${match[1]}-${match[2]}-${match[3]}`;
    const TemporalAny = (globalThis as any).Temporal;
    if (TemporalAny?.PlainDate?.from) {
      try {
        const pd = TemporalAny.PlainDate.from(iso);
        return { date: new Date(pd.year, pd.month - 1, pd.day), iso };
      } catch {
        // fallback below
      }
    }
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    return { date: new Date(y, m - 1, d), iso };
  }
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return { date: new Date(y, parsed.getMonth(), parsed.getDate()), iso: `${y}-${m}-${d}` };
  }
  return parseCalendarDate(null);
}

const MONTH_SHORT_ES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

@Injectable({ providedIn: 'root' })
export class FinanceService {
  private url = environment.url;
  private cache = new Map<string, Transaction[]>();
  private categoriesCache = new Map<string, AccountingCategory[]>();

  constructor(private http: HttpClient) {}

  loadTransactions(idcliente: string, idcreador: string): Observable<Transaction[]> {
    return this.http.post<any>(this.url + 'getmovimientos', { idcliente, idcreador }).pipe(
      map(resp => {
        const txs: Transaction[] =
          resp?.ok === true && Array.isArray(resp.data)
            ? resp.data.map((row: any) => {
                const { date, iso } = parseCalendarDate(row.fecha);
                return {
                  id: String(row.id),
                  idcategoria: row.idcategoria != null ? String(row.idcategoria) : undefined,
                  title: row.descripcion,
                  amount: Number(row.monto),
                  date,
                  dateIso: iso,
                  category: row.nombre_categoria,
                  type: mapTipo(row.tipo),
                  rawTipo: row.tipo,
                };
              })
            : [];
        this.cache.set(String(idcliente), txs);
        return txs;
      }),
      catchError(() => {
        this.cache.set(String(idcliente), []);
        return of([]);
      })
    );
  }

  loadCategories(idcliente: string, idcreador: string): Observable<AccountingCategory[]> {
    return this.http.post<any>(this.url + 'getype', { idcliente, idcreador }).pipe(
      map(resp => {
        const list: AccountingCategory[] =
          resp?.ok === true && Array.isArray(resp.data)
            ? resp.data
                .filter((c: any) => c.tipo !== 'Grupo')
                .map((c: any) => ({
                  id: String(c.id),
                  nombre: c.nombre,
                  tipo: c.tipo,
                  codigo: c.codigo ?? null,
                }))
            : [];
        this.categoriesCache.set(String(idcliente), list);
        return list;
      }),
      catchError(() => of([]))
    );
  }

  getCategories(clientId: string): AccountingCategory[] {
    return this.categoriesCache.get(String(clientId)) ?? [];
  }

  createCategory(payload: { idcliente: string; idcreador: string; nombre: string; tipo: string; codigo?: string | null }) {
    return this.http.post<any>(this.url + 'insertcatego', payload);
  }

  createMovement(payload: {
    idcliente: string;
    idcreador: string;
    idcategoria: string;
    descripcion: string;
    monto: number;
    tipo: string;
    fecha?: string;
  }) {
    return this.http.post<any>(this.url + 'insertarmovimiento', payload);
  }

  createMovementsBulk(payload: {
    idcliente: string;
    idcreador: string;
    movimientos: { idcategoria: string; descripcion: string; monto: number; tipo: string; fecha?: string }[];
  }) {
    return this.http.post<any>(this.url + 'insertarmovimientosbulk', payload);
  }

  updateMovement(payload: {
    id: string;
    idcliente: string;
    idcreador: string;
    idcategoria: string;
    descripcion: string;
    monto: number;
    tipo: string;
    fecha?: string;
  }) {
    return this.http.post<any>(this.url + 'updatemovimiento', payload);
  }

  deleteMovement(payload: { id: string; idcliente: string; idcreador: string }) {
    return this.http.post<any>(this.url + 'deletemovimiento', payload);
  }

  getTransactions(clientId: string): Transaction[] {
    return this.cache.get(String(clientId)) ?? [];
  }

  getTotalIncome(clientId: string): number {
    return this.getTransactions(clientId).filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  }

  getTotalCosts(clientId: string): number {
    return this.getTransactions(clientId).filter(t => t.type === 'cost').reduce((s, t) => s + t.amount, 0);
  }

  getTotalExpenses(clientId: string): number {
    return this.getTransactions(clientId).filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  }

  getGrossProfit(clientId: string): number {
    return this.getTotalIncome(clientId) - this.getTotalCosts(clientId);
  }

  getNetProfit(clientId: string): number {
    return this.getTotalIncome(clientId) - this.getTotalCosts(clientId) - this.getTotalExpenses(clientId);
  }

  getTotalAssets(clientId: string): number {
    return this.getTransactions(clientId).filter(t => t.type === 'asset').reduce((s, t) => s + t.amount, 0);
  }

  getTotalLiabilities(clientId: string): number {
    return this.getTransactions(clientId).filter(t => t.type === 'liability').reduce((s, t) => s + t.amount, 0);
  }

  getTotalEquityEntries(clientId: string): number {
    return this.getTransactions(clientId).filter(t => t.type === 'equity').reduce((s, t) => s + t.amount, 0);
  }

  getTotalEquity(clientId: string): number {
    return this.getTotalAssets(clientId) - this.getTotalLiabilities(clientId);
  }

  getMonthlySeries(clientId: string, maxMonths = 12): MonthlyMetric[] {
    const txs = this.getTransactions(clientId);
    const mapByMonth = new Map<string, { income: number; outflow: number }>();

    for (const t of txs) {
      const iso = t.dateIso || parseCalendarDate(t.date).iso;
      const key = iso.slice(0, 7); // YYYY-MM
      if (!mapByMonth.has(key)) {
        mapByMonth.set(key, { income: 0, outflow: 0 });
      }
      const bucket = mapByMonth.get(key)!;
      if (t.type === 'income') {
        bucket.income += t.amount;
      } else if (t.type === 'expense' || t.type === 'cost') {
        bucket.outflow += t.amount;
      }
    }

    const sortedKeys = Array.from(mapByMonth.keys()).sort();
    const sliced = sortedKeys.slice(-maxMonths);
    return sliced.map(key => {
      const [yStr, mStr] = key.split('-');
      const mIdx = Math.max(0, Math.min(11, Number(mStr) - 1));
      const b = mapByMonth.get(key)!;
      return {
        monthKey: key,
        label: `${MONTH_SHORT_ES[mIdx]} ${yStr.slice(2)}`,
        income: Math.round(b.income * 100) / 100,
        outflow: Math.round(b.outflow * 100) / 100,
        net: Math.round((b.income - b.outflow) * 100) / 100,
      };
    });
  }

  getTopCategories(clientId: string, kind: 'income' | 'outflow', limit = 6): CategoryBreakdown[] {
    const txs = this.getTransactions(clientId).filter(t =>
      kind === 'income' ? t.type === 'income' : t.type === 'expense' || t.type === 'cost'
    );
    const byCat = new Map<string, number>();
    let grand = 0;
    for (const t of txs) {
      const name = t.category || 'Sin categoría';
      byCat.set(name, (byCat.get(name) || 0) + t.amount);
      grand += t.amount;
    }
    return Array.from(byCat.entries())
      .filter(([, total]) => total > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([category, total]) => ({
        category,
        total: Math.round(total * 100) / 100,
        percent: grand > 0 ? Math.round((total / grand) * 1000) / 10 : 0,
      }));
  }

  addTransaction(clientId: string, transaction: Transaction) {
    const existing = this.cache.get(String(clientId)) ?? [];
    this.cache.set(String(clientId), [transaction, ...existing]);
  }
}
