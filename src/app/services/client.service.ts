import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, forkJoin, Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { Client } from '../models/client.model';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

export interface FirmSummary {
  totalClientes: number;
  naturales: number;
  juridicas: number;
  ingresosConsolidados: number;
  egresosConsolidados: number;
  utilidadConsolidada: number;
  docsPendientes: number;
  cxcPendiente: number;
  cxpPendiente: number;
}

const SELECTED_KEY = 'fp_selected_client';

@Injectable({ providedIn: 'root' })
export class ClientService {
  private readonly url = environment.url;
  private readonly _clients$ = new BehaviorSubject<Client[]>([]);
  readonly clients$ = this._clients$.asObservable();

  private readonly _selectedClient$ = new BehaviorSubject<Client | null>(this.readStoredClient());
  readonly selectedClient$ = this._selectedClient$.asObservable();

  private readonly _firmSummary$ = new BehaviorSubject<FirmSummary | null>(null);
  readonly firmSummary$ = this._firmSummary$.asObservable();

  constructor(private http: HttpClient, private auth: AuthService) {}

  get clients(): Client[] {
    return this._clients$.value;
  }

  get selectedClient(): Client | null {
    return this._selectedClient$.value;
  }

  loadClients(): Observable<Client[]> {
    const tenantId = this.auth.tenantId;
    if (!tenantId) {
      this._clients$.next([]);
      return of([]);
    }

    const reqClientes = this.http
      .post<any>(this.url + 'getclientes', { id: tenantId })
      .pipe(catchError(() => of({ ok: false, data: [] })));

    const reqResumen = this.http
      .post<any>(this.url + 'getresumendespacho', { idcreador: tenantId })
      .pipe(catchError(() => of({ ok: false, data: null })));

    return forkJoin([reqClientes, reqResumen]).pipe(
      map(([clientesResp, resumenResp]) => {
        const rawList: any[] = Array.isArray(clientesResp?.data) ? clientesResp.data : [];
        const resumenData = resumenResp?.ok && resumenResp?.data ? resumenResp.data : null;
        const clientStatsMap = new Map<string, any>();

        if (Array.isArray(resumenData?.clientes)) {
          for (const st of resumenData.clientes) {
            clientStatsMap.set(String(st.id), st);
          }
        }

        const mapped: Client[] = rawList.map((row: any) => {
          const id = String(row.id);
          const fullName = `${row.nombre || ''} ${row.apellido || ''}`.trim() || row.usuario || `Cliente #${id}`;
          const st = clientStatsMap.get(id);
          const docsPend = Number(st?.docsPendientes ?? st?.documentos_pendientes ?? 0);
          return {
            id,
            name: fullName,
            businessName: fullName,
            logoUrl: '',
            email: row.correo || '',
            usuario: row.usuario || '',
            tipo: row.tipo || 'natural',
            responsable: row.responsable || null,
            pendingDocuments: [],
            docsPendientes: docsPend,
            ingresos: Number(st?.ingresos ?? 0),
            egresos: Number(st?.egresos ?? 0),
            utilidad: Number(st?.utilidad ?? (Number(st?.ingresos ?? 0) - Number(st?.egresos ?? 0))),
            etapa: st?.etapa || 'documentos',
            cxcPendiente: Number(st?.cxcPendiente ?? st?.cxc ?? 0),
            cxpPendiente: Number(st?.cxpPendiente ?? st?.cxp ?? 0),
          };
        });

        this._clients$.next(mapped);

        if (resumenData?.kpis) {
          const k = resumenData.kpis;
          this._firmSummary$.next({
            totalClientes: mapped.length,
            naturales: mapped.filter(c => (c.tipo || '').toLowerCase() !== 'juridica').length,
            juridicas: mapped.filter(c => (c.tipo || '').toLowerCase() === 'juridica').length,
            ingresosConsolidados: Number(k.ingresos ?? k.ingresosConsolidados ?? 0),
            egresosConsolidados: Number(k.egresos ?? k.egresosConsolidados ?? 0),
            utilidadConsolidada: Number(k.utilidad ?? k.utilidadConsolidada ?? 0),
            docsPendientes: Number(k.documentosPendientes ?? k.docsPendientes ?? 0),
            cxcPendiente: Number(k.cxcPendiente ?? k.cxc ?? 0),
            cxpPendiente: Number(k.cxpPendiente ?? k.cxp ?? 0),
          });
        } else {
          this._firmSummary$.next({
            totalClientes: mapped.length,
            naturales: mapped.filter(c => (c.tipo || '').toLowerCase() !== 'juridica').length,
            juridicas: mapped.filter(c => (c.tipo || '').toLowerCase() === 'juridica').length,
            ingresosConsolidados: mapped.reduce((s, c) => s + (c.ingresos || 0), 0),
            egresosConsolidados: mapped.reduce((s, c) => s + (c.egresos || 0), 0),
            utilidadConsolidada: mapped.reduce((s, c) => s + (c.utilidad || 0), 0),
            docsPendientes: mapped.reduce((s, c) => s + (c.docsPendientes || 0), 0),
            cxcPendiente: mapped.reduce((s, c) => s + (c.cxcPendiente || 0), 0),
            cxpPendiente: mapped.reduce((s, c) => s + (c.cxpPendiente || 0), 0),
          });
        }

        // Keep selected client fresh if one is already selected
        const cur = this._selectedClient$.value;
        if (cur) {
          const updated = mapped.find(c => c.id === cur.id);
          if (updated) this.selectClient(updated);
        }

        return mapped;
      })
    );
  }

  selectClient(client: Client) {
    this._selectedClient$.next(client);
    try {
      sessionStorage.setItem(SELECTED_KEY, JSON.stringify(client));
    } catch {
      // ignore
    }
  }

  clearSelection() {
    this._selectedClient$.next(null);
    try {
      sessionStorage.removeItem(SELECTED_KEY);
    } catch {
      // ignore
    }
  }

  searchClients(query: string): Client[] {
    const q = query.trim().toLowerCase();
    if (!q) return this._clients$.value;
    return this._clients$.value.filter(
      c =>
        c.name.toLowerCase().includes(q) ||
        c.businessName.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.usuario || '').toLowerCase().includes(q)
    );
  }

  private readStoredClient(): Client | null {
    try {
      const raw = sessionStorage.getItem(SELECTED_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.id ? parsed : null;
    } catch {
      return null;
    }
  }
}
