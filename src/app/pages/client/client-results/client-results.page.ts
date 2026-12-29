import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { FinanceService } from '../../../services/finance.service';
import { CategoryBreakdown } from '../../../models/transaction.model';
import { ToastService } from '../../../services/toast.service';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-client-results',
  templateUrl: './client-results.page.html',
  styleUrls: ['./client-results.page.scss'],
  standalone: false,
})
export class ClientResultsPage implements OnInit {
  idcliente = localStorage.getItem('fp_id') ?? '';
  idcreador = localStorage.getItem('fp_idasignado') ?? '';
  totalIncome = 0;
  totalCosts = 0;
  grossProfit = 0;
  totalExpenses = 0;
  netProfit = 0;
  cajaYBancos = 0;
  cuentasPorCobrar = 0;
  cuentasPorPagar = 0;
  impuestosPorPagar = 0;
  activosRegistrados = 0;
  pasivosRegistrados = 0;
  activosFijos = 0;
  totalAssets = 0;
  totalLiabilities = 0;
  totalEquity = 0;
  topIncomes: CategoryBreakdown[] = [];
  topExpenses: CategoryBreakdown[] = [];
  facturas: any[] = [];
  facturasPagadas = 0;
  activeModal: 'resultados' | 'balance' | 'flujo' | 'cobrar' | null = null;
  pendingDeleteInvoice: any = null;
  activePreset: 'mes' | 'trimestre' | 'anio' | null = 'anio';
  isAnalyzingResults = false;
  isScanningInvoice = false;
  isSavingInvoice = false;
  downloadingKey: string | null = null;
  peachtreeModalOpen = false;
  editingInvoiceId: string | null = null;
  reportDates = {
    fecha_inicio: new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0],
    fecha_fin: new Date().toISOString().split('T')[0]
  };
  newInvoice = {
    cliente_final: '',
    concepto: '',
    fecha_emision: new Date().toISOString().split('T')[0],
    fecha_vencimiento: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
    subtotal: 0,
    iva_porcentaje: 0
  };
  aiResultsAnalysis: {
    resumen: string;
    estado: 'saludable' | 'atencion' | 'critico';
    recomendaciones: string[];
  } | null = null;

  constructor(
    private financeService: FinanceService,
    private http: HttpClient,
    private toast: ToastService,
    private route: ActivatedRoute
  ) {}

  ngOnInit() {
    this.cargarContabilidad();
    this.route.queryParams.subscribe(params => {
      if (params['modal'] === 'cobrar') {
        this.activeModal = 'cobrar';
      }
    });
  }

  cargarContabilidad() {
    if (!this.idcliente || !this.idcreador) return;
    this.financeService.loadTransactions(this.idcliente, this.idcreador).subscribe({
      next: () => {
        this.totalIncome = this.financeService.getTotalIncome(this.idcliente);
        this.totalCosts = this.financeService.getTotalCosts(this.idcliente);
        this.grossProfit = this.financeService.getGrossProfit(this.idcliente);
        this.totalExpenses = this.financeService.getTotalExpenses(this.idcliente);
        this.netProfit = this.financeService.getNetProfit(this.idcliente);
        this.activosRegistrados = this.financeService.getTotalAssets(this.idcliente);
        this.pasivosRegistrados = this.financeService.getTotalLiabilities(this.idcliente);
        this.topIncomes = this.financeService.getTopCategories(this.idcliente, 'income', 5);
        this.topExpenses = this.financeService.getTopCategories(this.idcliente, 'outflow', 5);
        this.recalcularBalance();
      },
      error: () => {
        this.recalcularBalance();
      }
    });

    this.http
      .post<any>(environment.url + 'getfacturas', {
        idcliente: this.idcliente,
        idcreador: this.idcreador
      })
      .subscribe({
        next: resp => {
          const facturas: any[] = resp?.ok && Array.isArray(resp.data) ? resp.data : [];
          this.facturas = facturas;
          this.cuentasPorCobrar = facturas
            .filter(f => {
              const est = (f.estado || '').toLowerCase();
              return est === 'pendiente' || est === 'vencida';
            })
            .reduce((s, f) => s + Number(f.total || 0), 0);
          this.facturasPagadas = facturas
            .filter(f => (f.estado || '').toLowerCase() === 'pagada')
            .reduce((s, f) => s + Number(f.total || 0), 0);
          this.recalcularBalance();
        },
        error: () => {
          this.recalcularBalance();
        }
      });

    this.http.post<any>(environment.url + 'getcxp', { idcliente: this.idcliente, idcreador: this.idcreador }).subscribe({
      next: resp => {
        const rows: any[] = resp?.ok && Array.isArray(resp.data) ? resp.data : [];
        this.cuentasPorPagar = rows
          .filter(p => (p.estado || '').toLowerCase() !== 'pagada')
          .reduce((s, p) => s + Number(p.saldo || 0), 0);
        this.recalcularBalance();
      }
    });

    this.http.post<any>(environment.url + 'getactivosfijos', { idcliente: this.idcliente, idcreador: this.idcreador }).subscribe({
      next: resp => {
        const rows: any[] = resp?.ok && Array.isArray(resp.data) ? resp.data : [];
        this.activosFijos = rows.reduce((s, a) => s + Number(a.valor_libros || 0), 0);
        this.recalcularBalance();
      }
    });

    this.http.post<any>(environment.url + 'getdeclaracionesimpuestos', { idcliente: this.idcliente, idcreador: this.idcreador }).subscribe({
      next: resp => {
        const rows: any[] = resp?.ok && Array.isArray(resp.data) ? resp.data : [];
        this.impuestosPorPagar = rows
          .filter(d => (d.estado || '').toLowerCase() !== 'pagado')
          .reduce((s, d) => s + Math.max(0, Number(d.monto_declarado || 0) - Number(d.monto_pagado || 0)), 0);
        this.recalcularBalance();
      }
    });

    this.analizarResultadosConIa();
  }

  private recalcularBalance() {
    this.cajaYBancos = this.netProfit + this.facturasPagadas;
    this.pasivosRegistrados = this.financeService.getTotalLiabilities(this.idcliente);
    this.totalAssets = this.cajaYBancos + this.cuentasPorCobrar + this.activosRegistrados + this.activosFijos;
    this.totalLiabilities = this.pasivosRegistrados + this.cuentasPorPagar + this.impuestosPorPagar;
    this.totalEquity = this.totalAssets - this.totalLiabilities;
  }

  setDatePreset(preset: 'mes' | 'trimestre' | 'anio') {
    this.activePreset = preset;
    const now = new Date();
    const fin = now.toISOString().split('T')[0];
    let ini: Date;
    if (preset === 'mes') {
      ini = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (preset === 'trimestre') {
      ini = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    } else {
      ini = new Date(now.getFullYear(), 0, 1);
    }
    this.reportDates = { fecha_inicio: ini.toISOString().split('T')[0], fecha_fin: fin };
  }

  descargarReporte(tipo: 'estadoresultados' | 'balance' | 'flujocaja' | 'facturas', formato: 'pdf' | 'excel') {
    const key = `${tipo}_${formato}`;
    if (this.downloadingKey) return;
    this.downloadingKey = key;
    const ext = formato === 'pdf' ? 'pdf' : 'xlsx';
    const payload = {
      idcliente: this.idcliente,
      idcreador: this.idcreador,
      fecha_inicio: this.reportDates.fecha_inicio,
      fecha_fin: this.reportDates.fecha_fin
    };
    this.http.post(environment.url + `export/${tipo}/${formato}`, payload, { responseType: 'blob' }).subscribe({
      next: (blob: Blob) => {
        this.downloadingKey = null;
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `NOX_${tipo}_${this.reportDates.fecha_fin}.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        this.toast.show('Reporte descargado correctamente.', 'success');
      },
      error: () => {
        this.downloadingKey = null;
        this.toast.show('No se pudo generar el reporte.', 'danger');
      }
    });
  }

  analizarResultadosConIa() {
    if (!this.idcliente) return;
    this.isAnalyzingResults = true;
    this.http
      .post<any>(environment.url + 'ai/client-assistant', {
        idcliente: this.idcliente,
        mode: 'results-analysis'
      })
      .subscribe({
        next: resp => {
          this.isAnalyzingResults = false;
          if (resp?.ok && resp?.data) {
            this.aiResultsAnalysis = {
              resumen: resp.data.resumen || '',
              estado: resp.data.estado || 'atencion',
              recomendaciones: Array.isArray(resp.data.recomendaciones)
                ? resp.data.recomendaciones
                : []
            };
          }
        },
        error: () => {
          this.isAnalyzingResults = false;
        }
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
      case 'cobrar': return 'Cuentas por Cobrar';
      default: return '';
    }
  }

  openModal(id: 'resultados' | 'balance' | 'flujo' | 'cobrar') {
    this.activeModal = id;
  }

  async onInvoiceImageSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !file.type.startsWith('image/')) {
      this.toast.show('Selecciona una imagen válida (JPG o PNG).', 'warning');
      return;
    }

    this.isScanningInvoice = true;
    try {
      const imageBase64 = await this.compressImageToDataUrl(file);
      this.http
        .post<any>(environment.url + 'ai/classify', {
          mode: 'invoice',
          imageBase64,
          categories: [],
          clientName: localStorage.getItem('fp_name') || 'Cliente'
        })
        .subscribe({
          next: resp => {
            this.isScanningInvoice = false;
            if (resp?.ok && resp?.data) {
              const d = resp.data;
              if (d.cliente_final) this.newInvoice.cliente_final = d.cliente_final;
              if (d.concepto) this.newInvoice.concepto = d.concepto;
              if (d.fecha_emision) this.newInvoice.fecha_emision = d.fecha_emision;
              if (d.fecha_vencimiento) this.newInvoice.fecha_vencimiento = d.fecha_vencimiento;
              if (Number(d.subtotal) > 0) this.newInvoice.subtotal = Number(d.subtotal);
              if (Number(d.iva_porcentaje) >= 0) this.newInvoice.iva_porcentaje = Number(d.iva_porcentaje);
              this.toast.show('Datos extraídos con IA. Revisa y guarda.', 'success');
            } else {
              this.toast.show(resp?.error || 'No se pudo leer la factura con IA.', 'warning');
            }
          },
          error: () => {
            this.isScanningInvoice = false;
            this.toast.show('Error al analizar la factura con IA.', 'danger');
          }
        });
    } catch {
      this.isScanningInvoice = false;
      this.toast.show('No se pudo procesar la imagen.', 'danger');
    }
  }

  editarFactura(f: any) {
    this.editingInvoiceId = String(f.id);
    this.newInvoice = {
      cliente_final: f.cliente_final || '',
      concepto: f.concepto || '',
      fecha_emision: (f.fecha_emision || '').slice(0, 10),
      fecha_vencimiento: (f.fecha_vencimiento || '').slice(0, 10),
      subtotal: Number(f.subtotal) || 0,
      iva_porcentaje: Number(f.iva_porcentaje) || 0
    };
  }

  cancelarEdicionFactura() {
    this.editingInvoiceId = null;
    this.newInvoice = {
      cliente_final: '',
      concepto: '',
      fecha_emision: new Date().toISOString().split('T')[0],
      fecha_vencimiento: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
      subtotal: 0,
      iva_porcentaje: 0
    };
  }

  crearCuentaPorCobrar() {
    if (!this.idcliente || !this.idcreador) return;
    if (!this.newInvoice.cliente_final.trim() || !this.newInvoice.concepto.trim() || Number(this.newInvoice.subtotal) <= 0) {
      this.toast.show('Completa cliente, concepto y subtotal mayor a 0.', 'warning');
      return;
    }

    this.isSavingInvoice = true;
    const isEdit = !!this.editingInvoiceId;
    const endpoint = isEdit ? 'facturas/actualizar' : 'facturas';
    const payload = isEdit
      ? { id: this.editingInvoiceId, ...this.newInvoice, estado: 'Pendiente' }
      : { idcliente: this.idcliente, idcreador: this.idcreador, ...this.newInvoice };

    this.http
      .post<any>(environment.url + endpoint, payload)
      .subscribe({
        next: resp => {
          this.isSavingInvoice = false;
          if (resp?.ok) {
            this.toast.show(isEdit ? 'Factura actualizada.' : 'Cuenta por cobrar registrada.', 'success');
            this.cancelarEdicionFactura();
            this.cargarContabilidad();
          } else {
            this.toast.show(resp?.message || 'No se pudo guardar la factura.', 'warning');
          }
        },
        error: () => {
          this.isSavingInvoice = false;
          this.toast.show('Error al guardar la cuenta por cobrar.', 'danger');
        }
      });
  }

  descargarFacturaPDF(f: any) {
    if (!f?.id) return;
    this.http.post(environment.url + 'facturas/pdf', { id: f.id }, { responseType: 'blob' }).subscribe({
      next: (blob: Blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `factura_${f.id}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      },
      error: () => this.toast.show('No se pudo descargar el PDF de la factura.', 'danger')
    });
  }

  solicitarEliminarFactura(f: any) {
    this.pendingDeleteInvoice = f;
  }

  confirmarEliminarFactura() {
    const f = this.pendingDeleteInvoice;
    if (!f?.id) {
      this.pendingDeleteInvoice = null;
      return;
    }
    this.http.post<any>(environment.url + 'facturas/eliminar', { id: f.id }).subscribe({
      next: resp => {
        this.pendingDeleteInvoice = null;
        if (resp?.ok) {
          this.toast.show('Factura eliminada.', 'success');
          this.cargarContabilidad();
        }
      },
      error: () => {
        this.pendingDeleteInvoice = null;
        this.toast.show('No se pudo eliminar la factura.', 'danger');
      }
    });
  }

  marcarFacturaCobrada(f: any) {
    if (!f?.id) return;
    this.http
      .post<any>(environment.url + 'facturas/marcarpagada', {
        id: f.id,
        fecha_pago: new Date().toISOString().split('T')[0]
      })
      .subscribe({
        next: resp => {
          if (resp?.ok) {
            this.toast.show('Factura marcada como cobrada.', 'success');
            this.cargarContabilidad();
          }
        },
        error: () => {
          this.toast.show('No se pudo actualizar la factura.', 'danger');
        }
      });
  }

  private compressImageToDataUrl(file: Blob, maxDimension = 1024, quality = 0.72): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Imagen inválida.'));
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDimension || height > maxDimension) {
            const ratio = Math.min(maxDimension / width, maxDimension / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(String(reader.result));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          let dataUrl = canvas.toDataURL('image/jpeg', quality);
          if (dataUrl.length > 1_200_000) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.5);
          }
          resolve(dataUrl);
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  closeModal() {
    this.activeModal = null;
  }
}
