import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { lastValueFrom } from 'rxjs';
import { ModalComponent } from '../modal/modal.component';
import { IconComponent } from '../icon/icon.component';
import {
  ExcelAiService,
  ExcelAnalysisResult,
  ParsedWorkbook,
  ProposedExcelEntry,
} from '../../services/excel-ai.service';
import { AuthService } from '../../services/auth.service';
import { FinanceService, mapTypeToBackend } from '../../services/finance.service';
import { ToastService } from '../../services/toast.service';
import { TransactionType } from '../../models/transaction.model';

@Component({
  selector: 'app-excel-import-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalComponent, IconComponent],
  template: `
    <app-modal
      [isOpen]="isOpen"
      title="Importar y Analizar Excel con IA"
      maxWidth="920px"
      (closed)="handleClose()"
    >
      <input
        #excelInput
        type="file"
        accept=".xlsx,.xls,.csv"
        hidden
        (change)="onFileSelected($event)"
      />

      <!-- Step 1: Dropzone -->
      <div
        *ngIf="!analysis && !isAnalyzing"
        class="dropzone"
        [class.dropzone--drag]="isDragging"
        (dragover)="onDragOver($event)"
        (dragleave)="isDragging = false"
        (drop)="onDrop($event)"
        (click)="excelInput.click()"
      >
        <div class="dropzone-icon">
          <app-icon name="grid" [size]="28"></app-icon>
        </div>
        <h3>Sube tu archivo de Excel</h3>
        <p>Arrastra y suelta o haz clic para seleccionar (<code>.xlsx</code>, <code>.xls</code>, <code>.csv</code>)</p>
        <p class="dropzone-hint">
          La IA leerá las columnas y el contexto contable del cliente para proponer los asientos a registrar.
        </p>
        <button
          type="button"
          class="fp-btn fp-btn-primary fp-btn-sm"
          (click)="$event.stopPropagation(); excelInput.click()"
        >
          <app-icon name="cloud-upload" [size]="16"></app-icon>
          <span>Seleccionar Excel</span>
        </button>
      </div>

      <!-- Loading state -->
      <div *ngIf="isAnalyzing" class="analyzing-box">
        <span class="fp-spinner fp-spinner--dark" aria-hidden="true"></span>
        <p class="analyzing-title">Analizando "{{ workbook?.fileName }}" con IA...</p>
        <p class="analyzing-sub">Clasificando cuentas, montos y verificando duplicados en la contabilidad actual.</p>
      </div>

      <!-- Step 2: Review & Confirm -->
      <div *ngIf="analysis && !isAnalyzing" class="review-container">
        <div class="review-toolbar">
          <div class="file-pill">
            <app-icon name="grid" [size]="16"></app-icon>
            <span>{{ workbook?.fileName }}</span>
          </div>

          <div class="sheet-picker" *ngIf="workbook && workbook.sheets.length > 1">
            <label for="sheet-select">Hoja:</label>
            <select id="sheet-select" [(ngModel)]="selectedSheet" (change)="reanalyzeSheet()">
              <option *ngFor="let s of workbook.sheets" [value]="s.name">{{ s.name }} ({{ s.rows.length }})</option>
            </select>
          </div>

          <button type="button" class="fp-btn fp-btn-ghost fp-btn-sm" (click)="reset()">
            <app-icon name="refresh" [size]="15"></app-icon>
            <span>Otro archivo</span>
          </button>
        </div>

        <div class="ai-summary">
          <strong>Análisis:</strong> {{ analysis.summary }}
        </div>

        <!-- Totals calculated by code -->
        <div class="totals-grid">
          <div class="total-card">
            <span class="total-label">Seleccionados</span>
            <span class="total-val">{{ selectedCount }} / {{ analysis.entries.length }}</span>
          </div>
          <div class="total-card">
            <span class="total-label">Ingresos propuestos</span>
            <span class="total-val" style="color: #10B981;">{{ formatCurrency(selectedIncome) }}</span>
          </div>
          <div class="total-card">
            <span class="total-label">Gastos propuestos</span>
            <span class="total-val" style="color: #EF4444;">{{ formatCurrency(selectedExpenses) }}</span>
          </div>
        </div>

        <div *ngIf="analysis.entries.length === 0" class="empty-rows">
          No se detectaron filas con movimientos contables válidos en esta hoja.
        </div>

        <div *ngIf="analysis.entries.length > 0" class="table-wrap">
          <table class="review-table">
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    aria-label="Seleccionar todos"
                    [checked]="allSelected"
                    (change)="toggleAll($event)"
                  />
                </th>
                <th>Descripción</th>
                <th>Naturaleza</th>
                <th>Categoría</th>
                <th>Monto</th>
                <th>Estado IA</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let row of analysis.entries" [class.row-muted]="!row.selected">
                <td>
                  <input type="checkbox" [(ngModel)]="row.selected" [attr.aria-label]="'Seleccionar ' + row.title" />
                </td>
                <td>
                  <input type="text" class="cell-input" [(ngModel)]="row.title" />
                  <span class="row-reason">{{ row.reason }}</span>
                </td>
                <td>
                  <select class="cell-select" [(ngModel)]="row.type">
                    <option *ngFor="let t of types" [value]="t.value">{{ t.label }}</option>
                  </select>
                </td>
                <td>
                  <select class="cell-select" [(ngModel)]="row.category">
                    <option *ngFor="let c of categories" [value]="c">{{ c }}</option>
                  </select>
                </td>
                <td>
                  <input type="number" step="0.01" class="cell-input cell-num" [(ngModel)]="row.amount" />
                </td>
                <td>
                  <span
                    class="badge"
                    [ngClass]="{
                      'badge-success': row.action === 'register',
                      'badge-warning': row.action === 'review',
                      'badge-danger': row.action === 'skip_duplicate'
                    }"
                  >
                    {{ actionLabel(row.action) }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="review-actions">
          <button type="button" class="fp-btn fp-btn-ghost" (click)="handleClose()">Cancelar</button>
          <button
            type="button"
            class="fp-btn fp-btn-primary"
            [disabled]="selectedCount === 0"
            (click)="confirmAndApply()"
          >
            <app-icon name="checkmark-circle" [size]="18"></app-icon>
            <span>Confirmar y Registrar ({{ selectedCount }})</span>
          </button>
        </div>
      </div>
    </app-modal>
  `,
  styles: [`
    .dropzone {
      border: 2px dashed var(--fp-border);
      border-radius: 18px;
      padding: 40px 24px;
      text-align: center;
      background: var(--fp-surface);
      cursor: pointer;
      transition: border-color 0.15s, background 0.15s;
    }

    .dropzone:hover,
    .dropzone--drag {
      border-color: var(--fp-secondary);
      background: var(--fp-secondary-soft);
    }

    .dropzone-icon {
      width: 56px;
      height: 56px;
      border-radius: 16px;
      background: var(--fp-primary-soft);
      color: var(--fp-primary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 14px;
    }

    .dropzone h3 {
      margin: 0 0 6px;
      font-size: 17px;
      font-weight: 700;
      color: var(--fp-text);
    }

    .dropzone p {
      margin: 0 0 8px;
      font-size: 13.5px;
      color: var(--fp-text-secondary);
    }

    .dropzone-hint {
      font-size: 12.5px !important;
      margin-bottom: 18px !important;
    }

    .analyzing-box {
      padding: 48px 20px;
      text-align: center;
      background: var(--fp-surface);
      border-radius: 16px;
    }

    .fp-spinner--dark {
      width: 32px;
      height: 32px;
      border-color: rgba(79, 70, 229, 0.2);
      border-top-color: var(--fp-primary);
      margin-bottom: 14px;
    }

    .analyzing-title {
      margin: 0 0 6px;
      font-size: 16px;
      font-weight: 700;
      color: var(--fp-text);
    }

    .analyzing-sub {
      margin: 0;
      font-size: 13px;
      color: var(--fp-text-secondary);
    }

    .review-toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      margin-bottom: 12px;
    }

    .file-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: var(--fp-surface);
      border: 1px solid var(--fp-border);
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 600;
      margin-right: auto;
    }

    .sheet-picker {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      font-weight: 600;

      select {
        padding: 6px 10px;
        border-radius: 8px;
        border: 1px solid var(--fp-border);
        background: var(--fp-surface);
        color: var(--fp-text);
        font-size: 13px;
      }
    }

    .ai-summary {
      background: var(--fp-primary-soft);
      border: 1px solid var(--fp-border);
      color: var(--fp-text);
      padding: 12px 14px;
      border-radius: 12px;
      font-size: 13px;
      margin-bottom: 14px;
    }

    .totals-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-bottom: 14px;
    }

    .total-card {
      background: var(--fp-surface);
      border: 1px solid var(--fp-border);
      border-radius: 12px;
      padding: 10px 14px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .total-label {
      font-size: 11px;
      font-weight: 600;
      color: var(--fp-text-secondary);
    }

    .total-val {
      font-size: 16px;
      font-weight: 800;
      color: var(--fp-text);
    }

    .table-wrap {
      overflow-x: auto;
      background: var(--fp-surface);
      border: 1px solid var(--fp-border);
      border-radius: 14px;
      max-height: 46dvh;
    }

    .review-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;

      th {
        position: sticky;
        top: 0;
        background: var(--fp-surface-muted);
        text-align: left;
        padding: 10px;
        font-size: 11.5px;
        font-weight: 700;
        color: var(--fp-text-secondary);
        border-bottom: 1px solid var(--fp-border);
      }

      td {
        padding: 8px 10px;
        border-bottom: 1px solid var(--fp-border-subtle);
        vertical-align: top;
      }
    }

    .row-muted {
      opacity: 0.55;
    }

    .cell-input,
    .cell-select {
      width: 100%;
      padding: 6px 8px;
      border-radius: 8px;
      border: 1px solid var(--fp-border);
      background: var(--fp-bg);
      font-size: 12.5px;
      color: var(--fp-text);
    }

    .cell-num {
      width: 100px;
      text-align: right;
      font-weight: 700;
    }

    .row-reason {
      display: block;
      font-size: 11px;
      color: var(--fp-text-secondary);
      margin-top: 3px;
    }

    .empty-rows {
      background: var(--fp-surface);
      border-radius: 12px;
      padding: 28px;
      text-align: center;
      color: var(--fp-text-secondary);
    }

    .review-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      margin-top: 16px;
    }

    @media (max-width: 640px) {
      .totals-grid {
        grid-template-columns: 1fr;
      }
    }
  `],
})
export class ExcelImportModalComponent {
  @Input() isOpen = false;
  @Input() clientId = 'c1';
  @Output() closed = new EventEmitter<void>();
  @Output() applied = new EventEmitter<number>();

  isDragging = false;
  isAnalyzing = false;
  workbook: ParsedWorkbook | null = null;
  selectedSheet = '';
  analysis: ExcelAnalysisResult | null = null;

  readonly types: { value: TransactionType; label: string }[] = [
    { value: 'income', label: 'Ingreso' },
    { value: 'expense', label: 'Gasto' },
    { value: 'asset', label: 'Activo' },
    { value: 'liability', label: 'Pasivo' },
    { value: 'equity', label: 'Capital' },
  ];

  readonly categories = [
    'Ingresos Operativos',
    'Gastos Operativos',
    'Activo Corriente',
    'Activo No Corriente',
    'Pasivo Corriente',
    'Pasivo No Corriente',
    'Patrimonio',
    'Otros',
  ];

  constructor(
    private excelAi: ExcelAiService,
    private financeService: FinanceService,
    private auth: AuthService,
    private toast: ToastService
  ) {}

  get selectedCount(): number {
    return this.analysis?.entries.filter(e => e.selected && e.amount > 0).length ?? 0;
  }

  get allSelected(): boolean {
    const entries = this.analysis?.entries ?? [];
    return entries.length > 0 && entries.every(e => e.selected);
  }

  get selectedIncome(): number {
    return (this.analysis?.entries ?? [])
      .filter(e => e.selected && e.type === 'income')
      .reduce((s, e) => s + Number(e.amount || 0), 0);
  }

  get selectedExpenses(): number {
    return (this.analysis?.entries ?? [])
      .filter(e => e.selected && e.type === 'expense')
      .reduce((s, e) => s + Number(e.amount || 0), 0);
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    this.isDragging = true;
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    this.isDragging = false;
    const file = event.dataTransfer?.files?.[0];
    if (file) this.processFile(file);
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) this.processFile(file);
  }

  async processFile(file: File) {
    this.isAnalyzing = true;
    try {
      this.workbook = await this.excelAi.parseWorkbook(file);
      if (this.workbook.sheets.length === 0) {
        this.toast.show('El archivo Excel no contiene hojas con datos.', 'warning');
        this.isAnalyzing = false;
        return;
      }
      this.selectedSheet = this.workbook.sheets[0].name;
      await this.runAnalysis();
    } catch (err) {
      console.error(err);
      this.toast.show('No se pudo leer el archivo Excel.', 'danger');
      this.isAnalyzing = false;
    }
  }

  async reanalyzeSheet() {
    if (!this.workbook) return;
    this.isAnalyzing = true;
    await this.runAnalysis();
  }

  private async runAnalysis() {
    if (!this.workbook) return;
    const sheet = this.workbook.sheets.find(s => s.name === this.selectedSheet) ?? this.workbook.sheets[0];
    const existing = this.financeService.getTransactions(this.clientId);
    this.analysis = await this.excelAi.analyzeSheet(sheet.rows, sheet.name, this.clientId, existing);
    this.isAnalyzing = false;
  }

  toggleAll(event: Event) {
    const checked = (event.target as HTMLInputElement).checked;
    this.analysis?.entries.forEach(e => (e.selected = checked));
  }

  actionLabel(action: ProposedExcelEntry['action']): string {
    switch (action) {
      case 'register': return 'Registrar';
      case 'skip_duplicate': return 'Duplicado';
      case 'review': return 'Revisar';
    }
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(amount) || 0);
  }

  async confirmAndApply() {
    if (!this.analysis) return;
    const toApply = this.analysis.entries.filter(e => e.selected && Number(e.amount) !== 0);
    if (toApply.length === 0) return;

    const tenantId = this.auth.tenantId;
    if (!this.clientId || !tenantId) {
      this.toast.show('Selecciona un cliente válido antes de importar.', 'warning');
      return;
    }

    this.isAnalyzing = true;
    try {
      let existingCats = await lastValueFrom(this.financeService.loadCategories(this.clientId, tenantId));
      const bulk: { idcategoria: string; descripcion: string; monto: number; tipo: string; fecha: string }[] = [];

      for (const entry of toApply) {
        const backendTipo = mapTypeToBackend(entry.type);
        const targetCatName = (entry.category || 'General').trim();
        let cat = existingCats.find(
          c => c.nombre.toLowerCase() === targetCatName.toLowerCase() && c.tipo === backendTipo
        );
        if (!cat) {
          await lastValueFrom(
            this.financeService.createCategory({
              idcliente: this.clientId,
              idcreador: tenantId,
              nombre: targetCatName,
              tipo: backendTipo,
            })
          );
          existingCats = await lastValueFrom(this.financeService.loadCategories(this.clientId, tenantId));
          cat = existingCats.find(
            c => c.nombre.toLowerCase() === targetCatName.toLowerCase() && c.tipo === backendTipo
          ) || existingCats[0];
        }
        if (!cat) continue;
        const d = entry.date instanceof Date && !isNaN(entry.date.getTime()) ? entry.date : new Date();
        const fecha = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        bulk.push({
          idcategoria: cat.id,
          descripcion: entry.title.trim(),
          monto: Number(entry.amount),
          tipo: cat.tipo,
          fecha,
        });
      }

      if (bulk.length > 0) {
        await lastValueFrom(
          this.financeService.createMovementsBulk({
            idcliente: this.clientId,
            idcreador: tenantId,
            movimientos: bulk,
          })
        );
      }

      this.isAnalyzing = false;
      this.toast.show(`${bulk.length} asiento(s) guardados en la contabilidad desde Excel.`, 'success');
      this.applied.emit(bulk.length);
      this.handleClose();
    } catch {
      this.isAnalyzing = false;
      this.toast.show('Error al guardar los asientos importados.', 'danger');
    }
  }

  reset() {
    this.workbook = null;
    this.analysis = null;
    this.selectedSheet = '';
  }

  handleClose() {
    this.reset();
    this.closed.emit();
  }
}
