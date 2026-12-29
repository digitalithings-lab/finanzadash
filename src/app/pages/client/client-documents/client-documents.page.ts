import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { lastValueFrom } from 'rxjs';
import * as XLSX from 'xlsx';
import { AuthService } from 'src/app/services/auth.service';
import { ToastService } from 'src/app/services/toast.service';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-client-documents',
  templateUrl: './client-documents.page.html',
  styleUrls: ['./client-documents.page.scss'],
  standalone: false,
})
export class ClientDocumentsPage implements OnInit, OnDestroy {
  public data: any[] = [];
  public cargando = true;
  public isUploading = false;
  public isDraggingOver = false;
  public searchQuery = '';
  public statusFilter: 'all' | '1' | '2' | '3' = 'all';
  public editingDoc: { id: string; nombre: string; status: number } | null = null;
  public pendingDeleteDoc: any = null;
  public isSavingDoc = false;
  public analyzingDocId: string | null = null;
  public previewingDocId: string | null = null;
  public previewDoc: {
    name: string;
    kind: 'image' | 'pdf' | 'other';
    rawUrl: string;
    safeUrl: SafeResourceUrl;
    doc: any;
  } | null = null;
  public aiDocInsight: {
    fileName: string;
    accountType: string;
    category: string;
    amount: number;
    amountLabel?: string;
    description: string;
    reasoning: string;
    breakdown?: { label: string; value: string }[];
  } | null = null;

  constructor(
    private service: AuthService,
    private http: HttpClient,
    private toast: ToastService,
    private sanitizer: DomSanitizer
  ) {}

  ngOnInit(): void {
    this.documentos();
  }

  ngOnDestroy(): void {
    this.closePreview();
  }

  get totalDocs(): number { return this.data.length; }
  get pendingDocs(): number { return this.data.filter(d => Number(d.status || 1) === 1).length; }
  get reviewDocs(): number { return this.data.filter(d => Number(d.status || 1) === 2).length; }
  get processedDocs(): number { return this.data.filter(d => Number(d.status || 1) === 3).length; }

  get filteredDocs(): any[] {
    let list = this.data ?? [];
    if (this.statusFilter !== 'all') {
      list = list.filter(d => String(d.status || 1) === this.statusFilter);
    }
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(d => (d.nombre ?? '').toLowerCase().includes(q));
  }

  getStatusLabel(status: any): string {
    const n = Number(status || 1);
    if (n === 3) return 'Procesado';
    if (n === 2) return 'En revisión';
    return 'Pendiente';
  }

  getStatusClass(status: any): string {
    const n = Number(status || 1);
    if (n === 3) return 'badge-success';
    if (n === 2) return 'badge-primary';
    return 'badge-warning';
  }

  canPreview(doc: any): boolean {
    const ext = String(doc?.nombre || '').split('.').pop()?.toLowerCase() || '';
    return ['pdf', 'jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext);
  }

  async verVistaPrevia(doc: any) {
    const key = String(doc?.id || doc?.nombre);
    this.previewingDocId = key;
    try {
      const blob = await lastValueFrom(this.service.descargararchivo({ ruta: doc.ruta }));
      this.closePreview();
      const name = String(doc?.nombre || 'documento');
      const ext = name.split('.').pop()?.toLowerCase() || '';
      const isImg = (blob?.type && blob.type.startsWith('image/')) || ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext);
      const isPdf = blob?.type === 'application/pdf' || ext === 'pdf';
      const rawUrl = window.URL.createObjectURL(blob);
      this.previewDoc = {
        name,
        kind: isImg ? 'image' : isPdf ? 'pdf' : 'other',
        rawUrl,
        safeUrl: this.sanitizer.bypassSecurityTrustResourceUrl(rawUrl),
        doc
      };
    } catch {
      this.toast.show('No se pudo cargar la vista previa del documento.', 'danger');
    } finally {
      this.previewingDocId = null;
    }
  }

  closePreview() {
    if (this.previewDoc?.rawUrl) {
      window.URL.revokeObjectURL(this.previewDoc.rawUrl);
    }
    this.previewDoc = null;
  }

  openEditDoc(doc: any) {
    this.editingDoc = {
      id: String(doc.id),
      nombre: doc.nombre || '',
      status: Number(doc.status || 1)
    };
  }

  saveEditDoc() {
    if (!this.editingDoc || !this.editingDoc.nombre.trim() || this.isSavingDoc) return;
    this.isSavingDoc = true;
    const idcliente = localStorage.getItem('fp_id') ?? '';
    this.http.post<any>(environment.url + 'updatedocumento', {
      id: this.editingDoc.id,
      idcliente,
      nombre: this.editingDoc.nombre.trim(),
      status: this.editingDoc.status
    }).subscribe({
      next: resp => {
        this.isSavingDoc = false;
        if (resp?.ok) {
          this.editingDoc = null;
          this.toast.show('Documento actualizado.', 'success');
          this.documentos();
        } else {
          this.toast.show('No se pudo actualizar el documento.', 'warning');
        }
      },
      error: () => {
        this.isSavingDoc = false;
        this.toast.show('Error al actualizar el documento.', 'danger');
      }
    });
  }

  solicitarEliminarDoc(doc: any) {
    this.pendingDeleteDoc = doc;
  }

  confirmarEliminarDoc() {
    const doc = this.pendingDeleteDoc;
    if (!doc) return;
    const idcliente = localStorage.getItem('fp_id') ?? '';
    this.http.post<any>(environment.url + 'deletedocumento', { id: doc.id, idcliente }).subscribe({
      next: resp => {
        this.pendingDeleteDoc = null;
        if (resp?.ok) {
          this.data = this.data.filter(d => String(d.id) !== String(doc.id));
          this.toast.show('Documento eliminado.', 'success');
        }
      },
      error: () => {
        this.pendingDeleteDoc = null;
        this.toast.show('No se pudo eliminar el documento.', 'danger');
      }
    });
  }

  getIcono(nombre: string): string {
    const ext = nombre?.split('.').pop()?.toLowerCase();
    if (ext === 'pdf') return 'document-text';
    if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext!)) return 'image';
    if (['xls', 'xlsx', 'csv'].includes(ext!)) return 'grid';
    if (['doc', 'docx'].includes(ext!)) return 'document';
    return 'attach';
  }

  getColor(nombre: string): string {
    const ext = nombre?.split('.').pop()?.toLowerCase();
    if (ext === 'pdf') return '#EF4444';
    if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext!)) return '#4F9D93';
    if (['xls', 'xlsx', 'csv'].includes(ext!)) return '#10B981';
    if (['doc', 'docx'].includes(ext!)) return '#3B82F6';
    return '#64748B';
  }

  descargar(doc: any) {
    const data = { ruta: doc.ruta };
    this.service.descargararchivo(data).subscribe({
      next: (blob: Blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = doc.nombre || 'documento.pdf';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      },
      error: err => {
        console.error(err);
        this.toast.show('No se pudo descargar el archivo.', 'danger');
      },
    });
  }

  async onUploadSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    await this.uploadFiles(input.files);
    input.value = '';
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDraggingOver = true;
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDraggingOver = false;
  }

  async onFileDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDraggingOver = false;
    await this.uploadFiles(event.dataTransfer?.files ?? null);
  }

  private async uploadFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList).filter(f => {
      const ext = f.name.split('.').pop()?.toLowerCase() || '';
      const extPermitida = ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'xlsx', 'xls', 'csv', 'doc', 'docx'].includes(ext);
      const tamano = f.size <= 15 * 1024 * 1024;
      return extPermitida && tamano;
    });

    if (files.length === 0) {
      this.toast.show('Se permiten archivos PDF, imágenes, Excel o Word de hasta 15 MB.', 'warning');
      return;
    }

    const idcliente = localStorage.getItem('fp_id') ?? '';
    const idencargado = localStorage.getItem('fp_idasignado') ?? '';
    this.isUploading = true;

    let ok = 0;
    let fail = 0;
    for (const file of files) {
      const formData = new FormData();
      formData.append('archivo', file);
      formData.append('idcliente', idcliente);
      formData.append('idencargado', idencargado);
      try {
        await lastValueFrom(this.http.post<any>(environment.url + 'subirarchivo', formData));
        ok++;
      } catch {
        fail++;
      }
    }

    this.isUploading = false;
    this.toast.show(
      fail === 0 ? `${ok} documento(s) subido(s) correctamente` : `${ok} OK, ${fail} fallaron`,
      fail === 0 ? 'success' : 'warning'
    );
    this.documentos();
    if (ok > 0 && idcliente) {
      this.http
        .post(environment.url + 'ai/evaluate-process', { idcliente, idcreador: idencargado })
        .subscribe();
    }
  }

  async analizarDocumentoConIa(doc: any) {
    const docKey = String(doc?.id || doc?.nombre);
    this.analyzingDocId = docKey;
    try {
      const fileName = String(doc?.nombre || 'documento');
      const isPdf = /\.pdf$/i.test(fileName);
      const isImageByName = /\.(png|jpe?g|webp|gif|bmp)$/i.test(fileName);
      const isSheetByName = /\.(xlsx|xls|csv)$/i.test(fileName);

      // For PDFs, call /ai/analyze-document directly (backend reads all pages from Vercel Blob)
      if (isPdf && doc?.ruta) {
        const resp = await lastValueFrom(
          this.http.post<any>(environment.url + 'ai/analyze-document', {
            ruta: doc.ruta,
            fileName,
            isImage: false,
            categories: [],
            clientName: localStorage.getItem('fp_name') || 'Cliente'
          })
        );
        if (resp?.ok && resp?.data) {
          const d = resp.data;
          const sectionNames: Record<string, string> = {
            movimientos: 'Contabilidad / Movimientos',
            cxc: 'Facturas por Cobrar (CxC)',
            cxp: 'Cuentas por Pagar (CxP)',
            nomina: 'Nómina / Planilla',
            activos: 'Activos Fijos',
            impuestos: 'Impuestos',
            categorias: 'Catálogo de Cuentas',
            ninguna: 'Documento Informativo'
          };
          const breakdown: { label: string; value: string }[] = [];
          if (d.pageCount > 0) breakdown.push({ label: 'Páginas analizadas', value: `${d.pageCount} pág.` });
          breakdown.push({ label: 'Sección sugerida', value: sectionNames[d.primarySection] || d.primarySection });
          if (Array.isArray(d.discardedItems) && d.discardedItems.length > 0) {
            breakdown.push({ label: 'Elementos descartados', value: `${d.discardedItems.length} informativo(s)` });
          }
          this.aiDocInsight = {
            fileName,
            accountType: d.documentType || 'Documento PDF',
            category: sectionNames[d.primarySection] || 'General',
            amount: Number(d.totalDetectedAmount) || 0,
            amountLabel: 'Monto Total Detectado',
            description: d.summary || fileName,
            reasoning:
              !d.isUsefulForAccounting && d.discardedItems?.[0]?.reason
                ? d.discardedItems[0].reason
                : '',
            breakdown
          };
          return;
        }
      }

      const blob = await lastValueFrom(this.service.descargararchivo({ ruta: doc.ruta }));
      const isImage =
        (blob?.type && blob.type.startsWith('image/')) || isImageByName;
      const isSpreadsheet =
        isSheetByName ||
        String(blob?.type || '').toLowerCase().includes('spreadsheet') ||
        String(blob?.type || '').toLowerCase().includes('excel');

      const imageBase64 = isImage ? await this.compressImageToDataUrl(blob) : null;
      let extractedText = '';
      let detectedAmount = 0;
      let detectedSummary = '';
      let documentKind = '';
      let breakdown: { label: string; value: string }[] = [];
      let amountLabel = 'Monto Detectado';

      if (isSpreadsheet) {
        const sheetSummary = await this.extractSpreadsheetSummary(blob, fileName);
        extractedText = sheetSummary.extractedText;
        detectedAmount = sheetSummary.detectedAmount;
        detectedSummary = sheetSummary.detectedSummary;
        documentKind = sheetSummary.documentKind;
        breakdown = sheetSummary.breakdown;
        amountLabel = sheetSummary.amountLabel;
      }

      const resp = await lastValueFrom(
        this.http.post<any>(environment.url + 'ai/classify', {
          mode: 'document',
          fileName,
          ruta: doc?.ruta || '',
          isImage,
          imageBase64,
          extractedText,
          detectedAmount,
          detectedSummary,
          documentKind,
          categories: [],
          clientName: localStorage.getItem('fp_name') || 'Cliente'
        })
      );

      if (resp?.ok && resp?.data) {
        // For payroll/spreadsheets with verified deterministic totals, always trust exact parsed total
        const aiAmt = Number(resp.data.amount) || 0;
        const finalAmount =
          documentKind === 'payroll' && detectedAmount > 0
            ? detectedAmount
            : aiAmt > 0
            ? aiAmt
            : detectedAmount;

        this.aiDocInsight = {
          fileName,
          accountType: resp.data.accountType || 'Gasto',
          category: resp.data.suggestedCategoryName || (documentKind === 'payroll' ? 'Salarios y Planilla' : 'General'),
          amount: Math.round(finalAmount * 100) / 100,
          amountLabel,
          description: detectedSummary || resp.data.description || fileName,
          reasoning: resp.data.reasoning || '',
          breakdown: breakdown.length > 0 ? breakdown : undefined
        };
      } else {
        this.toast.show(resp?.error || 'No se pudo analizar el documento con IA.', 'warning');
      }
    } catch {
      this.toast.show('Error al analizar el documento con IA.', 'danger');
    } finally {
      this.analyzingDocId = null;
    }
  }

  private async extractSpreadsheetSummary(
    blob: Blob,
    fileName: string
  ): Promise<{
    extractedText: string;
    detectedAmount: number;
    detectedSummary: string;
    documentKind: string;
    amountLabel: string;
    breakdown: { label: string; value: string }[];
  }> {
    const empty = {
      extractedText: '',
      detectedAmount: 0,
      detectedSummary: '',
      documentKind: '',
      amountLabel: 'Monto Detectado',
      breakdown: [] as { label: string; value: string }[]
    };
    try {
      const buffer = await blob.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
      const norm = (s: any) =>
        String(s ?? '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .replace(/\s+/g, ' ')
          .trim();

      // Strict numeric parser: NEVER extracts percentages ("9.75%") or numbers embedded in prose text
      const parseStrictNum = (v: any): number => {
        if (typeof v === 'number' && Number.isFinite(v)) return v;
        if (typeof v !== 'string') return 0;
        const raw = v.trim();
        if (!raw || raw.includes('%')) return 0;
        // Reject prose containing letters other than currency markers (B/., USD, $)
        const withoutCurrency = raw.replace(/^(?:b\/\.|usd|\$)\s*/i, '').trim();
        if (/[a-zA-Z]/.test(withoutCurrency)) return 0;
        const isNeg = withoutCurrency.startsWith('(') && withoutCurrency.endsWith(')');
        const cleaned = withoutCurrency.replace(/[^0-9.,\-]/g, '');
        if (!cleaned) return 0;
        const normalized =
          cleaned.includes(',') && cleaned.includes('.')
            ? cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')
              ? cleaned.replace(/\./g, '').replace(',', '.')
              : cleaned.replace(/,/g, '')
            : cleaned.replace(/,/g, '');
        const n = parseFloat(normalized);
        if (!Number.isFinite(n)) return 0;
        return isNeg ? -Math.abs(n) : n;
      };

      const fmt = (n: number) =>
        `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

      const sheetEntries = wb.SheetNames.map(raw => ({ raw, n: norm(raw) }));
      const isPayroll = sheetEntries.some(
        s => s.n.includes('planilla') || s.n.includes('nomina') || s.n.includes('colaborador')
      );

      if (isPayroll) {
        let periodLabel = '';
        let activeEmployees = 0;
        let salarioBruto = 0;
        let deducciones = 0;
        let salarioNeto = 0;
        let serviciosProf = 0;
        let cssSipe = 0;
        let costoTotal = 0;
        let costoAnual = 0;

        const panelEntry = sheetEntries.find(s => s.n === 'panel' || s.n.includes('panel principal'));
        if (panelEntry) {
          const mat = XLSX.utils.sheet_to_json<any[]>(wb.Sheets[panelEntry.raw], { header: 1, defval: '', blankrows: false });
          for (const row of mat) {
            for (let c = 0; c < row.length; c++) {
              const label = norm(row[c]);
              if (label.includes('periodo seleccionado')) {
                const texts = row.slice(c + 1).map(x => String(x ?? '').trim()).filter(Boolean);
                periodLabel = texts[1] || texts[0] || periodLabel;
              }
              if (label.includes('colaboradores en planilla') && !activeEmployees) {
                const nums = row.slice(c + 1).map(parseStrictNum).filter(v => v > 0);
                if (nums[0]) activeEmployees = Math.round(nums[0]);
              }
              if (label === 'total salarios brutos' && !salarioBruto) {
                const nums = row.slice(c + 1).map(parseStrictNum).filter(v => v > 0);
                if (nums[0]) salarioBruto = Math.round(nums[0] * 100) / 100;
              }
              if (label === 'total deducciones' && !deducciones) {
                const nums = row.slice(c + 1).map(parseStrictNum).filter(v => v > 0);
                if (nums[0]) deducciones = Math.round(nums[0] * 100) / 100;
              }
              if (label === 'salarios netos por pagar' && !salarioNeto) {
                const nums = row.slice(c + 1).map(parseStrictNum).filter(v => v > 0);
                if (nums[0]) salarioNeto = Math.round(nums[0] * 100) / 100;
              }
              if (label.startsWith('servicios profesionales (sin deducciones)') && !serviciosProf) {
                const nums = row.slice(c + 1).map(parseStrictNum).filter(v => v > 0);
                if (nums[0]) serviciosProf = Math.round(nums[0] * 100) / 100;
              }
              if (label === 'costo total de personal') {
                const nums = row.slice(c + 1).map(parseStrictNum).filter(v => v > 0);
                if (nums[0] && !costoTotal) costoTotal = Math.round(nums[0] * 100) / 100;
                if (nums.length >= 3 && !costoAnual) costoAnual = Math.round(nums[2] * 100) / 100;
              }
            }
          }
        }

        const dashEntry = sheetEntries.find(s => s.n.includes('dashboard') || s.n.includes('junta'));
        if (dashEntry) {
          const mat = XLSX.utils.sheet_to_json<any[]>(wb.Sheets[dashEntry.raw], { header: 1, defval: '', blankrows: false });
          for (let r = 0; r < mat.length; r++) {
            const row = mat[r] || [];
            for (let c = 0; c < row.length; c++) {
              const label = norm(row[c]);
              if (label.startsWith('quincena:') && !periodLabel) {
                periodLabel = String(row[c]).replace(/^quincena:\s*/i, '').trim();
              }
              if ((label.includes('pago a la caja de seguro social') || label.includes('caja de seguro social (sipe)')) && !cssSipe) {
                const rightNum = row.slice(c + 1).map(parseStrictNum).find(v => v > 0) || 0;
                const belowNum = r + 1 < mat.length ? parseStrictNum(mat[r + 1]?.[c]) : 0;
                const picked = rightNum || belowNum;
                if (picked > 0) cssSipe = Math.round(picked * 100) / 100;
              }
              if (label === 'costo total de la quincena' && !costoTotal) {
                const rightNum = row.slice(c + 1).map(parseStrictNum).find(v => v > 0) || 0;
                if (rightNum > 0) costoTotal = Math.round(rightNum * 100) / 100;
              }
            }
          }
        }

        // Fallback: sum PLANILLA sheet directly if PANEL/DASHBOARD weren't found
        if (!costoTotal && !salarioBruto) {
          const planEntry = sheetEntries.find(s => s.n.includes('planilla') || s.n.includes('nomina'));
          if (planEntry) {
            const mat = XLSX.utils.sheet_to_json<any[]>(wb.Sheets[planEntry.raw], { header: 1, defval: '', blankrows: false });
            const hdrIdx = mat.findIndex(r => r.some(c => norm(c).includes('salario bruto')));
            if (hdrIdx >= 0) {
              const hdrs = mat[hdrIdx].map(norm);
              const iBruto = hdrs.findIndex(h => h.includes('salario bruto'));
              const iDed = hdrs.findIndex(h => h.includes('total deducciones'));
              const iNeto = hdrs.findIndex(h => h.includes('salario neto'));
              const iCosto = hdrs.findIndex(h => h.includes('costo total empleador'));
              for (let r = hdrIdx + 1; r < mat.length; r++) {
                const row = mat[r] || [];
                const b = iBruto >= 0 ? parseStrictNum(row[iBruto]) : 0;
                if (b <= 0) continue;
                activeEmployees++;
                salarioBruto += b;
                if (iDed >= 0) deducciones += parseStrictNum(row[iDed]);
                if (iNeto >= 0) salarioNeto += parseStrictNum(row[iNeto]);
                if (iCosto >= 0) costoTotal += parseStrictNum(row[iCosto]);
              }
              salarioBruto = Math.round(salarioBruto * 100) / 100;
              deducciones = Math.round(deducciones * 100) / 100;
              salarioNeto = Math.round(salarioNeto * 100) / 100;
              costoTotal = Math.round(costoTotal * 100) / 100;
            }
          }
        }

        const primaryAmount = costoTotal > 0 ? costoTotal : salarioBruto > 0 ? salarioBruto : salarioNeto;
        const totalRecibirColab = Math.round((salarioNeto + serviciosProf) * 100) / 100;
        const breakdown: { label: string; value: string }[] = [];
        if (periodLabel) breakdown.push({ label: 'Período', value: periodLabel });
        if (activeEmployees > 0) breakdown.push({ label: 'Colaboradores', value: `${activeEmployees} activos` });
        if (salarioBruto > 0) breakdown.push({ label: 'Salario Bruto', value: fmt(salarioBruto) });
        if (deducciones > 0) breakdown.push({ label: 'Deducciones', value: `-${fmt(deducciones)}` });
        if (salarioNeto > 0) breakdown.push({ label: 'Neto Planilla', value: fmt(salarioNeto) });
        if (serviciosProf > 0) breakdown.push({ label: 'Serv. Profesionales', value: fmt(serviciosProf) });
        if (serviciosProf > 0 && totalRecibirColab > 0) breakdown.push({ label: 'Total a Recibir', value: fmt(totalRecibirColab) });
        if (cssSipe > 0) breakdown.push({ label: 'Pago CSS / SIPE', value: fmt(cssSipe) });
        if (costoAnual > 0) breakdown.push({ label: 'Acumulado Año', value: fmt(costoAnual) });

        const detectedSummary = `Planilla ${periodLabel || fileName}${activeEmployees ? ` · ${activeEmployees} colaboradores` : ''} · Bruto ${fmt(salarioBruto)} · Neto ${fmt(salarioNeto)}${serviciosProf > 0 ? ` + Serv. Prof. ${fmt(serviciosProf)}` : ''} · Costo total ${fmt(primaryAmount)}`;
        const extractedText = [
          `TIPO: PLANILLA / NÓMINA`,
          `ARCHIVO: ${fileName}`,
          periodLabel ? `PERÍODO: ${periodLabel}` : '',
          `COLABORADORES: ${activeEmployees}`,
          `SALARIO BRUTO TOTAL: ${fmt(salarioBruto)}`,
          `DEDUCCIONES: ${fmt(deducciones)}`,
          `SALARIO NETO: ${fmt(salarioNeto)}`,
          serviciosProf > 0 ? `SERVICIOS PROFESIONALES: ${fmt(serviciosProf)}` : '',
          cssSipe > 0 ? `PAGO CSS / SIPE: ${fmt(cssSipe)}` : '',
          `COSTO TOTAL DE LA QUINCENA: ${fmt(primaryAmount)}`
        ]
          .filter(Boolean)
          .join('\n');

        return {
          extractedText,
          detectedAmount: primaryAmount,
          detectedSummary,
          documentKind: 'payroll',
          amountLabel: costoTotal > 0 ? 'Costo Total de la Planilla (Quincena)' : 'Total Planilla Detectado',
          breakdown
        };
      }

      // Generic Excel/CSV extraction with strict numeric parsing
      const lines: string[] = [`Archivo Excel/CSV: ${fileName}`, `Hojas: ${wb.SheetNames.join(', ')}`];
      let bestAmount = 0;

      for (const sName of wb.SheetNames.slice(0, 5)) {
        const ws = wb.Sheets[sName];
        if (!ws) continue;
        const mat = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: '', blankrows: false });
        lines.push(`\n--- Hoja: ${sName} ---`);
        let added = 0;
        for (let r = 0; r < mat.length && added < 24; r++) {
          const row = mat[r] || [];
          const vals = row.map(c => (c instanceof Date ? c.toISOString().slice(0, 10) : String(c ?? '').trim())).filter(Boolean);
          if (vals.length === 0) continue;
          const joined = vals.join(' | ');
          const isImportant = /\b(total|net income|utilidad|ganancia|saldo|gran total)\b/i.test(joined);
          if (r < 12 || isImportant) {
            lines.push(joined.slice(0, 260));
            added++;
            if (isImportant) {
              const nums = row.map(parseStrictNum).filter(n => n > 0);
              if (nums.length > 0 && nums[nums.length - 1] > bestAmount) {
                bestAmount = Math.round(nums[nums.length - 1] * 100) / 100;
              }
            }
          }
        }
      }

      return {
        extractedText: lines.join('\n').slice(0, 9000),
        detectedAmount: bestAmount,
        detectedSummary: `Hoja de cálculo (${fileName})`,
        documentKind: 'spreadsheet',
        amountLabel: 'Monto Total Detectado',
        breakdown: []
      };
    } catch {
      return empty;
    }
  }

  closeAiModal() {
    this.aiDocInsight = null;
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

  documentos() {
    this.cargando = true;
    const data = { iduser: localStorage.getItem('fp_id') };

    this.service.archivos(data).subscribe({
      next: resp => {
        this.cargando = false;
        this.data = resp.ok === true ? resp.data : [];
      },
      error: err => {
        console.error(err);
        this.cargando = false;
        this.data = [];
      },
    });
  }
}
