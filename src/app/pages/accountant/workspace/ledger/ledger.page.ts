import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AccountingCategory, Transaction, TransactionType } from '../../../../models/transaction.model';
import { AuthService } from '../../../../services/auth.service';
import { ClientService } from '../../../../services/client.service';
import { FinanceService } from '../../../../services/finance.service';
import { ToastService } from '../../../../services/toast.service';

@Component({
  selector: 'app-ledger',
  templateUrl: './ledger.page.html',
  styleUrls: ['./ledger.page.scss'],
  standalone: false,
})
export class LedgerPage implements OnInit {
  clientId = '';
  loading = true;
  transactions: Transaction[] = [];
  categories: AccountingCategory[] = [];
  searchQuery = '';
  tipoFilter = 'all';

  totalIncome = 0;
  totalExpenses = 0;
  netProfit = 0;
  excelModalOpen = false;
  peachtreeModalOpen = false;
  peachtreeTab: 'export' | 'import' = 'export';

  get tenantId(): string {
    return this.auth.tenantId;
  }

  openPeachtree(tab: 'export' | 'import' = 'export'): void {
    this.peachtreeTab = tab;
    this.peachtreeModalOpen = true;
  }

  editingTx: {
    id: string;
    fecha: string;
    descripcion: string;
    monto: number;
    idcategoria: string;
    tipo: string;
  } | null = null;
  savingEdit = false;
  pendingDeleteTx: Transaction | null = null;

  constructor(
    private clientService: ClientService,
    private financeService: FinanceService,
    private auth: AuthService,
    private toast: ToastService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.clientService.selectedClient$.subscribe(c => {
      if (!c?.id) return;
      this.clientId = c.id;
      this.refresh();
    });
  }

  refresh(): void {
    const tenantId = this.auth.tenantId;
    if (!this.clientId || !tenantId) return;
    this.loading = true;
    this.financeService.loadCategories(this.clientId, tenantId).subscribe(cats => (this.categories = cats));
    this.financeService.loadTransactions(this.clientId, tenantId).subscribe(txs => {
      this.loading = false;
      this.transactions = txs;
      this.totalIncome = this.financeService.getTotalIncome(this.clientId);
      this.totalExpenses = this.financeService.getTotalCosts(this.clientId) + this.financeService.getTotalExpenses(this.clientId);
      this.netProfit = this.financeService.getNetProfit(this.clientId);
    });
  }

  get filteredTransactions(): Transaction[] {
    let list = this.transactions;
    if (this.tipoFilter !== 'all') {
      list = list.filter(t => (t.rawTipo || '').toLowerCase() === this.tipoFilter.toLowerCase());
    }
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(t =>
      `${t.title} ${t.category} ${t.rawTipo || ''} ${t.dateIso || ''}`.toLowerCase().includes(q)
    );
  }

  openEdit(t: Transaction): void {
    const cat = this.categories.find(
      c => (t.idcategoria && c.id === t.idcategoria) || c.nombre.toLowerCase() === (t.category || '').toLowerCase()
    );
    this.editingTx = {
      id: t.id,
      fecha: t.dateIso || new Date().toISOString().slice(0, 10),
      descripcion: t.title,
      monto: Number(t.amount),
      idcategoria: cat ? cat.id : (this.categories[0]?.id || ''),
      tipo: t.rawTipo || cat?.tipo || 'Gasto',
    };
  }

  onEditCatChange(): void {
    if (!this.editingTx) return;
    const cat = this.categories.find(c => c.id === this.editingTx?.idcategoria);
    if (cat) this.editingTx.tipo = cat.tipo;
  }

  saveEdit(): void {
    if (!this.editingTx || !this.editingTx.descripcion.trim() || !this.editingTx.idcategoria || this.savingEdit) return;
    this.savingEdit = true;
    this.financeService
      .updateMovement({
        id: this.editingTx.id,
        idcliente: this.clientId,
        idcreador: this.auth.tenantId,
        descripcion: this.editingTx.descripcion.trim(),
        monto: Number(this.editingTx.monto),
        idcategoria: this.editingTx.idcategoria,
        tipo: this.editingTx.tipo,
        fecha: this.editingTx.fecha,
      })
      .subscribe({
        next: resp => {
          this.savingEdit = false;
          if (resp?.ok) {
            this.editingTx = null;
            this.toast.show('Asiento actualizado correctamente.', 'success');
            this.refresh();
          } else {
            this.toast.show(resp?.message || 'No se pudo actualizar el asiento.', 'warning');
          }
        },
        error: () => {
          this.savingEdit = false;
          this.toast.show('Error al actualizar el asiento.', 'danger');
        },
      });
  }

  confirmDelete(): void {
    const tx = this.pendingDeleteTx;
    if (!tx) return;
    this.financeService
      .deleteMovement({ id: tx.id, idcliente: this.clientId, idcreador: this.auth.tenantId })
      .subscribe({
        next: resp => {
          this.pendingDeleteTx = null;
          if (resp?.ok) {
            this.toast.show('Asiento eliminado.', 'success');
            this.refresh();
          }
        },
        error: () => {
          this.pendingDeleteTx = null;
          this.toast.show('Error al eliminar el asiento.', 'danger');
        },
      });
  }

  getIcon(type: TransactionType): string {
    const map: Record<TransactionType, string> = {
      income: 'trending-up',
      cost: 'trending-down',
      expense: 'trending-down',
      asset: 'wallet',
      liability: 'card',
      equity: 'pie-chart',
    };
    return map[type] || 'attach';
  }

  getIconClass(type: TransactionType): string {
    return `tx-${type}`;
  }

  isNegative(t: Transaction): boolean {
    const isOutflow = t.type === 'expense' || t.type === 'cost' || t.type === 'liability';
    return isOutflow ? Number(t.amount) >= 0 : Number(t.amount) < 0;
  }

  absAmount(val: number): number {
    return Math.abs(Number(val) || 0);
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(amount) || 0);
  }

  navigateToEntry(): void {
    this.router.navigate(['/transaction-entry']);
  }
}
