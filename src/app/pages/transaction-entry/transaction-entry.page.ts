import { Component, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { lastValueFrom } from 'rxjs';
import { AccountingCategory } from '../../models/transaction.model';
import { AuthService } from '../../services/auth.service';
import { ClientService } from '../../services/client.service';
import { FinanceService } from '../../services/finance.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-transaction-entry',
  templateUrl: './transaction-entry.page.html',
  styleUrls: ['./transaction-entry.page.scss'],
  standalone: false,
})
export class TransactionEntryPage implements OnInit {
  form: FormGroup;
  clientId = '';
  clientName = '';
  allCategories: AccountingCategory[] = [];
  saving = false;

  transactionTypes = [
    { value: 'Ingreso', label: 'Ingreso', color: '#10B981' },
    { value: 'Costo', label: 'Costo', color: '#D97706' },
    { value: 'Gasto', label: 'Gasto', color: '#EF4444' },
    { value: 'Activo', label: 'Activo', color: '#3B82F6' },
    { value: 'Pasivo', label: 'Pasivo', color: '#F59E0B' },
    { value: 'Patrimonio', label: 'Patrimonio', color: '#4F9D93' },
  ];

  constructor(
    private fb: FormBuilder,
    private financeService: FinanceService,
    private clientService: ClientService,
    private auth: AuthService,
    private toast: ToastService,
    private location: Location,
    private router: Router
  ) {
    this.form = this.fb.group({
      title: ['', Validators.required],
      amount: [null, [Validators.required]],
      fecha: [new Date().toISOString().split('T')[0], Validators.required],
      idcategoria: [''],
      type: ['Ingreso', Validators.required],
    });
  }

  ngOnInit(): void {
    const selected = this.clientService.selectedClient;
    if (!selected?.id) {
      this.router.navigate(['/accountant/portfolio']);
      return;
    }
    this.clientId = selected.id;
    this.clientName = selected.name;
    this.loadCategories();
  }

  loadCategories(): void {
    const tenantId = this.auth.tenantId;
    if (!this.clientId || !tenantId) return;
    this.financeService.loadCategories(this.clientId, tenantId).subscribe(cats => {
      this.allCategories = cats;
      this.syncCategoryForType();
    });
  }

  get filteredCategories(): AccountingCategory[] {
    const t = this.form.get('type')?.value;
    const same = this.allCategories.filter(c => c.tipo === t);
    return same.length > 0 ? same : this.allCategories;
  }

  selectType(tipo: string): void {
    this.form.get('type')?.setValue(tipo);
    this.syncCategoryForType();
  }

  private syncCategoryForType(): void {
    const list = this.filteredCategories;
    const current = this.form.get('idcategoria')?.value;
    if (!list.some(c => c.id === current)) {
      this.form.get('idcategoria')?.setValue(list[0]?.id || '');
    }
  }

  goBack(): void {
    if (window.history.length > 1) {
      this.location.back();
    } else {
      this.router.navigate(['/accountant/workspace/ledger']);
    }
  }

  async saveTransaction(): Promise<void> {
    if (this.form.invalid || this.saving) {
      this.form.markAllAsTouched();
      return;
    }
    const { title, amount, fecha, type } = this.form.value;
    let idcategoria = this.form.value.idcategoria;
    const numAmount = Number(amount);
    if (!numAmount || numAmount === 0) {
      this.toast.show('Ingresa un monto distinto de 0.', 'warning');
      return;
    }

    const tenantId = this.auth.tenantId;
    this.saving = true;
    try {
      // Auto-create a default category if the client has no categories yet
      if (!idcategoria) {
        const defaultName = type === 'Ingreso' ? 'Ingresos Generales' : type === 'Costo' ? 'Costos Directos' : 'Gastos Generales';
        await lastValueFrom(
          this.financeService.createCategory({
            idcliente: this.clientId,
            idcreador: tenantId,
            nombre: defaultName,
            tipo: type,
          })
        );
        const refreshed = await lastValueFrom(this.financeService.loadCategories(this.clientId, tenantId));
        this.allCategories = refreshed;
        idcategoria = refreshed.find(c => c.tipo === type)?.id || refreshed[0]?.id || '';
      }

      const resp = await lastValueFrom(
        this.financeService.createMovement({
          idcliente: this.clientId,
          idcreador: tenantId,
          idcategoria,
          descripcion: String(title).trim(),
          monto: numAmount,
          tipo: type,
          fecha,
        })
      );

      this.saving = false;
      if (resp?.ok) {
        this.toast.show('Asiento contable registrado en la base de datos.', 'success');
        this.goBack();
      } else {
        this.toast.show(resp?.message || 'No se pudo guardar el asiento.', 'warning');
      }
    } catch {
      this.saving = false;
      this.toast.show('Error al guardar el asiento contable.', 'danger');
    }
  }
}
