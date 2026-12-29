import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { lastValueFrom } from 'rxjs';
import { ModalComponent } from '../modal/modal.component';
import { IconComponent } from '../icon/icon.component';
import {
  PeachtreeParseResult,
  PeachtreeService,
} from '../../services/peachtree.service';
import { FinanceService } from '../../services/finance.service';
import { ToastService } from '../../services/toast.service';

type PreviewTab = 'movements' | 'accounts' | 'invoices' | 'payables' | 'employees' | 'payroll' | 'assets' | 'taxes';

@Component({
  selector: 'app-peachtree-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalComponent, IconComponent],
  template: `
    <app-modal
      [isOpen]="isOpen"
      title="Integración Total Peachtree / Sage 50"
      maxWidth="940px"
      (closed)="handleClose()"
    >
      <!-- Mode tabs -->
      <div class="pt-tabs" *ngIf="allowImport">
        <button
          type="button"
          class="pt-tab"
          [class.pt-tab--active]="activeTab === 'import'"
          (click)="activeTab = 'import'"
        >
          <app-icon name="cloud-upload" [size]="16"></app-icon>
          <span>Traer Datos desde Peachtree</span>
        </button>
        <button
          type="button"
          class="pt-tab"
          [class.pt-tab--active]="activeTab === 'export'"
          (click)="activeTab = 'export'"
        >
          <app-icon name="download" [size]="16"></app-icon>
          <span>Exportar hacia Peachtree</span>
        </button>
      </div>

      <!-- TAB 1: IMPORTAR TODO DESDE PEACHTREE -->
      <div *ngIf="activeTab === 'import' && allowImport" class="pt-section">
        <input
          #ptFileInput
          type="file"
          multiple
          accept=".csv,.xlsx,.xls,.txt"
          hidden
          (change)="onFilesSelected($event)"
        />

        <ng-container *ngIf="!parseResult && !parsing">
          <div
            class="pt-dropzone"
            [class.pt-dropzone--drag]="isDragging"
            (dragover)="onDragOver($event)"
            (dragleave)="isDragging = false"
            (drop)="onDrop($event)"
            (click)="ptFileInput.click()"
          >
            <div class="pt-drop-icon">
              <app-icon name="cloud-upload" [size]="28"></app-icon>
            </div>
            <h3>Sube TODOS tus archivos exportados desde Peachtree / Sage 50</h3>
            <p>
              Puedes arrastrar uno o varios archivos a la vez: <code>CHART.CSV</code>, <code>GENERAL.CSV</code>,
              <code>CUSTOMER.CSV</code>, <code>SALES.CSV</code>, <code>RECEIPTS.CSV</code>, <code>VENDOR.CSV</code>,
              <code>PURCHASE.CSV</code>, <code>PAYMENTS.CSV</code>, <code>EMPLOYEE.CSV</code>, <code>PRJ.CSV</code> y <code>ITEM.CSV</code>.
            </p>
            <p class="pt-drop-hint">
              NOX cruza clientes, proveedores, empleados y cuentas automáticamente, marca facturas pagadas y deduplica Caja/Bancos.
            </p>
            <button
              type="button"
              class="fp-btn fp-btn-primary fp-btn-sm"
              (click)="$event.stopPropagation(); ptFileInput.click()"
            >
              <app-icon name="cloud-upload" [size]="15"></app-icon>
              <span>Seleccionar archivos Peachtree</span>
            </button>
          </div>

          <div class="pt-modules-grid">
            <div class="pt-mod-card"><strong>Estados Financieros</strong><span><code>Balance Sheet</code>, <code>Income Statement</code> (12 períodos), <code>Trial Balance</code></span></div>
            <div class="pt-mod-card"><strong>General Ledger</strong><span><code>CHART.CSV</code> + <code>GENERAL.CSV</code></span></div>
            <div class="pt-mod-card"><strong>Cuentas por Cobrar</strong><span><code>CUSTOMER</code> + <code>SALES</code> + <code>RECEIPTS</code></span></div>
            <div class="pt-mod-card"><strong>Cuentas por Pagar</strong><span><code>VENDOR</code> + <code>PURCHASE</code> + <code>PAYMENTS</code></span></div>
            <div class="pt-mod-card"><strong>Planilla y Activos</strong><span><code>EMPLOYEE</code> + <code>PRJ</code> + <code>ITEM</code></span></div>
            <div class="pt-mod-card" style="flex-direction: row; align-items: center; justify-content: space-between;">
              <div><strong>Año fiscal</strong><span>Period 1–12 / Balance</span></div>
              <input type="number" [(ngModel)]="fiscalYear" min="2000" max="2099" class="fp-field-input" style="width: 82px; text-align: center; padding: 6px;" />
            </div>
          </div>
        </ng-container>

        <div *ngIf="parsing" class="pt-loading">
          <span class="fp-spinner fp-spinner--dark" aria-hidden="true"></span>
          <p>Leyendo y cruzando todos los archivos de Peachtree / Sage 50...</p>
        </div>

        <div *ngIf="parseResult && !parsing" class="pt-preview">
          <div class="pt-preview-bar">
            <div class="pt-file-chips">
              <span *ngFor="let f of parseResult.filesDetected" class="pt-file-chip">
                <strong>{{ f.fileName }}</strong>
                <small>({{ f.label }} · {{ f.rows }})</small>
              </span>
            </div>
            <button type="button" class="fp-btn fp-btn-ghost fp-btn-sm" (click)="parseResult = null">
              <app-icon name="refresh" [size]="14"></app-icon>
              <span>Otros archivos</span>
            </button>
          </div>

          <div class="pt-summary-box">{{ parseResult.summary }}</div>

          <div *ngIf="parseResult.unbalancedRefs.length > 0" class="pt-warn-box">
            Atención: {{ parseResult.unbalancedRefs.length }} referencia(s) de GENERAL.CSV no suman 0.00
            ({{ parseResult.unbalancedRefs.slice(0, 5).join(', ') }}).
          </div>

          <div class="pt-subtabs">
            <button *ngIf="parseResult.movements.length > 0" type="button" class="pt-subtab" [class.active]="previewPane === 'movements'" (click)="previewPane = 'movements'">
              Diario / Cobros / Pagos ({{ countSelectedMovements }}/{{ parseResult.movements.length }})
            </button>
            <button *ngIf="parseResult.accounts.length > 0" type="button" class="pt-subtab" [class.active]="previewPane === 'accounts'" (click)="previewPane = 'accounts'">
              Cuentas ({{ countSelectedAccounts }}/{{ parseResult.accounts.length }})
            </button>
            <button *ngIf="parseResult.invoices.length > 0" type="button" class="pt-subtab" [class.active]="previewPane === 'invoices'" (click)="previewPane = 'invoices'">
              Ventas CxC ({{ countSelectedInvoices }}/{{ parseResult.invoices.length }})
            </button>
            <button *ngIf="parseResult.payables.length > 0" type="button" class="pt-subtab" [class.active]="previewPane === 'payables'" (click)="previewPane = 'payables'">
              Compras CxP ({{ countSelectedPayables }}/{{ parseResult.payables.length }})
            </button>
            <button *ngIf="parseResult.employees.length > 0" type="button" class="pt-subtab" [class.active]="previewPane === 'employees'" (click)="previewPane = 'employees'">
              Empleados ({{ countSelectedEmployees }}/{{ parseResult.employees.length }})
            </button>
            <button *ngIf="parseResult.payrollPayments.length > 0" type="button" class="pt-subtab" [class.active]="previewPane === 'payroll'" (click)="previewPane = 'payroll'">
              Planilla ({{ countSelectedPayroll }}/{{ parseResult.payrollPayments.length }})
            </button>
            <button *ngIf="parseResult.fixedAssets.length > 0" type="button" class="pt-subtab" [class.active]="previewPane === 'assets'" (click)="previewPane = 'assets'">
              Activos Fijos ({{ countSelectedAssets }}/{{ parseResult.fixedAssets.length }})
            </button>
            <button *ngIf="parseResult.taxes.length > 0" type="button" class="pt-subtab" [class.active]="previewPane === 'taxes'" (click)="previewPane = 'taxes'">
              Impuestos ({{ countSelectedTaxes }}/{{ parseResult.taxes.length }})
            </button>
          </div>

          <!-- Movements -->
          <div *ngIf="previewPane === 'movements' && parseResult.movements.length > 0" class="pt-table-wrap">
            <table class="pt-table">
              <thead>
                <tr>
                  <th style="width: 32px;"><input type="checkbox" [checked]="allMovementsSelected" (change)="toggleAllMovements($event)" /></th>
                  <th>Fecha</th>
                  <th>Origen</th>
                  <th>Cuenta G/L</th>
                  <th>Descripción</th>
                  <th>Tipo</th>
                  <th style="text-align: right;">Monto</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let m of parseResult.movements.slice(0, 200)">
                  <td><input type="checkbox" [(ngModel)]="m.selected" /></td>
                  <td class="fp-num">{{ m.dateIso }}</td>
                  <td><code>{{ m.source }}</code></td>
                  <td><strong>{{ m.accountId }}</strong><div class="pt-subcell">{{ m.accountName }}</div></td>
                  <td>{{ m.description }}</td>
                  <td>
                    <select [(ngModel)]="m.tipo" class="pt-inline-select">
                      <option value="Ingreso">Ingreso</option>
                      <option value="Costo">Costo</option>
                      <option value="Gasto">Gasto</option>
                      <option value="Activo">Activo</option>
                      <option value="Pasivo">Pasivo</option>
                      <option value="Patrimonio">Patrimonio</option>
                    </select>
                  </td>
                  <td class="fp-num" style="text-align: right; font-weight: 700;">{{ formatCurrency(m.monto) }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Accounts -->
          <div *ngIf="previewPane === 'accounts' && parseResult.accounts.length > 0" class="pt-table-wrap">
            <table class="pt-table">
              <thead>
                <tr>
                  <th style="width: 32px;"></th>
                  <th>Account ID</th>
                  <th>Descripción</th>
                  <th>Tipo Peachtree</th>
                  <th>Tipo NOX</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let a of parseResult.accounts">
                  <td><input type="checkbox" [(ngModel)]="a.selected" [disabled]="a.alreadyExists" /></td>
                  <td class="fp-num"><strong>{{ a.accountId }}</strong></td>
                  <td>{{ a.description }}</td>
                  <td><code>{{ a.peachtreeTypeRaw }}</code></td>
                  <td>
                    <select [(ngModel)]="a.noxTipo" class="pt-inline-select" [disabled]="a.alreadyExists">
                      <option value="Activo">Activo</option>
                      <option value="Pasivo">Pasivo</option>
                      <option value="Patrimonio">Patrimonio</option>
                      <option value="Ingreso">Ingreso</option>
                      <option value="Costo">Costo</option>
                      <option value="Gasto">Gasto</option>
                    </select>
                  </td>
                  <td><span class="pt-status-pill" [class.pt-status-pill--exists]="a.alreadyExists">{{ a.alreadyExists ? 'Ya existe' : 'Nueva' }}</span></td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Invoices CxC -->
          <div *ngIf="previewPane === 'invoices' && parseResult.invoices.length > 0" class="pt-table-wrap">
            <table class="pt-table">
              <thead>
                <tr>
                  <th style="width: 32px;"></th>
                  <th>Factura</th>
                  <th>Cliente</th>
                  <th>Emisión</th>
                  <th>Estado</th>
                  <th style="text-align: right;">Total</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let inv of parseResult.invoices">
                  <td><input type="checkbox" [(ngModel)]="inv.selected" /></td>
                  <td class="fp-num"><strong>{{ inv.invoiceNumber }}</strong></td>
                  <td>{{ inv.cliente_final }}<div class="pt-subcell">{{ inv.concepto }}</div></td>
                  <td class="fp-num">{{ inv.fecha_emision }}</td>
                  <td>{{ inv.paidByReceipt ? 'Cobrada' : 'Pendiente' }}</td>
                  <td class="fp-num" style="text-align: right; font-weight: 700;">{{ formatCurrency(inv.total) }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Payables CxP -->
          <div *ngIf="previewPane === 'payables' && parseResult.payables.length > 0" class="pt-table-wrap">
            <table class="pt-table">
              <thead>
                <tr>
                  <th style="width: 32px;"></th>
                  <th>Factura</th>
                  <th>Proveedor</th>
                  <th>Vence</th>
                  <th>Estado</th>
                  <th style="text-align: right;">Monto</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let p of parseResult.payables">
                  <td><input type="checkbox" [(ngModel)]="p.selected" /></td>
                  <td class="fp-num"><strong>{{ p.factura }}</strong></td>
                  <td>{{ p.proveedor }}</td>
                  <td class="fp-num">{{ p.fecha_vencimiento }}</td>
                  <td>{{ p.estado }}</td>
                  <td class="fp-num" style="text-align: right; font-weight: 700;">{{ formatCurrency(p.monto) }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Employees -->
          <div *ngIf="previewPane === 'employees' && parseResult.employees.length > 0" class="pt-table-wrap">
            <table class="pt-table">
              <thead>
                <tr>
                  <th style="width: 32px;"></th>
                  <th>ID</th>
                  <th>Empleado</th>
                  <th>Cargo</th>
                  <th style="text-align: right;">Salario</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let e of parseResult.employees">
                  <td><input type="checkbox" [(ngModel)]="e.selected" [disabled]="e.alreadyExists" /></td>
                  <td class="fp-num">{{ e.employeeId }}</td>
                  <td><strong>{{ e.nombre }} {{ e.apellido }}</strong></td>
                  <td>{{ e.cargo }}</td>
                  <td class="fp-num" style="text-align: right; font-weight: 700;">{{ formatCurrency(e.salario_base) }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Payroll -->
          <div *ngIf="previewPane === 'payroll' && parseResult.payrollPayments.length > 0" class="pt-table-wrap">
            <table class="pt-table">
              <thead>
                <tr>
                  <th style="width: 32px;"></th>
                  <th>Empleado</th>
                  <th>Fecha</th>
                  <th style="text-align: right;">Bruto</th>
                  <th style="text-align: right;">Neto</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let pr of parseResult.payrollPayments">
                  <td><input type="checkbox" [(ngModel)]="pr.selected" /></td>
                  <td><strong>{{ pr.employeeName }}</strong></td>
                  <td class="fp-num">{{ pr.fecha_pago }}</td>
                  <td class="fp-num" style="text-align: right;">{{ formatCurrency(pr.salario_bruto) }}</td>
                  <td class="fp-num" style="text-align: right; font-weight: 700;">{{ formatCurrency(pr.salario_neto) }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Fixed Assets -->
          <div *ngIf="previewPane === 'assets' && parseResult.fixedAssets.length > 0" class="pt-table-wrap">
            <table class="pt-table">
              <thead>
                <tr>
                  <th style="width: 32px;"></th>
                  <th>Código</th>
                  <th>Descripción</th>
                  <th style="text-align: right;">Costo</th>
                  <th style="text-align: right;">Deprec. Acum.</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let a of parseResult.fixedAssets">
                  <td><input type="checkbox" [(ngModel)]="a.selected" /></td>
                  <td class="fp-num"><strong>{{ a.codigo }}</strong></td>
                  <td>{{ a.descripcion }}</td>
                  <td class="fp-num" style="text-align: right; font-weight: 700;">{{ formatCurrency(a.costo) }}</td>
                  <td class="fp-num" style="text-align: right;">{{ formatCurrency(a.depreciacion_acumulada) }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Taxes -->
          <div *ngIf="previewPane === 'taxes' && parseResult.taxes.length > 0" class="pt-table-wrap">
            <table class="pt-table">
              <thead>
                <tr>
                  <th style="width: 32px;"></th>
                  <th>Impuesto</th>
                  <th>Período</th>
                  <th>Estado</th>
                  <th style="text-align: right;">Monto</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let tx of parseResult.taxes">
                  <td><input type="checkbox" [(ngModel)]="tx.selected" /></td>
                  <td><strong>{{ tx.tipo_impuesto }}</strong></td>
                  <td class="fp-num">{{ tx.periodo_declarado }}</td>
                  <td>{{ tx.estado }}</td>
                  <td class="fp-num" style="text-align: right; font-weight: 700;">{{ formatCurrency(tx.monto_declarado) }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="pt-actions" style="justify-content: space-between; align-items: center; flex-wrap: wrap;">
            <label style="display: inline-flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 600; color: var(--fp-text-secondary); cursor: pointer;">
              <input type="checkbox" [(ngModel)]="archiveToDocs" />
              <span>Guardar también copia de los archivos en Documentos del cliente</span>
            </label>
            <div style="display: flex; gap: 8px;">
              <button type="button" class="fp-btn fp-btn-ghost fp-btn-sm" (click)="handleClose()">Cancelar</button>
              <button
                type="button"
                class="fp-btn fp-btn-primary fp-btn-sm"
                [disabled]="importing || (totalSelectedRecords === 0 && !archiveToDocs)"
                (click)="confirmImport()"
              >
                <app-icon name="checkmark-circle" [size]="16"></app-icon>
                <span>{{ importing ? 'Importando a NOX...' : 'Importar ' + totalSelectedRecords + ' registro(s) a NOX' }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- TAB 2: EXPORTAR HACIA PEACHTREE -->
      <div *ngIf="activeTab === 'export'" class="pt-section">
        <div class="pt-banner">
          <div class="pt-banner-badge">EXPORTACIÓN COMPLETA SAGE 50 / PEACHTREE</div>
          <p class="pt-banner-text">
            Genera todos los archivos CSV oficiales compatibles con <strong>Peachtree / Sage 50</strong>:
            Catálogo (<code>CHART.CSV</code>), Libro Diario en partida doble cuadrada (<code>GENERAL.CSV</code>),
            Ventas CxC (<code>SALES.CSV</code>), Compras CxP (<code>PURCHASE.CSV</code>) y Planilla (<code>EMPLOYEE.CSV</code>).
          </p>
        </div>

        <div class="pt-form-grid">
          <div>
            <label class="fp-label pt-lbl">Cuenta Banco / Caja (G/L)</label>
            <input type="text" [(ngModel)]="bankAccountId" maxlength="15" placeholder="10100" class="fp-field-input" />
          </div>
          <div>
            <label class="fp-label pt-lbl">Nombre Cuenta Banco</label>
            <input type="text" [(ngModel)]="bankAccountName" maxlength="60" placeholder="Caja y Bancos" class="fp-field-input" />
          </div>
          <div>
            <label class="fp-label pt-lbl">Desde (opcional)</label>
            <input type="date" [(ngModel)]="fechaInicio" class="fp-field-input" />
          </div>
          <div>
            <label class="fp-label pt-lbl">Hasta (opcional)</label>
            <input type="date" [(ngModel)]="fechaFin" class="fp-field-input" />
          </div>
        </div>

        <div class="pt-download-grid">
          <div class="pt-dl-card">
            <div class="pt-dl-head">
              <span class="pt-step-pill">GENERAL LEDGER</span>
              <h4>CHART.CSV</h4>
            </div>
            <p class="pt-dl-desc">Catálogo de Cuentas con códigos oficiales Peachtree 0–24.</p>
            <button type="button" class="fp-btn fp-btn-primary fp-btn-sm" style="width: 100%;" [disabled]="exportingKey === 'chart'" (click)="exportFile('chart')">
              <app-icon name="download" [size]="15"></app-icon>
              <span>{{ exportingKey === 'chart' ? 'Generando...' : 'Descargar CHART.CSV' }}</span>
            </button>
          </div>

          <div class="pt-dl-card">
            <div class="pt-dl-head">
              <span class="pt-step-pill pt-step-pill--green">PARTIDA DOBLE</span>
              <h4>GENERAL.CSV</h4>
            </div>
            <p class="pt-dl-desc">Libro Diario balanceado a 0.00 con fechas <code>MM/DD/YYYY</code>.</p>
            <button type="button" class="fp-btn fp-btn-primary fp-btn-sm" style="width: 100%;" [disabled]="exportingKey === 'journal'" (click)="exportFile('journal')">
              <app-icon name="download" [size]="15"></app-icon>
              <span>{{ exportingKey === 'journal' ? 'Generando...' : 'Descargar GENERAL.CSV' }}</span>
            </button>
          </div>

          <div class="pt-dl-card">
            <div class="pt-dl-head">
              <span class="pt-step-pill">CUENTAS POR COBRAR</span>
              <h4>SALES.CSV</h4>
            </div>
            <p class="pt-dl-desc">Sales Journal con facturas CxC e ITBMS.</p>
            <button type="button" class="fp-btn fp-btn-outline fp-btn-sm" style="width: 100%;" [disabled]="exportingKey === 'sales'" (click)="exportFile('sales')">
              <app-icon name="download" [size]="15"></app-icon>
              <span>{{ exportingKey === 'sales' ? 'Generando...' : 'Descargar SALES.CSV' }}</span>
            </button>
          </div>

          <div class="pt-dl-card">
            <div class="pt-dl-head">
              <span class="pt-step-pill">CUENTAS POR PAGAR</span>
              <h4>PURCHASE.CSV</h4>
            </div>
            <p class="pt-dl-desc">Purchases Journal con facturas de proveedores CxP.</p>
            <button type="button" class="fp-btn fp-btn-outline fp-btn-sm" style="width: 100%;" [disabled]="exportingKey === 'purchases'" (click)="exportFile('purchases')">
              <app-icon name="download" [size]="15"></app-icon>
              <span>{{ exportingKey === 'purchases' ? 'Generando...' : 'Descargar PURCHASE.CSV' }}</span>
            </button>
          </div>

          <div class="pt-dl-card">
            <div class="pt-dl-head">
              <span class="pt-step-pill">PLANILLA</span>
              <h4>EMPLOYEE.CSV</h4>
            </div>
            <p class="pt-dl-desc">Lista de empleados con cargos, salarios y fechas de ingreso.</p>
            <button type="button" class="fp-btn fp-btn-outline fp-btn-sm" style="width: 100%;" [disabled]="exportingKey === 'employees'" (click)="exportFile('employees')">
              <app-icon name="download" [size]="15"></app-icon>
              <span>{{ exportingKey === 'employees' ? 'Generando...' : 'Descargar EMPLOYEE.CSV' }}</span>
            </button>
          </div>
        </div>
      </div>
    </app-modal>
  `,
  styles: [`
    .pt-tabs { display: flex; gap: 8px; margin-bottom: 16px; border-bottom: 1px solid var(--fp-border); padding-bottom: 10px; flex-wrap: wrap; }
    .pt-tab { display: inline-flex; align-items: center; gap: 7px; padding: 8px 14px; border-radius: 10px; border: 1px solid var(--fp-border); background: var(--fp-surface-soft); color: var(--fp-text-secondary); font-weight: 700; font-size: 13px; cursor: pointer; }
    .pt-tab--active { background: var(--fp-primary); border-color: var(--fp-primary); color: #fff; }
    .pt-section { display: flex; flex-direction: column; gap: 14px; }
    .pt-banner { padding: 12px 14px; border-radius: 12px; background: var(--fp-surface-soft); border: 1px solid var(--fp-border); }
    .pt-banner-badge { display: inline-block; font-size: 10.5px; font-weight: 800; letter-spacing: 0.06em; padding: 3px 8px; border-radius: 6px; background: var(--fp-secondary-soft); color: var(--fp-secondary); margin-bottom: 6px; }
    .pt-banner-text { margin: 0; font-size: 13px; line-height: 1.5; color: var(--fp-text-secondary); }
    .pt-form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; }
    .pt-lbl { display: block; margin-bottom: 4px; }
    .pt-download-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    .pt-dl-card { padding: 14px; border-radius: 14px; border: 1px solid var(--fp-border); background: var(--fp-surface); display: flex; flex-direction: column; justify-content: space-between; gap: 10px; }
    .pt-dl-head h4 { margin: 6px 0 0; font-size: 14px; font-weight: 800; color: var(--fp-text); }
    .pt-step-pill { display: inline-block; font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 99px; background: var(--fp-primary-soft); color: var(--fp-primary); }
    .pt-step-pill--green { background: var(--fp-success-soft); color: var(--fp-success); }
    .pt-dl-desc { margin: 0; font-size: 12px; line-height: 1.45; color: var(--fp-text-secondary); }
    .pt-dropzone { border: 2px dashed var(--fp-border); border-radius: 16px; padding: 24px 16px; text-align: center; cursor: pointer; background: var(--fp-surface-soft); display: flex; flex-direction: column; align-items: center; gap: 8px; }
    .pt-dropzone--drag { border-color: var(--fp-secondary); background: var(--fp-secondary-soft); }
    .pt-drop-icon { width: 52px; height: 52px; border-radius: 14px; background: var(--fp-primary-soft); color: var(--fp-primary); display: grid; place-items: center; }
    .pt-dropzone h3 { margin: 4px 0 0; font-size: 15px; font-weight: 800; color: var(--fp-text); }
    .pt-dropzone p { margin: 0; font-size: 12.5px; color: var(--fp-text-secondary); max-width: 600px; }
    .pt-drop-hint { font-size: 11.5px !important; color: var(--fp-text-muted) !important; }
    .pt-modules-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px; }
    .pt-mod-card { padding: 10px 12px; border-radius: 10px; border: 1px solid var(--fp-border); background: var(--fp-surface); display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: var(--fp-text); }
    .pt-mod-card span { font-size: 11.5px; color: var(--fp-text-secondary); }
    .pt-loading { padding: 36px 16px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 10px; color: var(--fp-text-secondary); }
    .pt-preview-bar { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
    .pt-file-chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .pt-file-chip { font-size: 11.5px; padding: 4px 10px; border-radius: 99px; background: var(--fp-surface-soft); border: 1px solid var(--fp-border); color: var(--fp-text); }
    .pt-file-chip small { color: var(--fp-text-secondary); margin-left: 4px; }
    .pt-summary-box { padding: 10px 12px; border-radius: 10px; background: var(--fp-secondary-soft); color: var(--fp-text); font-size: 12.5px; font-weight: 600; }
    .pt-warn-box { padding: 10px 12px; border-radius: 10px; background: var(--fp-warning-soft, rgba(217, 119, 6, 0.12)); color: var(--fp-warning, #D97706); font-size: 12px; font-weight: 600; }
    .pt-subtabs { display: flex; gap: 6px; flex-wrap: wrap; }
    .pt-subtab { padding: 6px 11px; border-radius: 8px; border: 1px solid var(--fp-border); background: var(--fp-surface-soft); color: var(--fp-text-secondary); font-size: 12px; font-weight: 700; cursor: pointer; }
    .pt-subtab.active { background: var(--fp-secondary); border-color: var(--fp-secondary); color: #fff; }
    .pt-table-wrap { max-height: 290px; overflow: auto; border: 1px solid var(--fp-border); border-radius: 12px; }
    .pt-table { width: 100%; border-collapse: collapse; font-size: 12px; }
    .pt-table th { position: sticky; top: 0; background: var(--fp-surface-soft); color: var(--fp-text-secondary); text-align: left; padding: 8px 10px; font-weight: 700; border-bottom: 1px solid var(--fp-border); }
    .pt-table td { padding: 8px 10px; border-bottom: 1px solid var(--fp-border); color: var(--fp-text); vertical-align: middle; }
    .pt-subcell { font-size: 11px; color: var(--fp-text-muted); }
    .pt-inline-select { padding: 4px 6px; border-radius: 6px; border: 1px solid var(--fp-border); background: var(--fp-surface); color: var(--fp-text); font-size: 11.5px; }
    .pt-status-pill { display: inline-block; padding: 2px 8px; border-radius: 99px; font-size: 11px; font-weight: 700; background: var(--fp-success-soft); color: var(--fp-success); }
    .pt-status-pill--exists { background: var(--fp-surface-soft); color: var(--fp-text-muted); }
    .pt-actions { display: flex; justify-content: flex-end; gap: 8px; padding-top: 6px; }
  `],
})
export class PeachtreeModalComponent implements OnChanges {
  @Input() isOpen = false;
  @Input() clientId = '';
  @Input() tenantId = '';
  @Input() allowImport = true;
  @Input() initialTab: 'export' | 'import' = 'import';
  @Output() closed = new EventEmitter<void>();
  @Output() imported = new EventEmitter<void>();

  activeTab: 'export' | 'import' = 'import';
  bankAccountId = '10100';
  bankAccountName = 'Caja y Bancos';
  fechaInicio = '';
  fechaFin = '';

  exportingKey: string | null = null;
  isDragging = false;
  parsing = false;
  importing = false;
  archiveToDocs = true;
  fiscalYear = new Date().getFullYear();
  lastSelectedFiles: File[] = [];
  parseResult: PeachtreeParseResult | null = null;
  previewPane: PreviewTab = 'movements';

  constructor(
    private peachtree: PeachtreeService,
    private financeService: FinanceService,
    private toast: ToastService
  ) {}

  ngOnChanges(): void {
    if (this.isOpen) {
      this.activeTab = this.allowImport ? this.initialTab : 'export';
    }
  }

  handleClose(): void {
    this.closed.emit();
  }

  async exportFile(kind: 'chart' | 'journal' | 'sales' | 'purchases' | 'employees'): Promise<void> {
    if (!this.clientId || !this.tenantId || this.exportingKey) return;
    this.exportingKey = kind;
    try {
      const opts = {
        fecha_inicio: this.fechaInicio || undefined,
        fecha_fin: this.fechaFin || undefined,
        bankAccountId: this.bankAccountId || '10100',
        bankAccountName: this.bankAccountName || 'Caja y Bancos',
      };
      if (kind === 'chart') await this.peachtree.downloadChartCsv(this.clientId, this.tenantId, opts);
      else if (kind === 'journal') await this.peachtree.downloadJournalCsv(this.clientId, this.tenantId, opts);
      else if (kind === 'sales') await this.peachtree.downloadSalesCsv(this.clientId, this.tenantId);
      else if (kind === 'purchases') await this.peachtree.downloadPurchasesCsv(this.clientId, this.tenantId);
      else if (kind === 'employees') await this.peachtree.downloadEmployeesCsv(this.clientId, this.tenantId);
      this.toast.show(`Archivo Peachtree (${kind.toUpperCase()}) descargado.`, 'success');
    } catch {
      this.toast.show(`Error generando archivo Peachtree (${kind.toUpperCase()}).`, 'danger');
    } finally {
      this.exportingKey = null;
    }
  }

  onDragOver(ev: DragEvent): void { ev.preventDefault(); this.isDragging = true; }
  onDrop(ev: DragEvent): void {
    ev.preventDefault();
    this.isDragging = false;
    const files = ev.dataTransfer?.files ? Array.from(ev.dataTransfer.files) : [];
    if (files.length > 0) this.processFiles(files);
  }
  onFilesSelected(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    input.value = '';
    if (files.length > 0) this.processFiles(files);
  }

  async processFiles(files: File[]): Promise<void> {
    this.parsing = true;
    this.parseResult = null;
    this.lastSelectedFiles = files;
    try {
      const existingCats = this.clientId && this.tenantId
        ? await lastValueFrom(this.financeService.loadCategories(this.clientId, this.tenantId))
        : [];
      const res = await this.peachtree.parsePeachtreeFiles(files, existingCats, [], this.fiscalYear);
      this.parseResult = res;
      if (res.movements.length > 0) this.previewPane = 'movements';
      else if (res.invoices.length > 0) this.previewPane = 'invoices';
      else if (res.payables.length > 0) this.previewPane = 'payables';
      else if (res.employees.length > 0) this.previewPane = 'employees';
      else if (res.payrollPayments.length > 0) this.previewPane = 'payroll';
      else if (res.fixedAssets.length > 0) this.previewPane = 'assets';
      else this.previewPane = 'accounts';
    } catch {
      this.toast.show('No se pudo leer el archivo de Peachtree.', 'danger');
    } finally {
      this.parsing = false;
    }
  }

  get countSelectedAccounts(): number { return (this.parseResult?.accounts || []).filter(a => a.selected && !a.alreadyExists).length; }
  get countSelectedMovements(): number { return (this.parseResult?.movements || []).filter(m => m.selected).length; }
  get countSelectedInvoices(): number { return (this.parseResult?.invoices || []).filter(i => i.selected).length; }
  get countSelectedPayables(): number { return (this.parseResult?.payables || []).filter(p => p.selected).length; }
  get countSelectedEmployees(): number { return (this.parseResult?.employees || []).filter(e => e.selected && !e.alreadyExists).length; }
  get countSelectedPayroll(): number { return (this.parseResult?.payrollPayments || []).filter(p => p.selected).length; }
  get countSelectedAssets(): number { return (this.parseResult?.fixedAssets || []).filter(a => a.selected).length; }
  get countSelectedTaxes(): number { return (this.parseResult?.taxes || []).filter(t => t.selected).length; }

  get totalSelectedRecords(): number {
    return (
      this.countSelectedAccounts +
      this.countSelectedMovements +
      this.countSelectedInvoices +
      this.countSelectedPayables +
      this.countSelectedEmployees +
      this.countSelectedPayroll +
      this.countSelectedAssets +
      this.countSelectedTaxes
    );
  }

  get allMovementsSelected(): boolean {
    const movs = this.parseResult?.movements || [];
    return movs.length > 0 && movs.every(m => m.selected);
  }

  toggleAllMovements(ev: Event): void {
    const checked = (ev.target as HTMLInputElement).checked;
    (this.parseResult?.movements || []).forEach(m => (m.selected = checked));
  }

  async confirmImport(): Promise<void> {
    if (!this.parseResult || !this.clientId || !this.tenantId || this.importing) return;
    this.importing = true;
    try {
      const res = await this.peachtree.importAllToNox(
        this.clientId,
        this.tenantId,
        this.parseResult,
        this.archiveToDocs ? this.lastSelectedFiles : []
      );
      const parts: string[] = [];
      if (res.categoriesCreated) parts.push(`${res.categoriesCreated} cuentas`);
      if (res.movementsImported) parts.push(`${res.movementsImported} asientos`);
      if (res.invoicesImported) parts.push(`${res.invoicesImported} CxC`);
      if (res.payablesImported) parts.push(`${res.payablesImported} CxP`);
      if (res.employeesCreated) parts.push(`${res.employeesCreated} empleados`);
      if (res.payrollImported) parts.push(`${res.payrollImported} pagos nómina`);
      if (res.assetsImported) parts.push(`${res.assetsImported} activos`);
      if (res.taxesImported) parts.push(`${res.taxesImported} impuestos`);
      if (res.documentsArchived) parts.push(`${res.documentsArchived} archivo(s) en Documentos`);
      this.toast.show(
        parts.length > 0 ? `Importación Peachtree lista: ${parts.join(', ')}.` : 'Importación Peachtree completada.',
        'success'
      );
      this.parseResult = null;
      this.lastSelectedFiles = [];
      this.imported.emit();
      this.closed.emit();
    } catch {
      this.toast.show('Error guardando los datos importados de Peachtree.', 'danger');
    } finally {
      this.importing = false;
    }
  }

  formatCurrency(val: number): string {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val || 0);
  }
}
