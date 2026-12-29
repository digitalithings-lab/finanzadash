import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { lastValueFrom } from 'rxjs';
import { FinanceService } from '../../../services/finance.service';
import { MonthlyMetric } from '../../../models/transaction.model';
import { environment } from '../../../../environments/environment';
import { AuthService } from 'src/app/services/auth.service';
import { ToastService } from '../../../services/toast.service';

@Component({
  selector: 'app-client-dashboard',
  templateUrl: './client-dashboard.page.html',
  styleUrls: ['./client-dashboard.page.scss'],
  standalone: false,
})
export class ClientDashboardPage implements OnInit, OnDestroy {
  idcliente = localStorage.getItem('fp_id') ?? '';
  idcreador = localStorage.getItem('fp_idasignado') ?? '';
  isLoadingMetrics = true;
  totalIncome = 0;
  totalOutflow = 0;
  netProfit = 0;
  taxEstimate = 0;
  impuestosPendientes = 0;
  cuentasPorCobrar = 0;
  cuentasPorPagar = 0;
  monthlySeries: MonthlyMetric[] = [];
  maxMonthlyValue = 1;
  txCount = 0;
  isUploading = false;
  uploadProgress = '';

  readonly PROCESO_ETAPAS: { key: string; label: string; descripcion: string }[] = [
    { key: 'documentos', label: 'Documentos', descripcion: 'Tu contable está recibiendo tus documentos' },
    { key: 'registro', label: 'Registro', descripcion: 'Tu contable está registrando tus movimientos' },
    { key: 'revision', label: 'Revisión', descripcion: 'Tu contable está revisando el período' },
    { key: 'cierre', label: 'Cierre', descripcion: 'Tu contable está cerrando el período' },
    { key: 'declaracion', label: 'Declaración', descripcion: 'Tu contable está presentando la declaración' },
  ];
  procesoEtapaActual = 'documentos';
  procesoNota: string | null = null;
  procesoActualizado: string | null = null;
  isEvaluatingProcess = false;

  facturas: File[] = [];
  comprobantes: File[] = [];
  otros: File[] = [];
  public data: any[] = [];
  dragOverZone: 'facturas' | 'comprobantes' | 'otros' | null = null;
  fileAiInsights: Record<string, {
    loading: boolean;
    accountType?: string;
    category?: string;
    amount?: number;
    confidence?: string;
    error?: string;
  }> = {};

  getFileKey(file: File): string {
    return `${file.name}_${file.size}_${file.lastModified}`;
  }

  get userName(): string {
    return localStorage.getItem('fp_name') ?? 'Cliente';
  }

  get totalArchivos(): number {
    return this.facturas.length + this.comprobantes.length + this.otros.length;
  }

  constructor(
    private financeService: FinanceService,
    private http: HttpClient,
    private router: Router,
    private toast: ToastService,
    private service: AuthService
  ) {}

  private readonly onVisibilityOrFocus = () => {
    if (document.visibilityState === 'visible') {
      this.cargarProceso();
      this.documentos();
    }
  };

  ngOnInit() {
    this.refreshAll();
    window.addEventListener('focus', this.onVisibilityOrFocus);
    document.addEventListener('visibilitychange', this.onVisibilityOrFocus);
  }

  ngOnDestroy() {
    window.removeEventListener('focus', this.onVisibilityOrFocus);
    document.removeEventListener('visibilitychange', this.onVisibilityOrFocus);
  }

  refreshAll() {
    this.cargarContabilidad();
    this.cargarProceso();
    this.documentos();
  }

  cargarContabilidad() {
    if (!this.idcliente || !this.idcreador) {
      this.isLoadingMetrics = false;
      return;
    }
    this.isLoadingMetrics = true;
    this.financeService.loadTransactions(this.idcliente, this.idcreador).subscribe({
      next: txs => {
        this.isLoadingMetrics = false;
        this.txCount = txs.length;
        this.totalIncome = this.financeService.getTotalIncome(this.idcliente);
        this.totalOutflow = this.financeService.getTotalCosts(this.idcliente) + this.financeService.getTotalExpenses(this.idcliente);
        this.netProfit = this.financeService.getNetProfit(this.idcliente);
        this.taxEstimate = this.netProfit > 0 ? this.netProfit * 0.25 : 0;
        this.monthlySeries = this.financeService.getMonthlySeries(this.idcliente, 8);
        this.maxMonthlyValue = this.monthlySeries.reduce(
          (max, m) => Math.max(max, Math.abs(m.income), Math.abs(m.outflow)),
          1
        );
      },
      error: () => {
        this.isLoadingMetrics = false;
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
          this.cuentasPorCobrar = facturas
            .filter(f => {
              const est = (f.estado || '').toLowerCase();
              return est === 'pendiente' || est === 'vencida';
            })
            .reduce((s, f) => s + Number(f.total || 0), 0);
        }
      });
    this.http
      .post<any>(environment.url + 'getcxp', {
        idcliente: this.idcliente,
        idcreador: this.idcreador
      })
      .subscribe({
        next: resp => {
          const cxp: any[] = resp?.ok && Array.isArray(resp.data) ? resp.data : [];
          this.cuentasPorPagar = cxp
            .filter(p => (p.estado || '').toLowerCase() !== 'pagada')
            .reduce((s, p) => s + Number(p.saldo || 0), 0);
        }
      });
    this.http
      .post<any>(environment.url + 'getdeclaracionesimpuestos', {
        idcliente: this.idcliente,
        idcreador: this.idcreador
      })
      .subscribe({
        next: resp => {
          const decs: any[] = resp?.ok && Array.isArray(resp.data) ? resp.data : [];
          this.impuestosPendientes = decs
            .filter(d => (d.estado || '').toLowerCase() !== 'pagado')
            .reduce((s, d) => s + Math.max(0, Number(d.monto_declarado || 0) - Number(d.monto_pagado || 0)), 0);
        }
      });
  }

  irACuentasPorCobrar() {
    this.router.navigate(['/client/results'], { queryParams: { modal: 'cobrar' } });
  }

  irAObligaciones() {
    this.router.navigate(['/client/obligations']);
  }

  irAMovimientos() {
    this.router.navigate(['/client/movements']);
  }

  irAResultados() {
    this.router.navigate(['/client/results']);
  }

  irADocumentos() {
    this.router.navigate(['/client/documents']);
  }

  barHeight(val: number): number {
    if (!val || this.maxMonthlyValue <= 0) return 4;
    return Math.max(6, Math.round((Math.abs(val) / this.maxMonthlyValue) * 100));
  }

  cargarProceso() {
    if (!this.idcliente) return;
    this.http.post<any>(environment.url + 'proceso/getestado', { idcliente: this.idcliente }).subscribe({
      next: resp => {
        if (resp.ok === true && resp.data) {
          this.procesoEtapaActual = resp.data.etapa || 'documentos';
          this.procesoNota = resp.data.nota || null;
          this.procesoActualizado = resp.data.fecha_actualizacion || null;
        } else {
          this.procesoEtapaActual = 'documentos';
          this.procesoNota = null;
          this.procesoActualizado = null;
        }
      },
      error: () => {
        this.procesoEtapaActual = 'documentos';
      },
    });
  }

  evaluarProcesoConIa(silent = false) {
    if (!this.idcliente) return;
    this.isEvaluatingProcess = true;
    this.http
      .post<any>(environment.url + 'ai/evaluate-process', {
        idcliente: this.idcliente,
        idcreador: this.idcreador,
      })
      .subscribe({
        next: resp => {
          this.isEvaluatingProcess = false;
          if (resp?.ok && resp?.data) {
            this.procesoEtapaActual = resp.data.etapa || 'documentos';
            this.procesoNota = resp.data.nota || null;
            this.procesoActualizado = resp.data.fecha_actualizacion || new Date().toISOString();
            if (!silent) {
              this.toast.show('Estado del proceso actualizado con IA.', 'success');
            }
          } else {
            this.cargarProceso();
          }
        },
        error: () => {
          this.isEvaluatingProcess = false;
          this.cargarProceso();
          if (!silent) {
            this.toast.show('No se pudo evaluar el proceso con IA.', 'warning');
          }
        },
      });
  }

  get procesoEtapaIndex(): number {
    const idx = this.PROCESO_ETAPAS.findIndex(e => e.key === this.procesoEtapaActual);
    return idx >= 0 ? idx : 0;
  }

  onFilesSelected(event: Event, tipo: 'facturas' | 'comprobantes' | 'otros') {
    const input = event.target as HTMLInputElement;
    this.addFiles(input.files, tipo);
    input.value = '';
  }

  onDragOver(event: DragEvent, tipo: 'facturas' | 'comprobantes' | 'otros') {
    event.preventDefault();
    event.stopPropagation();
    this.dragOverZone = tipo;
  }

  onDragLeave(event: DragEvent, tipo: 'facturas' | 'comprobantes' | 'otros') {
    event.preventDefault();
    event.stopPropagation();
    if (this.dragOverZone === tipo) {
      this.dragOverZone = null;
    }
  }

  onFileDrop(event: DragEvent, tipo: 'facturas' | 'comprobantes' | 'otros') {
    event.preventDefault();
    event.stopPropagation();
    this.dragOverZone = null;
    this.addFiles(event.dataTransfer?.files ?? null, tipo);
  }

  private addFiles(fileList: FileList | null, tipo: 'facturas' | 'comprobantes' | 'otros') {
    if (!fileList || fileList.length === 0) return;

    const nuevos = Array.from(fileList).filter(f => {
      const ext = f.name.split('.').pop()?.toLowerCase() || '';
      const extPermitida = ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'xlsx', 'xls', 'csv', 'doc', 'docx'].includes(ext);
      const tamano = f.size <= 15 * 1024 * 1024;
      return extPermitida && tamano;
    });

    if (nuevos.length < fileList.length) {
      this.toast.show('Algunos archivos fueron omitidos (PDF, imágenes, Excel o Word hasta 15 MB).', 'warning');
    }

    if (tipo === 'facturas') this.facturas = [...this.facturas, ...nuevos];
    if (tipo === 'comprobantes') this.comprobantes = [...this.comprobantes, ...nuevos];
    if (tipo === 'otros') this.otros = [...this.otros, ...nuevos];

    for (const file of nuevos) {
      if (file.type.startsWith('image/')) {
        this.preAnalyzeSelectedFile(file);
      }
    }
  }

  private async preAnalyzeSelectedFile(file: File) {
    const key = this.getFileKey(file);
    this.fileAiInsights[key] = { loading: true };
    try {
      const imageBase64 = await this.compressImageToDataUrl(file);
      const resp = await lastValueFrom(
        this.http.post<any>(environment.url + 'ai/classify', {
          mode: 'document',
          fileName: file.name,
          isImage: true,
          imageBase64,
          categories: [],
          clientName: this.userName
        })
      );
      if (resp?.ok && resp?.data) {
        this.fileAiInsights[key] = {
          loading: false,
          accountType: resp.data.accountType,
          category: resp.data.suggestedCategoryName,
          amount: Number(resp.data.amount) || 0,
          confidence: resp.data.confidence
        };
      } else {
        this.fileAiInsights[key] = { loading: false };
      }
    } catch {
      this.fileAiInsights[key] = { loading: false };
    }
  }

  private compressImageToDataUrl(file: File, maxDimension = 1024, quality = 0.72): Promise<string> {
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

  removeFile(tipo: 'facturas' | 'comprobantes' | 'otros', index: number) {
    if (tipo === 'facturas') this.facturas.splice(index, 1);
    if (tipo === 'comprobantes') this.comprobantes.splice(index, 1);
    if (tipo === 'otros') this.otros.splice(index, 1);
  }

  async enviarArchivos() {
    if (this.totalArchivos === 0 || this.isUploading) return;

    const idcliente = localStorage.getItem('fp_id') ?? '';
    const idencargado = localStorage.getItem('fp_idasignado') ?? '';

    const archivos = [...this.facturas, ...this.comprobantes, ...this.otros];

    this.isUploading = true;
    this.uploadProgress = `Subiendo 1 de ${archivos.length}...`;

    let exitosos = 0;
    let errores = 0;

    for (let i = 0; i < archivos.length; i++) {
      const file = archivos[i];
      const formData = new FormData();
      formData.append('archivo', file);
      formData.append('idcliente', idcliente);
      formData.append('idencargado', idencargado);

      this.uploadProgress = `Subiendo ${i + 1} de ${archivos.length}...`;

      try {
        await lastValueFrom(this.http.post<any>(environment.url + 'subirarchivo', formData));
        exitosos++;
      } catch (err) {
        console.error('Error subiendo:', file.name, err);
        errores++;
      }
    }

    this.isUploading = false;
    this.uploadProgress = '';
    this.facturas = [];
    this.comprobantes = [];
    this.otros = [];

    this.toast.show(
      errores === 0
        ? `${exitosos} archivos subidos correctamente`
        : `${exitosos} OK, ${errores} fallaron`,
      errores === 0 ? 'success' : 'warning'
    );

    this.documentos();
    this.evaluarProcesoConIa(true);
  }

  getFileIcon(file: File): string {
    if (file.type === 'application/pdf') return 'document-text';
    if (file.type.startsWith('image/')) return 'image';
    return 'attach';
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(amount) || 0);
  }

  logout() {
    this.service.logout();
    this.router.navigate(['/login']);
  }

  documentos() {
    const data = { iduser: localStorage.getItem('fp_id') };
    this.service.archivos(data).subscribe({
      next: resp => {
        this.data = resp.ok === true ? resp.data : [];
      },
      error: () => {
        this.data = [];
      },
    });
  }

  getStatusLabel(status: number): string {
    if (status === 1) return 'Pendiente a revisión';
    if (status === 2) return 'En revisión';
    if (status === 3) return 'Procesado';
    return 'Desconocido';
  }

  getStatusColor(status: number): string {
    if (status === 1) return '#F59E0B';
    if (status === 2) return '#3B82F6';
    if (status === 3) return '#10B981';
    return '#94A3B8';
  }

  getStatusIcon(status: number): string {
    if (status === 1) return 'time';
    if (status === 2) return 'eye';
    if (status === 3) return 'checkmark-circle';
    return 'help-circle';
  }
}
