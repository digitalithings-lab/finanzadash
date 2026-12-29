import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { lastValueFrom } from 'rxjs';
import { Client } from '../../../../models/client.model';
import { AuthService } from '../../../../services/auth.service';
import { ClientService } from '../../../../services/client.service';
import { ToastService } from '../../../../services/toast.service';
import { environment } from '../../../../../environments/environment';

@Component({
  selector: 'app-docs',
  templateUrl: './docs.page.html',
  styleUrls: ['./docs.page.scss'],
  standalone: false,
})
export class DocsPage implements OnInit, OnDestroy {
  client: Client | null = null;
  docs: any[] = [];
  loading = true;
  uploading = false;
  peachtreeModalOpen = false;

  get tenantId(): string {
    return this.auth.tenantId;
  }
  searchQuery = '';
  statusFilter: 'all' | '1' | '2' | '3' = 'all';
  updatingId: string | null = null;
  pendingDeleteDoc: any = null;
  previewDoc: { name: string; kind: 'image' | 'pdf' | 'other'; rawUrl: string; safeUrl: SafeResourceUrl; doc: any } | null = null;

  constructor(
    private clientService: ClientService,
    private auth: AuthService,
    private http: HttpClient,
    private toast: ToastService,
    private sanitizer: DomSanitizer
  ) {}

  ngOnInit(): void {
    this.clientService.selectedClient$.subscribe(c => {
      this.client = c;
      if (c?.id) this.loadDocs();
    });
  }

  ngOnDestroy(): void {
    this.closePreview();
  }

  get filteredDocs(): any[] {
    let list = this.docs;
    if (this.statusFilter !== 'all') {
      list = list.filter(d => String(d.status || 1) === this.statusFilter);
    }
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(d => (d.nombre || '').toLowerCase().includes(q));
  }

  loadDocs(): void {
    if (!this.client?.id) return;
    this.loading = true;
    this.auth.archivos({ iduser: this.client.id }).subscribe({
      next: resp => {
        this.loading = false;
        this.docs = resp?.ok === true && Array.isArray(resp.data) ? resp.data : [];
      },
      error: () => {
        this.loading = false;
        this.docs = [];
      },
    });
  }

  async onUpload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files || []);
    input.value = '';
    if (!this.client?.id || files.length === 0) return;

    this.uploading = true;
    let ok = 0;
    for (const file of files) {
      const fd = new FormData();
      fd.append('archivo', file);
      fd.append('idcliente', this.client.id);
      fd.append('idencargado', this.auth.tenantId);
      try {
        await lastValueFrom(this.http.post<any>(environment.url + 'subirarchivo', fd));
        ok++;
      } catch {
        // continue
      }
    }
    this.uploading = false;
    this.toast.show(ok > 0 ? `${ok} documento(s) subido(s) al expediente.` : 'No se pudo subir el archivo.', ok > 0 ? 'success' : 'danger');
    this.loadDocs();
  }

  setStatus(doc: any, nextStatus: number): void {
    if (!this.client?.id) return;
    this.updatingId = String(doc.id);
    this.http
      .post<any>(environment.url + 'updatedocumento', {
        id: doc.id,
        idcliente: this.client.id,
        nombre: doc.nombre,
        status: nextStatus,
      })
      .subscribe({
        next: resp => {
          this.updatingId = null;
          if (resp?.ok) {
            doc.status = nextStatus;
            this.toast.show(`Estado actualizado a "${this.getStatusLabel(nextStatus)}".`, 'success');
          }
        },
        error: () => {
          this.updatingId = null;
          this.toast.show('No se pudo actualizar el estado.', 'danger');
        },
      });
  }

  async preview(doc: any): Promise<void> {
    try {
      const blob = await lastValueFrom(this.auth.descargararchivo({ ruta: doc.ruta }));
      this.closePreview();
      const name = String(doc.nombre || 'documento');
      const ext = name.split('.').pop()?.toLowerCase() || '';
      const isImg = (blob?.type && blob.type.startsWith('image/')) || ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext);
      const isPdf = blob?.type === 'application/pdf' || ext === 'pdf';
      const rawUrl = URL.createObjectURL(blob);
      this.previewDoc = {
        name,
        kind: isImg ? 'image' : isPdf ? 'pdf' : 'other',
        rawUrl,
        safeUrl: this.sanitizer.bypassSecurityTrustResourceUrl(rawUrl),
        doc,
      };
    } catch {
      this.toast.show('No se pudo abrir la vista previa.', 'danger');
    }
  }

  closePreview(): void {
    if (this.previewDoc?.rawUrl) URL.revokeObjectURL(this.previewDoc.rawUrl);
    this.previewDoc = null;
  }

  download(doc: any): void {
    this.auth.descargararchivo({ ruta: doc.ruta }).subscribe({
      next: (blob: Blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = doc.nombre || 'documento';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      },
      error: () => this.toast.show('No se pudo descargar el documento.', 'danger'),
    });
  }

  confirmDelete(): void {
    const doc = this.pendingDeleteDoc;
    if (!doc || !this.client?.id) return;
    this.http.post<any>(environment.url + 'deletedocumento', { id: doc.id, idcliente: this.client.id }).subscribe({
      next: resp => {
        this.pendingDeleteDoc = null;
        if (resp?.ok) {
          this.docs = this.docs.filter(d => String(d.id) !== String(doc.id));
          this.toast.show('Documento eliminado.', 'success');
        }
      },
      error: () => {
        this.pendingDeleteDoc = null;
        this.toast.show('No se pudo eliminar el documento.', 'danger');
      },
    });
  }

  statusNum(doc: any): number {
    return Number(doc?.status || 1);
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
    if (n === 2) return 'badge-info';
    return 'badge-warning';
  }
}
