import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Transaction, TransactionType } from '../../../../models/transaction.model';
import { AuthService } from '../../../../services/auth.service';
import { ClientService } from '../../../../services/client.service';
import { FinanceService } from '../../../../services/finance.service';
import { ToastService } from '../../../../services/toast.service';
import { environment } from '../../../../../environments/environment';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.page.html',
  styleUrls: ['./dashboard.page.scss'],
  standalone: false,
})
export class DashboardPage implements OnInit {
  clientId = '';
  clientName = '';
  loading = true;
  transactions: Transaction[] = [];
  netProfit = 0;
  totalIncome = 0;
  totalCosts = 0;
  totalExpenses = 0;
  excelModalOpen = false;

  readonly ETAPAS = [
    { key: 'documentos', label: 'Documentos' },
    { key: 'registro', label: 'Registro' },
    { key: 'revision', label: 'Revisión' },
    { key: 'cierre', label: 'Cierre' },
    { key: 'declaracion', label: 'Declaración' },
  ];
  etapaActual = 'documentos';
  notaProceso = '';
  savingProcess = false;
  evaluatingAi = false;

  constructor(
    private clientService: ClientService,
    private financeService: FinanceService,
    private auth: AuthService,
    private http: HttpClient,
    private toast: ToastService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.clientService.selectedClient$.subscribe(c => {
      if (!c?.id) return;
      this.clientId = c.id;
      this.clientName = c.name;
      this.refresh();
    });
  }

  refresh(): void {
    const tenantId = this.auth.tenantId;
    if (!this.clientId || !tenantId) return;
    this.loading = true;
    this.financeService.loadTransactions(this.clientId, tenantId).subscribe(txs => {
      this.loading = false;
      this.transactions = txs;
      this.totalIncome = this.financeService.getTotalIncome(this.clientId);
      this.totalCosts = this.financeService.getTotalCosts(this.clientId);
      this.totalExpenses = this.financeService.getTotalExpenses(this.clientId);
      this.netProfit = this.financeService.getNetProfit(this.clientId);
    });
    this.loadProcess();
  }

  loadProcess(): void {
    if (!this.clientId) return;
    this.http.post<any>(environment.url + 'proceso/getestado', { idcliente: this.clientId }).subscribe({
      next: resp => {
        if (resp?.ok && resp.data) {
          this.etapaActual = resp.data.etapa || 'documentos';
          this.notaProceso = resp.data.nota || '';
        }
      },
    });
  }

  saveProcess(): void {
    if (!this.clientId || !this.auth.tenantId || this.savingProcess) return;
    this.savingProcess = true;
    this.http
      .post<any>(environment.url + 'proceso/estado', {
        idcliente: this.clientId,
        idcreador: this.auth.tenantId,
        etapa: this.etapaActual,
        nota: this.notaProceso.trim() || null,
      })
      .subscribe({
        next: resp => {
          this.savingProcess = false;
          if (resp?.ok) {
            this.toast.show('Etapa contable actualizada y sincronizada con el cliente.', 'success');
          } else {
            this.toast.show('No se pudo actualizar la etapa.', 'warning');
          }
        },
        error: () => {
          this.savingProcess = false;
          this.toast.show('Error al guardar el estado contable.', 'danger');
        },
      });
  }

  evaluateWithAi(): void {
    if (!this.clientId || !this.auth.tenantId || this.evaluatingAi) return;
    this.evaluatingAi = true;
    this.http
      .post<any>(environment.url + 'ai/evaluate-process', {
        idcliente: this.clientId,
        idcreador: this.auth.tenantId,
      })
      .subscribe({
        next: resp => {
          this.evaluatingAi = false;
          if (resp?.ok && resp.data) {
            this.etapaActual = resp.data.etapa || this.etapaActual;
            this.notaProceso = resp.data.nota || '';
            this.toast.show('Etapa evaluada automáticamente con IA.', 'success');
          }
        },
        error: () => {
          this.evaluatingAi = false;
          this.toast.show('No se pudo evaluar con IA.', 'warning');
        },
      });
  }

  get marginPercent(): number {
    return this.totalIncome > 0 ? (this.netProfit / this.totalIncome) * 100 : 0;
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
