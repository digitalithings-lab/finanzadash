import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FinanceService } from '../../../services/finance.service';
import { ToastService } from '../../../services/toast.service';
import { Transaction } from '../../../models/transaction.model';
import { IconComponent } from '../../../shared/icon/icon.component';

@Component({
  selector: 'app-client-movements',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="fp-page-container">
      <div class="fp-page-header">
        <div>
          <h1 class="fp-page-title">Mis Movimientos</h1>
          <p class="fp-page-subtitle">Libro diario en tiempo real registrado por tu contable</p>
        </div>
        <div class="header-actions">
          <button type="button" class="fp-btn fp-btn-outline fp-btn-sm" [disabled]="filtered.length === 0" (click)="exportCsv()">
            <app-icon name="download" [size]="15"></app-icon>
            <span>Exportar CSV</span>
          </button>
          <button type="button" class="fp-btn fp-btn-ghost fp-btn-sm" (click)="load()">
            <app-icon name="refresh" [size]="16"></app-icon>
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      <!-- KPIs -->
      <div class="kpi-grid">
        <div class="fp-card kpi-box">
          <p class="fp-label">Ingresos</p>
          <div *ngIf="loading" class="fp-skeleton" style="width: 75%; height: 22px; margin-top: 8px;"></div>
          <p *ngIf="!loading" class="kpi-val fp-num" style="color: var(--fp-success);">{{ formatCurrency(totalIncome) }}</p>
        </div>
        <div class="fp-card kpi-box">
          <p class="fp-label">Costos Directos</p>
          <div *ngIf="loading" class="fp-skeleton" style="width: 75%; height: 22px; margin-top: 8px;"></div>
          <p *ngIf="!loading" class="kpi-val fp-num" style="color: var(--fp-warning);">{{ formatCurrency(totalCosts) }}</p>
        </div>
        <div class="fp-card kpi-box">
          <p class="fp-label">Gastos Operativos</p>
          <div *ngIf="loading" class="fp-skeleton" style="width: 75%; height: 22px; margin-top: 8px;"></div>
          <p *ngIf="!loading" class="kpi-val fp-num" style="color: var(--fp-danger);">{{ formatCurrency(totalExpenses) }}</p>
        </div>
        <div class="fp-card kpi-box kpi-box--primary">
          <p class="fp-label" style="color: rgba(255,255,255,0.82);">Utilidad Neta</p>
          <div *ngIf="loading" class="fp-skeleton" style="width: 75%; height: 22px; margin-top: 8px; opacity: 0.35;"></div>
          <p *ngIf="!loading" class="kpi-val fp-num" style="color: #FFFFFF;">{{ formatCurrency(netProfit) }}</p>
        </div>
      </div>

      <!-- Buscador y filtros -->
      <div class="fp-card filter-bar">
        <div class="search-box">
          <app-icon name="search" [size]="18" style="color: var(--fp-text-muted);"></app-icon>
          <input
            type="search"
            [(ngModel)]="search"
            placeholder="Buscar por descripción, categoría o fecha..."
            aria-label="Buscar movimiento"
          />
        </div>
        <select [(ngModel)]="tipoFilter" class="filter-select" aria-label="Filtrar por tipo">
          <option value="all">Todos los tipos</option>
          <option value="Ingreso">Ingresos</option>
          <option value="Costo">Costos</option>
          <option value="Gasto">Gastos</option>
          <option value="Activo">Activos</option>
          <option value="Pasivo">Pasivos</option>
          <option value="Patrimonio">Patrimonio</option>
        </select>
        <select [(ngModel)]="categoryFilter" class="filter-select" aria-label="Filtrar por categoría">
          <option value="all">Todas las categorías</option>
          <option *ngFor="let cat of availableCategories" [value]="cat">{{ cat }}</option>
        </select>
        <select [(ngModel)]="sortBy" class="filter-select" aria-label="Ordenar movimientos">
          <option value="date_desc">Más recientes</option>
          <option value="date_asc">Más antiguos</option>
          <option value="amount_desc">Mayor monto</option>
          <option value="amount_asc">Menor monto</option>
        </select>
      </div>

      <div class="results-meta" *ngIf="!loading">
        <span>Mostrando <strong>{{ filtered.length }}</strong> de {{ transactions.length }} movimiento(s)</span>
        <button
          *ngIf="search || tipoFilter !== 'all' || categoryFilter !== 'all'"
          type="button"
          class="fp-btn fp-btn-ghost fp-btn-sm"
          (click)="clearFilters()"
        >
          Limpiar filtros
        </button>
      </div>

      <!-- Tabla responsiva (Modern Web Guidance: sticky headers + @container mobile cards) -->
      <div class="fp-card table-card">
        <div *ngIf="loading" class="skeleton-rows">
          <div *ngFor="let r of [1,2,3,4,5]" class="skeleton-row">
            <div class="fp-skeleton" style="width: 14%; height: 14px;"></div>
            <div class="fp-skeleton" style="width: 42%; height: 14px;"></div>
            <div class="fp-skeleton" style="width: 18%; height: 14px;"></div>
            <div class="fp-skeleton" style="width: 14%; height: 14px;"></div>
          </div>
        </div>

        <div
          *ngIf="!loading"
          class="table-wrapper"
          tabindex="0"
          role="region"
          aria-label="Tabla de movimientos contables"
        >
          <table class="mov-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Descripción</th>
                <th>Categoría</th>
                <th>Tipo</th>
                <th style="text-align: right;">Monto</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let t of filtered">
                <th class="muted nowrap date-cell">{{ t.date | date:'mediumDate' }}</th>
                <td class="bold" data-label="Descripción">{{ t.title }}</td>
                <td class="muted" data-label="Categoría">{{ t.category }}</td>
                <td data-label="Tipo">
                  <span class="badge" [ngClass]="badgeClass(t.rawTipo || '')">{{ t.rawTipo || t.type }}</span>
                </td>
                <td
                  style="text-align: right;"
                  class="bold nowrap fp-num"
                  data-label="Monto"
                  [style.color]="isNegative(t) ? 'var(--fp-danger)' : 'var(--fp-success)'"
                >
                  {{ isNegative(t) ? '-' : '+' }}{{ formatCurrency(absAmount(t.amount)) }}
                </td>
              </tr>
              <tr *ngIf="filtered.length === 0">
                <td colspan="5" class="empty-row">
                  No hay movimientos contables que coincidan con tu búsqueda.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .header-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin-bottom: 16px;
    }
    @media (max-width: 820px) {
      .kpi-grid { grid-template-columns: repeat(2, 1fr); }
    }
    .kpi-box { padding: 16px; }
    .kpi-box--primary {
      background: linear-gradient(135deg, #1F3347, #3D9A8F);
      border: 0;
    }
    .kpi-val { margin: 6px 0 0; font-size: 20px; font-weight: 800; }

    .filter-bar {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      padding: 12px 14px;
      margin-bottom: 10px;
    }

    .search-box {
      flex: 1;
      min-width: 220px;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 0 6px;
    }

    .search-box input {
      flex: 1;
      border: 0;
      outline: none;
      background: transparent;
      font-size: 13.5px;
      color: var(--fp-text);
      min-width: 0;
    }

    .filter-select {
      padding: 8px 12px;
      border-radius: 10px;
      border: 1px solid var(--fp-border);
      background: var(--fp-bg);
      color: var(--fp-text);
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
    }

    .results-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 10px;
      padding: 0 4px;
      font-size: 12.5px;
      color: var(--fp-text-secondary);
    }

    .table-card {
      padding: 0;
      overflow: hidden;
    }

    .skeleton-rows {
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .skeleton-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .table-wrapper {
      overflow: auto;
      max-height: 62vh;
      container-type: inline-size;
    }

    .mov-table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
      font-size: 13px;
    }

    .mov-table thead {
      position: sticky;
      top: 0;
      z-index: 2;
    }

    .mov-table thead th {
      background: var(--fp-surface-muted);
      text-align: left;
      padding: 12px 14px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--fp-text-secondary);
      border-bottom: 1px solid var(--fp-border);
    }

    .mov-table tbody th.date-cell {
      text-align: left;
      font-weight: 600;
      padding: 12px 14px;
      border-bottom: 1px solid var(--fp-border-subtle);
    }

    .mov-table tbody td {
      padding: 12px 14px;
      border-bottom: 1px solid var(--fp-border-subtle);
      color: var(--fp-text);
    }

    .mov-table tbody tr:hover td,
    .mov-table tbody tr:hover th {
      background: var(--fp-surface-muted);
    }

    .bold { font-weight: 700; }
    .muted { color: var(--fp-text-secondary); }
    .nowrap { white-space: nowrap; }
    .empty-row { text-align: center; padding: 38px; color: var(--fp-text-secondary); }

    @container (width < 640px) {
      .mov-table,
      .mov-table thead,
      .mov-table tbody,
      .mov-table tr,
      .mov-table th,
      .mov-table td {
        display: block;
      }

      .mov-table thead {
        display: none;
      }

      .mov-table tbody tr {
        margin: 10px 12px;
        border: 1px solid var(--fp-border);
        border-radius: 14px;
        overflow: hidden;
        background: var(--fp-surface);
      }

      .mov-table tbody th.date-cell {
        background: var(--fp-surface-muted);
        font-size: 11.5px;
        padding: 8px 12px;
      }

      .mov-table tbody td {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        padding: 8px 12px;
        text-align: right !important;
      }

      .mov-table tbody td::before {
        content: attr(data-label);
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        color: var(--fp-text-secondary);
        text-align: left;
        flex-shrink: 0;
      }

      .mov-table tbody td.empty-row {
        display: block;
        text-align: center !important;
      }

      .mov-table tbody td.empty-row::before {
        content: none;
      }
    }

    @media (max-width: 640px) {
      .header-actions {
        width: 100%;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }

      .kpi-box { padding: 13px 14px; }
      .kpi-val { font-size: 17px; }

      .filter-bar {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }

      .search-box {
        grid-column: 1 / -1;
        min-width: 0;
      }

      .filter-select {
        width: 100%;
        min-width: 0;
      }

      .table-wrapper {
        max-height: none;
        overflow: visible;
      }
    }
  `]
})
export class ClientMovementsComponent implements OnInit {
  idcliente = localStorage.getItem('fp_id') ?? '';
  idcreador = localStorage.getItem('fp_idasignado') ?? '';
  transactions: Transaction[] = [];
  loading = true;
  search = '';
  tipoFilter = 'all';
  categoryFilter = 'all';
  sortBy: 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc' = 'date_desc';

  totalIncome = 0;
  totalCosts = 0;
  totalExpenses = 0;
  netProfit = 0;

  constructor(private finance: FinanceService, private toast: ToastService) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    if (!this.idcliente || !this.idcreador) {
      this.loading = false;
      return;
    }
    this.loading = true;
    this.finance.loadTransactions(this.idcliente, this.idcreador).subscribe({
      next: list => {
        this.loading = false;
        this.transactions = list;
        this.totalIncome = this.finance.getTotalIncome(this.idcliente);
        this.totalCosts = this.finance.getTotalCosts(this.idcliente);
        this.totalExpenses = this.finance.getTotalExpenses(this.idcliente);
        this.netProfit = this.finance.getNetProfit(this.idcliente);
      },
      error: () => {
        this.loading = false;
        this.toast.show('No se pudieron cargar los movimientos.', 'danger');
      }
    });
  }

  get availableCategories(): string[] {
    const set = new Set<string>();
    for (const t of this.transactions) {
      if (t.category) set.add(t.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  get filtered(): Transaction[] {
    let list = [...this.transactions];
    if (this.tipoFilter !== 'all') {
      list = list.filter(t => (t.rawTipo || '').toLowerCase() === this.tipoFilter.toLowerCase());
    }
    if (this.categoryFilter !== 'all') {
      list = list.filter(t => t.category === this.categoryFilter);
    }
    if (this.search.trim()) {
      const q = this.search.trim().toLowerCase();
      list = list.filter(t =>
        (t.title || '').toLowerCase().includes(q) ||
        (t.category || '').toLowerCase().includes(q) ||
        (t.rawTipo || '').toLowerCase().includes(q) ||
        (t.dateIso || '').includes(q)
      );
    }
    list.sort((a, b) => {
      if (this.sortBy === 'date_asc') return a.date.getTime() - b.date.getTime();
      if (this.sortBy === 'amount_desc') return Math.abs(b.amount) - Math.abs(a.amount);
      if (this.sortBy === 'amount_asc') return Math.abs(a.amount) - Math.abs(b.amount);
      return b.date.getTime() - a.date.getTime();
    });
    return list;
  }

  clearFilters(): void {
    this.search = '';
    this.tipoFilter = 'all';
    this.categoryFilter = 'all';
    this.sortBy = 'date_desc';
  }

  exportCsv(): void {
    const rows = this.filtered;
    if (rows.length === 0) return;
    const esc = (s: any) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const header = ['Fecha', 'Descripción', 'Categoría', 'Tipo', 'Monto (USD)'];
    const lines = [
      header.map(esc).join(','),
      ...rows.map(r => [r.dateIso || '', r.title, r.category, r.rawTipo || r.type, r.amount.toFixed(2)].map(esc).join(',')),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NOX_Movimientos_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    this.toast.show(`Exportados ${rows.length} movimiento(s) a CSV.`, 'success');
  }

  isNegative(t: Transaction): boolean {
    const isOutflowType = t.type === 'expense' || t.type === 'cost' || t.type === 'liability';
    return isOutflowType ? Number(t.amount) >= 0 : Number(t.amount) < 0;
  }

  absAmount(val: number): number {
    return Math.abs(Number(val) || 0);
  }

  badgeClass(tipo: string): string {
    if (tipo === 'Ingreso') return 'badge-success';
    if (tipo === 'Gasto') return 'badge-danger';
    if (tipo === 'Costo' || tipo === 'Pasivo') return 'badge-warning';
    return 'badge-primary';
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(amount) || 0);
  }
}
