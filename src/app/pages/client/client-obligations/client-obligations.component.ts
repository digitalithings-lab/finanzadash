import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { ToastService } from '../../../services/toast.service';
import { IconComponent } from '../../../shared/icon/icon.component';
import { ModalComponent } from '../../../shared/modal/modal.component';

@Component({
  selector: 'app-client-obligations',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, ModalComponent],
  template: `
    <div class="fp-page-container">
      <div class="fp-page-header">
        <div>
          <h1 class="fp-page-title">Impuestos y Cartera</h1>
          <p class="fp-page-subtitle">Declaraciones fiscales, proveedores (CxP), activos fijos y planilla sincronizados con tu contable</p>
        </div>
        <button type="button" class="fp-btn fp-btn-ghost fp-btn-sm" (click)="cargarTodo()">
          <app-icon name="refresh" [size]="16"></app-icon>
          <span>Actualizar</span>
        </button>
      </div>

      <!-- Sub-tabs + Search -->
      <div class="controls-bar">
        <div class="tabs-bar" role="tablist">
          <button type="button" role="tab" [attr.aria-selected]="tab === 'impuestos'" class="tab-pill" [class.tab-pill--active]="tab === 'impuestos'" (click)="tab = 'impuestos'">
            Impuestos ({{ declaraciones.length }})
          </button>
          <button type="button" role="tab" [attr.aria-selected]="tab === 'cxp'" class="tab-pill" [class.tab-pill--active]="tab === 'cxp'" (click)="tab = 'cxp'">
            Proveedores CxP ({{ cxp.length }})
          </button>
          <button type="button" role="tab" [attr.aria-selected]="tab === 'activos'" class="tab-pill" [class.tab-pill--active]="tab === 'activos'" (click)="tab = 'activos'">
            Activos Fijos ({{ activos.length }})
          </button>
          <button type="button" role="tab" [attr.aria-selected]="tab === 'nomina'" class="tab-pill" [class.tab-pill--active]="tab === 'nomina'" (click)="tab = 'nomina'">
            Planilla ({{ empleados.length }})
          </button>
        </div>

        <div class="fp-card mini-search">
          <app-icon name="search" [size]="16" style="color: var(--fp-text-muted);"></app-icon>
          <input type="search" [(ngModel)]="searchQuery" placeholder="Buscar en esta sección..." aria-label="Buscar registro" />
        </div>
      </div>

      <!-- TAB 1: IMPUESTOS -->
      <ng-container *ngIf="tab === 'impuestos'">
        <div class="kpi-row">
          <div class="fp-card kpi-card">
            <p class="fp-label">Total Declarado</p>
            <p class="kpi-num fp-num">{{ formatCurrency(totalImpDeclarado) }}</p>
          </div>
          <div class="fp-card kpi-card">
            <p class="fp-label">Total Pagado</p>
            <p class="kpi-num fp-num" style="color: var(--fp-success);">{{ formatCurrency(totalImpPagado) }}</p>
          </div>
          <div class="fp-card kpi-card">
            <p class="fp-label">Pendiente de Pago</p>
            <p class="kpi-num fp-num" style="color: var(--fp-warning);">{{ formatCurrency(totalImpPendiente) }}</p>
          </div>
        </div>

        <div class="fp-card table-card">
          <div class="table-scroll" tabindex="0" role="region" aria-label="Declaraciones fiscales">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Impuesto</th>
                  <th>Período</th>
                  <th style="text-align:right;">Declarado</th>
                  <th style="text-align:right;">Pagado</th>
                  <th>Referencia</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let d of filteredDeclaraciones">
                  <td class="bold" data-label="Impuesto">{{ d.tipo_impuesto }}</td>
                  <td class="muted" data-label="Período">{{ d.periodo_declarado || (d.fecha | date:'dd/MM/yyyy':'UTC') }}</td>
                  <td style="text-align:right;" class="bold fp-num" data-label="Declarado">{{ formatCurrency(d.monto_declarado) }}</td>
                  <td style="text-align:right; color: var(--fp-success);" class="bold fp-num" data-label="Pagado">{{ formatCurrency(d.monto_pagado) }}</td>
                  <td class="muted" data-label="Referencia">{{ d.referencia || '—' }}</td>
                  <td data-label="Estado">
                    <span class="badge" [ngClass]="d.estado === 'Pagado' ? 'badge-success' : 'badge-warning'">{{ d.estado }}</span>
                  </td>
                </tr>
                <tr *ngIf="filteredDeclaraciones.length === 0">
                  <td colspan="6" class="empty-cell">{{ searchQuery ? 'Sin resultados para tu búsqueda.' : 'Tu contable aún no ha registrado declaraciones fiscales.' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </ng-container>

      <!-- TAB 2: PROVEEDORES (CxP) -->
      <ng-container *ngIf="tab === 'cxp'">
        <div class="cxp-head">
          <div class="kpi-row" style="flex: 1; margin: 0;">
            <div class="fp-card kpi-card">
              <p class="fp-label">Saldo por Pagar</p>
              <p class="kpi-num fp-num" style="color: var(--fp-danger);">{{ formatCurrency(totalCxpSaldo) }}</p>
            </div>
            <div class="fp-card kpi-card">
              <p class="fp-label">Total Abonado</p>
              <p class="kpi-num fp-num" style="color: var(--fp-success);">{{ formatCurrency(totalCxpPagado) }}</p>
            </div>
          </div>
          <button type="button" class="fp-btn fp-btn-primary" (click)="openNewCxp()">
            <app-icon name="add" [size]="16"></app-icon>
            <span>Registrar Cuenta por Pagar</span>
          </button>
        </div>

        <div class="fp-card table-card">
          <div class="table-scroll" tabindex="0" role="region" aria-label="Cuentas por pagar">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Proveedor</th>
                  <th>Factura</th>
                  <th>Vence</th>
                  <th style="text-align:right;">Monto</th>
                  <th style="text-align:right;">Saldo</th>
                  <th>Estado</th>
                  <th style="text-align:right;">Acciones</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let p of filteredCxp">
                  <td class="bold" data-label="Proveedor">{{ p.proveedor }}</td>
                  <td class="muted" data-label="Factura">{{ p.factura }}</td>
                  <td class="muted nowrap" data-label="Vence">{{ p.fecha_vencimiento ? (p.fecha_vencimiento | date:'dd/MM/yyyy':'UTC') : '—' }}</td>
                  <td style="text-align:right;" class="fp-num" data-label="Monto">{{ formatCurrency(p.monto) }}</td>
                  <td style="text-align:right;" class="bold fp-num" data-label="Saldo">{{ formatCurrency(p.saldo) }}</td>
                  <td data-label="Estado">
                    <span class="badge" [ngClass]="p.estado === 'Pagada' ? 'badge-success' : (p.estado === 'Vencida' ? 'badge-danger' : 'badge-warning')">
                      {{ p.estado }}
                    </span>
                  </td>
                  <td style="text-align:right;" class="nowrap actions-cell" data-label="Acciones">
                    <button type="button" class="fp-btn fp-btn-ghost fp-btn-sm" (click)="openEditCxp(p)">Editar</button>
                    <button *ngIf="p.estado !== 'Pagada'" type="button" class="fp-btn fp-btn-ghost fp-btn-sm" (click)="pagarCxp(p)">Pagar</button>
                    <button type="button" class="fp-btn fp-btn-danger-ghost fp-btn-sm" (click)="pendingDeleteCxp = p" aria-label="Eliminar">
                      <app-icon name="trash" [size]="14"></app-icon>
                    </button>
                  </td>
                </tr>
                <tr *ngIf="filteredCxp.length === 0">
                  <td colspan="7" class="empty-cell">{{ searchQuery ? 'Sin resultados para tu búsqueda.' : 'No tienes cuentas por pagar registradas.' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </ng-container>

      <!-- TAB 3: ACTIVOS FIJOS -->
      <ng-container *ngIf="tab === 'activos'">
        <div class="kpi-row">
          <div class="fp-card kpi-card">
            <p class="fp-label">Costo Total</p>
            <p class="kpi-num fp-num">{{ formatCurrency(totalActivosCosto) }}</p>
          </div>
          <div class="fp-card kpi-card">
            <p class="fp-label">Depreciación Acumulada</p>
            <p class="kpi-num fp-num" style="color: var(--fp-warning);">{{ formatCurrency(totalActivosDep) }}</p>
          </div>
          <div class="fp-card kpi-card">
            <p class="fp-label">Valor Neto en Libros</p>
            <p class="kpi-num fp-num" style="color: var(--fp-success);">{{ formatCurrency(totalActivosNeto) }}</p>
          </div>
        </div>

        <div class="fp-card table-card">
          <div class="table-scroll" tabindex="0" role="region" aria-label="Activos fijos">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Descripción</th>
                  <th style="text-align:right;">Costo</th>
                  <th style="text-align:right;">Dep. Mensual</th>
                  <th style="text-align:right;">Dep. Acum.</th>
                  <th style="text-align:right;">Valor Libros</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let a of filteredActivos">
                  <td class="muted" data-label="Código">{{ a.codigo }}</td>
                  <td class="bold" data-label="Descripción">{{ a.descripcion }}</td>
                  <td style="text-align:right;" class="fp-num" data-label="Costo">{{ formatCurrency(a.costo) }}</td>
                  <td style="text-align:right;" class="muted fp-num" data-label="Dep. Mensual">{{ formatCurrency(a.depreciacion_mensual) }}</td>
                  <td style="text-align:right; color: var(--fp-warning);" class="fp-num" data-label="Dep. Acum.">{{ formatCurrency(a.depreciacion_acumulada) }}</td>
                  <td style="text-align:right; color: var(--fp-success);" class="bold fp-num" data-label="Valor Libros">{{ formatCurrency(a.valor_libros) }}</td>
                </tr>
                <tr *ngIf="filteredActivos.length === 0">
                  <td colspan="6" class="empty-cell">{{ searchQuery ? 'Sin resultados para tu búsqueda.' : 'No hay activos fijos registrados en tu contabilidad.' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </ng-container>

      <!-- TAB 4: PLANILLA -->
      <ng-container *ngIf="tab === 'nomina'">
        <div class="kpi-row">
          <div class="fp-card kpi-card">
            <p class="fp-label">Colaboradores</p>
            <p class="kpi-num fp-num">{{ empleados.length }}</p>
          </div>
          <div class="fp-card kpi-card">
            <p class="fp-label">Total Planilla Pagada</p>
            <p class="kpi-num fp-num" style="color: var(--fp-primary);">{{ formatCurrency(totalNominaPagada) }}</p>
          </div>
        </div>

        <div class="fp-card table-card" style="margin-bottom: 16px;">
          <div class="table-subhead">Colaboradores</div>
          <div class="table-scroll" tabindex="0" role="region" aria-label="Colaboradores">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Cargo</th>
                  <th style="text-align:right;">Salario Base</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let e of filteredEmpleados">
                  <td class="bold" data-label="Nombre">{{ e.nombre }} {{ e.apellido }}</td>
                  <td class="muted" data-label="Cargo">{{ e.cargo || '—' }}</td>
                  <td style="text-align:right;" class="bold fp-num" data-label="Salario Base">{{ formatCurrency(e.salario_base) }}</td>
                  <td data-label="Estado"><span class="badge" [ngClass]="e.estado === 'Activo' ? 'badge-success' : 'badge-warning'">{{ e.estado }}</span></td>
                </tr>
                <tr *ngIf="filteredEmpleados.length === 0">
                  <td colspan="4" class="empty-cell">{{ searchQuery ? 'Sin resultados para tu búsqueda.' : 'No hay colaboradores registrados.' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="fp-card table-card">
          <div class="table-subhead">Historial de Pagos de Nómina</div>
          <div class="table-scroll" tabindex="0" role="region" aria-label="Historial de pagos de nómina">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Empleado</th>
                  <th>Período</th>
                  <th style="text-align:right;">Bruto</th>
                  <th style="text-align:right;">Deducciones</th>
                  <th style="text-align:right;">Serv. Prof.</th>
                  <th style="text-align:right;">Total Neto</th>
                  <th>Fecha Pago</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let p of pagosNomina">
                  <td class="bold" data-label="Empleado">{{ p.nombre }} {{ p.apellido }}</td>
                  <td class="muted nowrap" data-label="Período">{{ p.periodo_inicio | date:'dd/MM/yyyy':'UTC' }} - {{ p.periodo_fin | date:'dd/MM/yyyy':'UTC' }}</td>
                  <td style="text-align:right;" class="fp-num" data-label="Bruto">{{ formatCurrency(p.salario_bruto) }}</td>
                  <td style="text-align:right; color: var(--fp-danger);" class="fp-num" data-label="Deducciones">-{{ formatCurrency(p.deducciones) }}</td>
                  <td style="text-align:right; color: var(--fp-primary);" class="fp-num" data-label="Serv. Prof.">{{ formatCurrency(p.servicios_profesionales || 0) }}</td>
                  <td style="text-align:right;" class="bold fp-num" data-label="Total Neto">{{ formatCurrency(p.salario_neto) }}</td>
                  <td class="muted nowrap" data-label="Fecha Pago">{{ p.fecha_pago | date:'dd/MM/yyyy':'UTC' }}</td>
                </tr>
                <tr *ngIf="pagosNomina.length === 0">
                  <td colspan="7" class="empty-cell">No hay pagos de nómina registrados.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </ng-container>
    </div>

    <!-- Modal Crear / Editar CxP -->
    <app-modal [isOpen]="showCxpModal" [title]="cxpForm.id ? 'Editar Cuenta por Pagar' : 'Nueva Cuenta por Pagar'" (closed)="showCxpModal = false">
      <div style="display: flex; flex-direction: column; gap: 10px;">
        <div>
          <label class="fp-label" style="display:block; margin-bottom:4px;">Proveedor</label>
          <input type="text" [(ngModel)]="cxpForm.proveedor" placeholder="Ej. Distribuidora XYZ" class="fp-field-input" />
        </div>
        <div>
          <label class="fp-label" style="display:block; margin-bottom:4px;">N.° Factura</label>
          <input type="text" [(ngModel)]="cxpForm.factura" placeholder="FE-001" class="fp-field-input" />
        </div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
          <div>
            <label class="fp-label" style="display:block; margin-bottom:4px;">Emisión</label>
            <input type="date" [(ngModel)]="cxpForm.fecha_emision" class="fp-field-input" />
          </div>
          <div>
            <label class="fp-label" style="display:block; margin-bottom:4px;">Vencimiento</label>
            <input type="date" [(ngModel)]="cxpForm.fecha_vencimiento" class="fp-field-input" />
          </div>
        </div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
          <div>
            <label class="fp-label" style="display:block; margin-bottom:4px;">Monto Total ($)</label>
            <input type="number" step="0.01" min="0" [(ngModel)]="cxpForm.monto" class="fp-field-input" />
          </div>
          <div>
            <label class="fp-label" style="display:block; margin-bottom:4px;">Pagado ($)</label>
            <input type="number" step="0.01" min="0" [(ngModel)]="cxpForm.pagado" class="fp-field-input" />
          </div>
        </div>
        <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 6px;">
          <button type="button" class="fp-btn fp-btn-ghost fp-btn-sm" (click)="showCxpModal = false">Cancelar</button>
          <button type="button" class="fp-btn fp-btn-primary fp-btn-sm" [disabled]="savingCxp || !cxpForm.proveedor.trim()" (click)="saveCxp()">
            {{ savingCxp ? 'Guardando...' : 'Guardar' }}
          </button>
        </div>
      </div>
    </app-modal>

    <!-- Confirmar eliminación CxP -->
    <app-modal [isOpen]="pendingDeleteCxp !== null" title="Eliminar cuenta por pagar" maxWidth="420px" (closed)="pendingDeleteCxp = null">
      <p class="fp-confirm-text">
        ¿Deseas eliminar la cuenta por pagar de <strong>{{ pendingDeleteCxp?.proveedor }}</strong>?
      </p>
      <div class="fp-confirm-actions">
        <button type="button" class="fp-btn fp-btn-ghost fp-btn-sm" (click)="pendingDeleteCxp = null">Cancelar</button>
        <button type="button" class="fp-btn fp-btn-danger fp-btn-sm" (click)="confirmarEliminarCxp()">Eliminar</button>
      </div>
    </app-modal>
  `,
  styles: [`
    .controls-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .tabs-bar {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .tab-pill {
      border: 1px solid var(--fp-border);
      background: var(--fp-surface);
      color: var(--fp-text-secondary);
      padding: 9px 14px;
      border-radius: 12px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      transition: background 0.15s, color 0.15s, border-color 0.15s;
    }
    .tab-pill:hover {
      border-color: var(--fp-secondary);
      color: var(--fp-text);
    }
    .tab-pill--active {
      background: var(--fp-primary);
      color: var(--fp-primary-contrast);
      border-color: var(--fp-primary);
    }
    .mini-search {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border-radius: 12px;
      min-width: 220px;
    }
    .mini-search input {
      border: 0;
      outline: none;
      background: transparent;
      font-size: 13px;
      color: var(--fp-text);
      width: 100%;
    }
    .cxp-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 14px;
    }
    .kpi-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px;
      margin-bottom: 16px;
    }
    .kpi-card { padding: 16px; }
    .kpi-num { margin: 6px 0 0; font-size: 20px; font-weight: 800; color: var(--fp-text); }
    .table-card { padding: 0; overflow: hidden; }
    .table-subhead {
      padding: 14px 16px;
      border-bottom: 1px solid var(--fp-border);
      font-weight: 700;
      font-size: 14px;
      color: var(--fp-text);
    }
    .table-scroll { overflow: auto; max-height: 55vh; }
    .data-table { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 13px; }
    .data-table thead th {
      position: sticky;
      top: 0;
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
    .data-table tbody td {
      padding: 12px 14px;
      border-bottom: 1px solid var(--fp-border-subtle);
      color: var(--fp-text);
    }
    .data-table tbody tr:hover td {
      background: var(--fp-surface-muted);
    }
    .bold { font-weight: 700; color: var(--fp-text); }
    .muted { color: var(--fp-text-secondary); }
    .nowrap { white-space: nowrap; }
    .empty-cell { text-align: center; padding: 34px; color: var(--fp-text-secondary); }

    @media (max-width: 760px) {
      .controls-bar { align-items: stretch; }
      .tabs-bar {
        width: 100%;
        flex-wrap: nowrap;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
        padding-bottom: 4px;
      }
      .tab-pill { white-space: nowrap; flex-shrink: 0; padding: 8px 12px; font-size: 12.5px; }
      .mini-search { width: 100%; min-width: 0; }
      .kpi-row { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
      .kpi-card { padding: 13px 14px; }
      .kpi-num { font-size: 17px; }
      .cxp-head { flex-direction: column; align-items: stretch; }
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
        gap: 10px;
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
      .data-table tbody td.actions-cell {
        flex-wrap: wrap;
        justify-content: flex-end;
      }
      .data-table tbody td.empty-cell { display: block; text-align: center !important; }
      .data-table tbody td.empty-cell::before { content: none; }
    }
  `]
})
export class ClientObligationsComponent implements OnInit {
  idcliente = localStorage.getItem('fp_id') ?? '';
  idcreador = localStorage.getItem('fp_idasignado') ?? '';
  tab: 'impuestos' | 'cxp' | 'activos' | 'nomina' = 'impuestos';
  searchQuery = '';

  declaraciones: any[] = [];
  cxp: any[] = [];
  activos: any[] = [];
  empleados: any[] = [];
  pagosNomina: any[] = [];

  showCxpModal = false;
  savingCxp = false;
  pendingDeleteCxp: any = null;
  cxpForm = {
    id: '',
    proveedor: '',
    factura: '',
    fecha_emision: new Date().toISOString().split('T')[0],
    fecha_vencimiento: '',
    monto: 0,
    pagado: 0,
    estado: 'Pendiente'
  };

  constructor(private http: HttpClient, private toast: ToastService) {}

  ngOnInit(): void {
    this.cargarTodo();
  }

  cargarTodo(): void {
    if (!this.idcliente || !this.idcreador) return;
    const payload = { idcliente: this.idcliente, idcreador: this.idcreador };

    this.http.post<any>(environment.url + 'getdeclaracionesimpuestos', payload).subscribe({
      next: r => { this.declaraciones = r?.ok ? (r.data || []) : []; },
      error: () => { this.declaraciones = []; }
    });
    this.http.post<any>(environment.url + 'getcxp', payload).subscribe({
      next: r => { this.cxp = r?.ok ? (r.data || []) : []; },
      error: () => { this.cxp = []; }
    });
    this.http.post<any>(environment.url + 'getactivosfijos', payload).subscribe({
      next: r => { this.activos = r?.ok ? (r.data || []) : []; },
      error: () => { this.activos = []; }
    });
    this.http.post<any>(environment.url + 'getempleados', payload).subscribe({
      next: r => { this.empleados = r?.ok ? (r.data || []) : []; },
      error: () => { this.empleados = []; }
    });
    this.http.post<any>(environment.url + 'nomina/getpagos', payload).subscribe({
      next: r => { this.pagosNomina = r?.ok ? (r.data || []) : []; },
      error: () => { this.pagosNomina = []; }
    });
  }

  get filteredDeclaraciones(): any[] {
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) return this.declaraciones;
    return this.declaraciones.filter(d =>
      `${d.tipo_impuesto || ''} ${d.periodo_declarado || ''} ${d.referencia || ''} ${d.estado || ''}`.toLowerCase().includes(q)
    );
  }

  get filteredCxp(): any[] {
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) return this.cxp;
    return this.cxp.filter(p =>
      `${p.proveedor || ''} ${p.factura || ''} ${p.estado || ''}`.toLowerCase().includes(q)
    );
  }

  get filteredActivos(): any[] {
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) return this.activos;
    return this.activos.filter(a =>
      `${a.codigo || ''} ${a.descripcion || ''}`.toLowerCase().includes(q)
    );
  }

  get filteredEmpleados(): any[] {
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) return this.empleados;
    return this.empleados.filter(e =>
      `${e.nombre || ''} ${e.apellido || ''} ${e.cargo || ''}`.toLowerCase().includes(q)
    );
  }

  get totalImpDeclarado(): number { return this.declaraciones.reduce((s, d) => s + Number(d.monto_declarado || 0), 0); }
  get totalImpPagado(): number { return this.declaraciones.reduce((s, d) => s + Number(d.monto_pagado || 0), 0); }
  get totalImpPendiente(): number { return this.declaraciones.filter(d => d.estado !== 'Pagado').reduce((s, d) => s + Math.max(0, Number(d.monto_declarado || 0) - Number(d.monto_pagado || 0)), 0); }
  get totalCxpSaldo(): number { return this.cxp.filter(p => p.estado !== 'Pagada').reduce((s, p) => s + Number(p.saldo || 0), 0); }
  get totalCxpPagado(): number { return this.cxp.reduce((s, p) => s + Number(p.pagado || 0), 0); }
  get totalActivosCosto(): number { return this.activos.reduce((s, a) => s + Number(a.costo || 0), 0); }
  get totalActivosDep(): number { return this.activos.reduce((s, a) => s + Number(a.depreciacion_acumulada || 0), 0); }
  get totalActivosNeto(): number { return this.activos.reduce((s, a) => s + Number(a.valor_libros || 0), 0); }
  get totalNominaPagada(): number { return this.pagosNomina.reduce((s, p) => s + Number(p.salario_neto || 0), 0); }

  openNewCxp() {
    this.cxpForm = {
      id: '',
      proveedor: '',
      factura: '',
      fecha_emision: new Date().toISOString().split('T')[0],
      fecha_vencimiento: '',
      monto: 0,
      pagado: 0,
      estado: 'Pendiente'
    };
    this.showCxpModal = true;
  }

  openEditCxp(p: any) {
    this.cxpForm = {
      id: String(p.id),
      proveedor: p.proveedor || '',
      factura: p.factura || '',
      fecha_emision: (p.fecha_emision || '').slice(0, 10),
      fecha_vencimiento: (p.fecha_vencimiento || '').slice(0, 10),
      monto: Number(p.monto) || 0,
      pagado: Number(p.pagado) || 0,
      estado: p.estado || 'Pendiente'
    };
    this.showCxpModal = true;
  }

  saveCxp() {
    if (this.savingCxp || !this.cxpForm.proveedor.trim()) return;
    this.savingCxp = true;
    const isEdit = !!this.cxpForm.id;
    const endpoint = isEdit ? 'actualizarcxp' : 'crearcxp';
    const payload = isEdit
      ? this.cxpForm
      : { ...this.cxpForm, idcliente: this.idcliente, idcreador: this.idcreador };

    this.http.post<any>(environment.url + endpoint, payload).subscribe({
      next: resp => {
        this.savingCxp = false;
        if (resp?.ok) {
          this.showCxpModal = false;
          this.cargarTodo();
          this.toast.show(isEdit ? 'Cuenta por pagar actualizada.' : 'Cuenta por pagar registrada.', 'success');
        }
      },
      error: () => {
        this.savingCxp = false;
        this.toast.show('Error al guardar cuenta por pagar.', 'danger');
      }
    });
  }

  pagarCxp(p: any) {
    this.http.post<any>(environment.url + 'pagarcxp', { id: p.id }).subscribe({
      next: () => {
        this.cargarTodo();
        this.toast.show('Cuenta marcada como pagada.', 'success');
      },
      error: () => this.toast.show('Error al marcar la cuenta como pagada.', 'danger')
    });
  }

  confirmarEliminarCxp() {
    const p = this.pendingDeleteCxp;
    if (!p?.id) {
      this.pendingDeleteCxp = null;
      return;
    }
    this.http.post<any>(environment.url + 'eliminarcxp', { id: p.id }).subscribe({
      next: () => {
        this.pendingDeleteCxp = null;
        this.cargarTodo();
        this.toast.show('Cuenta por pagar eliminada.', 'success');
      },
      error: () => {
        this.pendingDeleteCxp = null;
        this.toast.show('No se pudo eliminar la cuenta por pagar.', 'danger');
      }
    });
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(amount) || 0);
  }
}
