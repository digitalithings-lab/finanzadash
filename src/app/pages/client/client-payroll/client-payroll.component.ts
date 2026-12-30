import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { IconComponent } from '../../../shared/icon/icon.component';
import { ModalComponent } from '../../../shared/modal/modal.component';

@Component({
  selector: 'app-client-payroll',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, ModalComponent],
  template: `
    <div class="fp-page-container">
      <div class="fp-page-header">
        <div>
          <h1 class="fp-page-title">Nómina y Planilla</h1>
          <p class="fp-page-subtitle">Colaboradores, salarios base, pagos quincenales y servicios profesionales sincronizados con tu contable</p>
        </div>
        <button type="button" class="fp-btn fp-btn-ghost fp-btn-sm" (click)="cargarDatos()" [disabled]="loading">
          <app-icon name="refresh" [size]="16"></app-icon>
          <span>{{ loading ? 'Cargando...' : 'Actualizar' }}</span>
        </button>
      </div>

      <!-- KPIs Ejecutivos -->
      <div class="kpi-grid">
        <div class="fp-card kpi-card">
          <p class="fp-label">Colaboradores Activos</p>
          <p class="kpi-num fp-num">{{ activosCount }} <span class="kpi-sub">/ {{ empleados.length }} total</span></p>
        </div>
        <div class="fp-card kpi-card">
          <p class="fp-label">Nómina Mensual Base</p>
          <p class="kpi-num fp-num">{{ formatCurrency(nominaMensualBase) }}</p>
        </div>
        <div class="fp-card kpi-card">
          <p class="fp-label">Total Bruto ({{ periodFilter === 'ALL' ? 'Todos' : 'Período' }})</p>
          <p class="kpi-num fp-num">{{ formatCurrency(totalBrutoFiltrado) }}</p>
          <p class="kpi-hint" style="color: var(--fp-danger);">Deducciones: -{{ formatCurrency(totalDeduccionesFiltrado) }}</p>
        </div>
        <div class="fp-card kpi-card kpi-card--accent">
          <p class="fp-label">Total Neto Pagado</p>
          <p class="kpi-num fp-num" style="color: var(--fp-secondary);">{{ formatCurrency(totalNetoFiltrado) }}</p>
          <p *ngIf="totalServProfFiltrado > 0" class="kpi-hint" style="color: var(--fp-primary);">
            Incl. Serv. Prof.: {{ formatCurrency(totalServProfFiltrado) }}
          </p>
        </div>
      </div>

      <!-- Controles: Sub-tabs + Filtro Período + Buscador -->
      <div class="controls-bar">
        <div class="tabs-bar" role="tablist">
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="tab === 'pagos'"
            class="tab-pill"
            [class.tab-pill--active]="tab === 'pagos'"
            (click)="tab = 'pagos'"
          >
            Pagos de Planilla ({{ pagosFiltrados.length }})
          </button>
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="tab === 'empleados'"
            class="tab-pill"
            [class.tab-pill--active]="tab === 'empleados'"
            (click)="tab = 'empleados'"
          >
            Colaboradores ({{ empleadosFiltrados.length }})
          </button>
        </div>

        <div class="fp-card mini-search">
          <app-icon name="search" [size]="16" style="color: var(--fp-text-muted);"></app-icon>
          <input
            type="search"
            [(ngModel)]="searchQuery"
            placeholder="Buscar colaborador, cargo o período..."
            aria-label="Buscar en nómina"
          />
        </div>
      </div>

      <!-- Filtro de Períodos (solo en Pagos) -->
      <div *ngIf="tab === 'pagos' && periodosDisponibles.length > 1" class="period-bar">
        <span class="period-label">Quincena / Período:</span>
        <button
          type="button"
          class="period-chip"
          [class.period-chip--active]="periodFilter === 'ALL'"
          (click)="periodFilter = 'ALL'"
        >
          Todos ({{ pagos.length }})
        </button>
        <button
          *ngFor="let per of periodosDisponibles"
          type="button"
          class="period-chip"
          [class.period-chip--active]="periodFilter === per.key"
          (click)="periodFilter = per.key"
        >
          {{ per.label }} ({{ per.count }})
        </button>
      </div>

      <!-- TAB 1: PAGOS DE PLANILLA -->
      <div *ngIf="tab === 'pagos'" class="fp-card table-card">
        <div class="table-subhead">
          <span>Historial de Pagos de Planilla</span>
          <span class="subhead-total fp-num" *ngIf="pagosFiltrados.length > 0">
            Neto: {{ formatCurrency(totalNetoFiltrado) }}
          </span>
        </div>
        <div class="table-scroll" tabindex="0" role="region" aria-label="Pagos de planilla">
          <table class="data-table">
            <thead>
              <tr>
                <th>Colaborador</th>
                <th>Período</th>
                <th style="text-align:right;">Salario Bruto</th>
                <th style="text-align:right;">Deducciones</th>
                <th style="text-align:right;">Serv. Prof.</th>
                <th style="text-align:right;">Total Neto</th>
                <th>Fecha Pago</th>
                <th style="text-align:right;">Comprobante</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let p of pagosFiltrados">
                <td class="bold" data-label="Colaborador">{{ p.nombre }} {{ p.apellido }}</td>
                <td class="muted nowrap" data-label="Período">{{ p.periodo_inicio | date:'dd/MM/yyyy':'UTC' }} - {{ p.periodo_fin | date:'dd/MM/yyyy':'UTC' }}</td>
                <td style="text-align:right;" class="fp-num" data-label="Salario Bruto">{{ formatCurrency(p.salario_bruto) }}</td>
                <td style="text-align:right; color: var(--fp-danger);" class="fp-num" data-label="Deducciones">-{{ formatCurrency(p.deducciones) }}</td>
                <td style="text-align:right; color: var(--fp-primary);" class="fp-num" data-label="Serv. Prof.">{{ formatCurrency(p.servicios_profesionales || 0) }}</td>
                <td style="text-align:right; color: var(--fp-secondary);" class="bold fp-num" data-label="Total Neto">{{ formatCurrency(p.salario_neto) }}</td>
                <td class="muted nowrap" data-label="Fecha Pago">{{ p.fecha_pago | date:'dd/MM/yyyy':'UTC' }}</td>
                <td style="text-align:right;" data-label="Comprobante">
                  <button type="button" class="fp-btn fp-btn-ghost fp-btn-sm" (click)="verComprobante(p)">
                    <app-icon name="receipt" [size]="15"></app-icon>
                    <span>Ver</span>
                  </button>
                </td>
              </tr>
              <tr *ngIf="!loading && pagosFiltrados.length === 0">
                <td colspan="8" class="empty-cell">
                  {{ searchQuery || periodFilter !== 'ALL' ? 'Sin resultados para este filtro.' : 'Tu contable aún no ha registrado pagos de planilla.' }}
                </td>
              </tr>
              <tr *ngIf="loading">
                <td colspan="8" class="empty-cell">Cargando planilla...</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- TAB 2: COLABORADORES -->
      <div *ngIf="tab === 'empleados'" class="fp-card table-card">
        <div class="table-subhead">
          <span>Equipo de Colaboradores</span>
          <span class="subhead-total fp-num" *ngIf="empleadosFiltrados.length > 0">
            Base Mensual: {{ formatCurrency(nominaMensualBase) }}
          </span>
        </div>
        <div class="table-scroll" tabindex="0" role="region" aria-label="Colaboradores">
          <table class="data-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Cargo / Cédula</th>
                <th style="text-align:right;">Salario Mensual</th>
                <th style="text-align:right;">Quincena Est.</th>
                <th>Fecha Ingreso</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let e of empleadosFiltrados">
                <td class="bold" data-label="Colaborador">{{ e.nombre }} {{ e.apellido }}</td>
                <td class="muted" data-label="Cargo / Cédula">{{ e.cargo || 'Colaborador' }}</td>
                <td style="text-align:right;" class="bold fp-num" data-label="Salario Mensual">{{ formatCurrency(e.salario_base) }}</td>
                <td style="text-align:right;" class="muted fp-num" data-label="Quincena Est.">{{ formatCurrency((e.salario_base || 0) / 2) }}</td>
                <td class="muted nowrap" data-label="Fecha Ingreso">{{ e.fecha_ingreso ? (e.fecha_ingreso | date:'dd/MM/yyyy':'UTC') : '—' }}</td>
                <td data-label="Estado">
                  <span class="badge" [ngClass]="e.estado === 'Activo' ? 'badge-success' : 'badge-warning'">
                    {{ e.estado || 'Activo' }}
                  </span>
                </td>
              </tr>
              <tr *ngIf="!loading && empleadosFiltrados.length === 0">
                <td colspan="6" class="empty-cell">
                  {{ searchQuery ? 'Sin resultados para tu búsqueda.' : 'Tu contable aún no ha registrado colaboradores.' }}
                </td>
              </tr>
              <tr *ngIf="loading">
                <td colspan="6" class="empty-cell">Cargando colaboradores...</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Modal Comprobante de Pago -->
    <app-modal
      [isOpen]="comprobanteSeleccionado !== null"
      title="Comprobante de Pago de Planilla"
      maxWidth="480px"
      (closed)="comprobanteSeleccionado = null"
    >
      <ng-container *ngIf="comprobanteSeleccionado as c">
        <div class="slip-header">
          <p class="slip-company">{{ companyName }}</p>
          <p class="slip-emp">{{ c.nombre }} {{ c.apellido }}</p>
          <p class="slip-period">
            Período: {{ c.periodo_inicio | date:'dd/MM/yyyy':'UTC' }} al {{ c.periodo_fin | date:'dd/MM/yyyy':'UTC' }}
            · Pago: {{ c.fecha_pago | date:'dd/MM/yyyy':'UTC' }}
          </p>
        </div>

        <div class="slip-rows">
          <div class="slip-row">
            <span>Salario bruto del período</span>
            <strong class="fp-num">{{ formatCurrency(c.salario_bruto) }}</strong>
          </div>
          <div class="slip-row slip-row--neg">
            <span>(−) Deducciones (CSS, SE, ISR, otros)</span>
            <strong class="fp-num">-{{ formatCurrency(c.deducciones) }}</strong>
          </div>
          <div class="slip-row">
            <span>Salario neto de planilla</span>
            <strong class="fp-num">{{ formatCurrency((c.salario_bruto || 0) - (c.deducciones || 0)) }}</strong>
          </div>
          <div class="slip-row slip-row--sp" *ngIf="(c.servicios_profesionales || 0) > 0">
            <span>(+) Servicios profesionales (sin deducciones)</span>
            <strong class="fp-num">{{ formatCurrency(c.servicios_profesionales) }}</strong>
          </div>
          <div class="slip-total">
            <span>TOTAL A RECIBIR</span>
            <strong class="fp-num">{{ formatCurrency(c.salario_neto) }}</strong>
          </div>
        </div>

        <div class="slip-actions">
          <button type="button" class="fp-btn fp-btn-outline fp-btn-sm" (click)="imprimirComprobante(c)">
            <app-icon name="document-text" [size]="15"></app-icon>
            <span>Imprimir / PDF</span>
          </button>
          <button type="button" class="fp-btn fp-btn-primary fp-btn-sm" (click)="comprobanteSeleccionado = null">
            Cerrar
          </button>
        </div>
      </ng-container>
    </app-modal>
  `,
  styles: [`
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 18px;
    }
    .kpi-card { padding: 16px 18px; }
    .kpi-card--accent { border-color: color-mix(in srgb, var(--fp-secondary) 35%, var(--fp-border)); }
    .kpi-num { margin: 4px 0 0; font-size: 22px; font-weight: 800; color: var(--fp-text); }
    .kpi-sub { font-size: 13px; font-weight: 600; color: var(--fp-text-muted); }
    .kpi-hint { margin: 4px 0 0; font-size: 11px; font-weight: 600; }

    .controls-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 14px;
      flex-wrap: wrap;
    }
    .tabs-bar { display: flex; gap: 6px; flex-wrap: wrap; }
    .tab-pill {
      padding: 8px 14px;
      border-radius: 10px;
      border: 1px solid var(--fp-border);
      background: var(--fp-surface);
      color: var(--fp-text-secondary);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s;
    }
    .tab-pill--active {
      background: var(--fp-primary);
      border-color: var(--fp-primary);
      color: #fff;
    }
    .mini-search {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      min-width: 240px;
      flex: 0 1 300px;
    }
    .mini-search input {
      border: none;
      outline: none;
      background: transparent;
      width: 100%;
      font-size: 13px;
      color: var(--fp-text);
    }

    .period-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      margin-bottom: 14px;
    }
    .period-label { font-size: 12px; font-weight: 600; color: var(--fp-text-muted); margin-right: 4px; }
    .period-chip {
      padding: 5px 10px;
      border-radius: 8px;
      border: 1px solid var(--fp-border);
      background: var(--fp-surface);
      color: var(--fp-text-secondary);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .period-chip--active {
      background: var(--fp-secondary);
      border-color: var(--fp-secondary);
      color: #fff;
    }

    .table-card { padding: 0; overflow: hidden; }
    .table-subhead {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 13px 16px;
      font-size: 13px;
      font-weight: 700;
      color: var(--fp-text);
      border-bottom: 1px solid var(--fp-border);
      background: var(--fp-surface-alt, transparent);
    }
    .subhead-total { font-size: 12px; color: var(--fp-secondary); font-weight: 800; }
    .table-scroll { overflow-x: auto; max-height: 60vh; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .data-table th {
      position: sticky;
      top: 0;
      background: var(--fp-surface);
      text-align: left;
      padding: 11px 14px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--fp-text-muted);
      border-bottom: 1px solid var(--fp-border);
      white-space: nowrap;
    }
    .data-table td {
      padding: 12px 14px;
      border-bottom: 1px solid var(--fp-border);
      color: var(--fp-text);
    }
    .data-table tbody tr:hover { background: var(--fp-hover, rgba(148, 163, 184, 0.06)); }
    .bold { font-weight: 700; }
    .muted { color: var(--fp-text-secondary); }
    .nowrap { white-space: nowrap; }
    .empty-cell { text-align: center; padding: 36px 16px !important; color: var(--fp-text-muted); font-style: italic; }

    .badge {
      display: inline-block;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
    }
    .badge-success { background: rgba(16, 185, 129, 0.14); color: #059669; }
    .badge-warning { background: rgba(245, 158, 11, 0.14); color: #d97706; }

    .slip-header {
      padding-bottom: 12px;
      border-bottom: 1px solid var(--fp-border);
      margin-bottom: 12px;
    }
    .slip-company { margin: 0; font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--fp-text-muted); letter-spacing: 0.06em; }
    .slip-emp { margin: 4px 0 2px; font-size: 18px; font-weight: 800; color: var(--fp-text); }
    .slip-period { margin: 0; font-size: 12px; color: var(--fp-text-secondary); }
    .slip-rows { display: flex; flex-direction: column; gap: 8px; }
    .slip-row {
      display: flex;
      justify-content: space-between;
      font-size: 13px;
      color: var(--fp-text-secondary);
      padding: 4px 0;
    }
    .slip-row--neg strong { color: var(--fp-danger); }
    .slip-row--sp strong { color: var(--fp-primary); }
    .slip-total {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 6px;
      padding: 12px 14px;
      border-radius: 12px;
      background: rgba(16, 185, 129, 0.1);
      color: var(--fp-text);
      font-weight: 800;
      font-size: 15px;
    }
    .slip-total strong { color: var(--fp-secondary); font-size: 18px; }
    .slip-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 16px;
    }

    @media (max-width: 900px) {
      .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
      .kpi-card { padding: 13px 14px; }
      .kpi-num { font-size: 18px; }
    }
    @media (max-width: 760px) {
      .controls-bar { align-items: stretch; }
      .tabs-bar { width: 100%; }
      .tab-pill { flex: 1; text-align: center; padding: 9px 10px; font-size: 12.5px; }
      .mini-search { flex: 1 1 100%; min-width: 0; }
      .period-bar {
        flex-wrap: nowrap;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
        padding-bottom: 4px;
      }
      .period-label, .period-chip { white-space: nowrap; flex-shrink: 0; }
      .table-scroll { max-height: none; overflow: visible; }
      .data-table, .data-table thead, .data-table tbody, .data-table tr, .data-table td { display: block; }
      .data-table thead { display: none; }
      .data-table tbody tr {
        margin: 10px 12px;
        border: 1px solid var(--fp-border);
        border-radius: 14px;
        background: var(--fp-surface);
        overflow: hidden;
      }
      .data-table tbody td {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        padding: 9px 12px;
        text-align: right !important;
        border-bottom: 1px solid var(--fp-border-subtle);
      }
      .data-table tbody td:last-child { border-bottom: 0; }
      .data-table tbody td::before {
        content: attr(data-label);
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        color: var(--fp-text-secondary);
        text-align: left;
        flex-shrink: 0;
      }
      .data-table tbody td.empty-cell { display: block; text-align: center !important; }
      .data-table tbody td.empty-cell::before { content: none; }
    }
  `]
})
export class ClientPayrollComponent implements OnInit {
  tab: 'pagos' | 'empleados' = 'pagos';
  loading = false;
  searchQuery = '';
  periodFilter = 'ALL';

  empleados: any[] = [];
  pagos: any[] = [];
  comprobanteSeleccionado: any | null = null;

  get idcliente(): string { return localStorage.getItem('fp_id') ?? ''; }
  get idcreador(): string { return localStorage.getItem('fp_idasignado') ?? ''; }
  get companyName(): string { return localStorage.getItem('fp_name') ?? 'Empresa'; }

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    if (!this.idcliente || !this.idcreador) return;
    this.loading = true;
    let done = 0;
    const finish = () => {
      done++;
      if (done >= 2) {
        this.loading = false;
        if (this.pagos.length === 0 && this.empleados.length > 0) {
          this.tab = 'empleados';
        }
      }
    };

    const payload = { idcliente: this.idcliente, idcreador: this.idcreador };

    this.http.post<any>(environment.url + 'getempleados', payload).subscribe({
      next: r => {
        this.empleados = r?.ok && Array.isArray(r.data) ? r.data : [];
        finish();
      },
      error: () => {
        this.empleados = [];
        finish();
      }
    });

    this.http.post<any>(environment.url + 'nomina/getpagos', payload).subscribe({
      next: r => {
        this.pagos = r?.ok && Array.isArray(r.data)
          ? r.data.map((p: any) => ({
              ...p,
              salario_bruto: Number(p.salario_bruto) || 0,
              deducciones: Number(p.deducciones) || 0,
              servicios_profesionales: Number(p.servicios_profesionales) || 0,
              salario_neto: Number(p.salario_neto) || 0
            }))
          : [];
        finish();
      },
      error: () => {
        this.pagos = [];
        finish();
      }
    });
  }

  get activosCount(): number {
    return this.empleados.filter(e => (e.estado || 'Activo') === 'Activo').length;
  }

  get nominaMensualBase(): number {
    return this.empleados
      .filter(e => (e.estado || 'Activo') === 'Activo')
      .reduce((s, e) => s + (Number(e.salario_base) || 0), 0);
  }

  get periodosDisponibles(): { key: string; label: string; count: number }[] {
    const map = new Map<string, { key: string; label: string; count: number }>();
    for (const p of this.pagos) {
      const ini = String(p.periodo_inicio || '').slice(0, 10);
      const fin = String(p.periodo_fin || '').slice(0, 10);
      if (!ini || !fin) continue;
      const key = `${ini}|${fin}`;
      const existing = map.get(key);
      if (existing) {
        existing.count++;
      } else {
        map.set(key, { key, label: `${ini} → ${fin}`, count: 1 });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.key.localeCompare(a.key));
  }

  get pagosFiltrados(): any[] {
    let list = this.pagos;
    if (this.periodFilter !== 'ALL') {
      list = list.filter(
        p => `${String(p.periodo_inicio || '').slice(0, 10)}|${String(p.periodo_fin || '').slice(0, 10)}` === this.periodFilter
      );
    }
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(p =>
      `${p.nombre || ''} ${p.apellido || ''} ${p.periodo_inicio || ''} ${p.periodo_fin || ''}`.toLowerCase().includes(q)
    );
  }

  get empleadosFiltrados(): any[] {
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) return this.empleados;
    return this.empleados.filter(e =>
      `${e.nombre || ''} ${e.apellido || ''} ${e.cargo || ''} ${e.estado || ''}`.toLowerCase().includes(q)
    );
  }

  get totalBrutoFiltrado(): number {
    return this.pagosFiltrados.reduce((s, p) => s + (Number(p.salario_bruto) || 0), 0);
  }

  get totalDeduccionesFiltrado(): number {
    return this.pagosFiltrados.reduce((s, p) => s + (Number(p.deducciones) || 0), 0);
  }

  get totalServProfFiltrado(): number {
    return this.pagosFiltrados.reduce((s, p) => s + (Number(p.servicios_profesionales) || 0), 0);
  }

  get totalNetoFiltrado(): number {
    return this.pagosFiltrados.reduce((s, p) => s + (Number(p.salario_neto) || 0), 0);
  }

  verComprobante(p: any): void {
    this.comprobanteSeleccionado = p;
  }

  imprimirComprobante(c: any): void {
    const netoPlanilla = (Number(c.salario_bruto) || 0) - (Number(c.deducciones) || 0);
    const sp = Number(c.servicios_profesionales) || 0;
    const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>Comprobante de Pago - ${c.nombre} ${c.apellido}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; padding: 32px; max-width: 680px; margin: 0 auto; }
  h1 { margin: 0; font-size: 20px; }
  .sub { color: #64748b; font-size: 13px; margin: 4px 0 20px; }
  .box { border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px 20px; margin-bottom: 16px; }
  .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f1f5f9; font-size: 14px; }
  .row:last-child { border-bottom: none; }
  .total { display: flex; justify-content: space-between; padding: 14px 18px; border-radius: 10px; background: #ecfdf5; font-size: 17px; font-weight: 800; color: #065f46; }
  .sigs { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 56px; font-size: 12px; color: #475569; text-align: center; }
  .line { border-top: 1px solid #94a3b8; padding-top: 8px; }
</style></head><body>
  <h1>COMPROBANTE DE PAGO DE PLANILLA</h1>
  <p class="sub">${this.companyName} · Período ${String(c.periodo_inicio || '').slice(0, 10)} al ${String(c.periodo_fin || '').slice(0, 10)} · Fecha de pago: ${String(c.fecha_pago || '').slice(0, 10)}</p>
  <div class="box">
    <div class="row"><span>Colaborador</span><strong>${c.nombre || ''} ${c.apellido || ''}</strong></div>
    <div class="row"><span>Salario Bruto</span><strong>${this.formatCurrency(c.salario_bruto)}</strong></div>
    <div class="row"><span>(−) Deducciones (CSS, SE, ISR, otros)</span><strong style="color:#dc2626;">-${this.formatCurrency(c.deducciones)}</strong></div>
    <div class="row"><span>Salario Neto Planilla</span><strong>${this.formatCurrency(netoPlanilla)}</strong></div>
    ${sp > 0 ? `<div class="row"><span>(+) Servicios Profesionales (sin deducciones)</span><strong style="color:#4f46e5;">${this.formatCurrency(sp)}</strong></div>` : ''}
  </div>
  <div class="total"><span>TOTAL A RECIBIR</span><span>${this.formatCurrency(c.salario_neto)}</span></div>
  <div class="sigs">
    <div class="line">Firma del Colaborador</div>
    <div class="line">Autorizado por ${this.companyName}</div>
  </div>
</body></html>`;
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      iframe.remove();
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => iframe.remove(), 1500);
    }, 300);
  }

  formatCurrency(val: any): string {
    return `$${(Number(val) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
}
