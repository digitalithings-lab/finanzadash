import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../../../services/auth.service';
import { ClientService } from '../../../../services/client.service';
import { FinanceService } from '../../../../services/finance.service';
import { ToastService } from '../../../../services/toast.service';
import { environment } from '../../../../../environments/environment';

@Component({
  selector: 'app-reports',
  templateUrl: './reports.page.html',
  styleUrls: ['./reports.page.scss'],
  standalone: false,
})
export class ReportsPage implements OnInit {
  clientId = '';
  clientName = '';
  totalIncome = 0;
  totalCosts = 0;
  totalExpenses = 0;
  netProfit = 0;
  cajaYBancos = 0;
  cuentasPorCobrar = 0;
  cuentasPorPagar = 0;
  impuestosPorPagar = 0;
  activosFijos = 0;
  activosRegistrados = 0;
  pasivosRegistrados = 0;
  facturasPagadas = 0;
  totalAssets = 0;
  totalLiabilities = 0;
  totalEquity = 0;

  activeModal: 'resultados' | 'balance' | 'flujo' | null = null;
  downloadingKey: string | null = null;
  peachtreeModalOpen = false;
  reportDates = {
    fecha_inicio: new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0],
    fecha_fin: new Date().toISOString().split('T')[0],
  };

  get tenantId(): string {
    return this.auth.tenantId;
  }

  constructor(
    private clientService: ClientService,
    private financeService: FinanceService,
    private auth: AuthService,
    private http: HttpClient,
    private toast: ToastService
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
    const idcreador = this.auth.tenantId;
    if (!this.clientId || !idcreador) return;

    this.financeService.loadTransactions(this.clientId, idcreador).subscribe(() => {
      this.totalIncome = this.financeService.getTotalIncome(this.clientId);
      this.totalCosts = this.financeService.getTotalCosts(this.clientId);
      this.totalExpenses = this.financeService.getTotalExpenses(this.clientId);
      this.netProfit = this.financeService.getNetProfit(this.clientId);
      this.activosRegistrados = this.financeService.getTotalAssets(this.clientId);
      this.pasivosRegistrados = this.financeService.getTotalLiabilities(this.clientId);
      this.recalcBalance();
    });

    const payload = { idcliente: this.clientId, idcreador };
    this.http.post<any>(environment.url + 'getfacturas', payload).subscribe(resp => {
      const list: any[] = resp?.ok && Array.isArray(resp.data) ? resp.data : [];
      this.cuentasPorCobrar = list
        .filter(f => ['pendiente', 'vencida'].includes((f.estado || '').toLowerCase()))
        .reduce((s, f) => s + Number(f.total || 0), 0);
      this.facturasPagadas = list
        .filter(f => (f.estado || '').toLowerCase() === 'pagada')
        .reduce((s, f) => s + Number(f.total || 0), 0);
      this.recalcBalance();
    });

    this.http.post<any>(environment.url + 'getcxp', payload).subscribe(resp => {
      const list: any[] = resp?.ok && Array.isArray(resp.data) ? resp.data : [];
      this.cuentasPorPagar = list
        .filter(p => (p.estado || '').toLowerCase() !== 'pagada')
        .reduce((s, p) => s + Number(p.saldo || 0), 0);
      this.recalcBalance();
    });

    this.http.post<any>(environment.url + 'getactivosfijos', payload).subscribe(resp => {
      const list: any[] = resp?.ok && Array.isArray(resp.data) ? resp.data : [];
      this.activosFijos = list.reduce((s, a) => s + Number(a.valor_libros || 0), 0);
      this.recalcBalance();
    });

    this.http.post<any>(environment.url + 'getdeclaracionesimpuestos', payload).subscribe(resp => {
      const list: any[] = resp?.ok && Array.isArray(resp.data) ? resp.data : [];
      this.impuestosPorPagar = list
        .filter(d => (d.estado || '').toLowerCase() !== 'pagado')
        .reduce((s, d) => s + Math.max(0, Number(d.monto_declarado || 0) - Number(d.monto_pagado || 0)), 0);
      this.recalcBalance();
    });
  }

  private recalcBalance(): void {
    this.cajaYBancos = this.netProfit + this.facturasPagadas;
    this.totalAssets = this.cajaYBancos + this.cuentasPorCobrar + this.activosRegistrados + this.activosFijos;
    this.totalLiabilities = this.pasivosRegistrados + this.cuentasPorPagar + this.impuestosPorPagar;
    this.totalEquity = this.totalAssets - this.totalLiabilities;
  }

  downloadReport(tipo: 'balance' | 'estadoresultados' | 'flujocaja' | 'facturas', formato: 'pdf' | 'excel'): void {
    if (this.downloadingKey || !this.clientId) return;
    this.downloadingKey = `${tipo}_${formato}`;
    const ext = formato === 'pdf' ? 'pdf' : 'xlsx';
    this.http
      .post(
        environment.url + `export/${tipo}/${formato}`,
        {
          idcliente: this.clientId,
          idcreador: this.auth.tenantId,
          fecha_inicio: this.reportDates.fecha_inicio,
          fecha_fin: this.reportDates.fecha_fin,
        },
        { responseType: 'blob' }
      )
      .subscribe({
        next: (blob: Blob) => {
          this.downloadingKey = null;
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `NOX_${tipo}_${this.clientId}.${ext}`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          this.toast.show('Reporte oficial descargado.', 'success');
        },
        error: () => {
          this.downloadingKey = null;
          this.toast.show('No se pudo generar el reporte.', 'danger');
        },
      });
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(amount) || 0);
  }

  formatPercent(value: number): string {
    return value.toFixed(1) + '%';
  }

  get marginUtilidad(): number {
    return this.totalIncome > 0 ? (this.netProfit / this.totalIncome) * 100 : 0;
  }

  get ratioGastos(): number {
    return this.totalIncome > 0 ? ((this.totalCosts + this.totalExpenses) / this.totalIncome) * 100 : 0;
  }

  get modalTitle(): string {
    switch (this.activeModal) {
      case 'resultados': return 'Estado de Resultados';
      case 'balance': return 'Balance General';
      case 'flujo': return 'Flujo de Efectivo';
      default: return '';
    }
  }

  openModal(id: 'resultados' | 'balance' | 'flujo'): void {
    this.activeModal = id;
  }

  closeModal(): void {
    this.activeModal = null;
  }
}
