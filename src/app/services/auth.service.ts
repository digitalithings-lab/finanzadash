import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { User } from '../models/user.model';
import { environment } from 'src/environments/environment';
import { HttpClient } from '@angular/common/http';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private url = environment.url;
  private _currentUser$ = new BehaviorSubject<User | null>(null);
  readonly currentUser$ = this._currentUser$.asObservable();

  constructor(private http: HttpClient) {
    const id = localStorage.getItem('fp_id');
    const name = localStorage.getItem('fp_name');
    const email = localStorage.getItem('fp_email');
    const idasignado = localStorage.getItem('fp_idasignado') ?? '';
    const tenantId = localStorage.getItem('fp_tenant_id') ?? '';
    const subRole = localStorage.getItem('fp_subrole') ?? '';
    const role = localStorage.getItem('fp_role') as User['role'];
    if (id && name && role) {
      this._currentUser$.next({
        id,
        name,
        email: email ?? '',
        role,
        idasignado,
        tenantId: tenantId || idasignado || id,
        subRole: subRole || undefined,
      });
    }
  }

  loginClient(data: { user: string; password: string }) {
    return this.http.post<any>(this.url + 'loginclientes', data);
  }

  loginStaff(data: { user: string; password: string }) {
    return this.http.post<any>(this.url + 'login', data);
  }

  login(data: any) {
    return this.loginClient(data);
  }

  archivos(data: any) {
    return this.http.post<any>(this.url + 'archivosclients', data);
  }

  descargararchivo(data: any) {
    return this.http.post(this.url + 'descargar', data, { responseType: 'blob' });
  }

  setSession(user: User) {
    const tenantId = String(user.tenantId || user.idasignado || user.id || '');
    const normalized: User = { ...user, tenantId };
    this._currentUser$.next(normalized);
    localStorage.setItem('fp_id', normalized.id);
    localStorage.setItem('fp_name', normalized.name);
    localStorage.setItem('fp_email', normalized.email || '');
    localStorage.setItem('fp_role', normalized.role);
    localStorage.setItem('fp_idasignado', String(normalized.idasignado ?? ''));
    localStorage.setItem('fp_tenant_id', tenantId);
    if (normalized.subRole) {
      localStorage.setItem('fp_subrole', normalized.subRole);
    } else {
      localStorage.removeItem('fp_subrole');
    }
  }

  logout() {
    this._currentUser$.next(null);
    localStorage.removeItem('fp_id');
    localStorage.removeItem('fp_name');
    localStorage.removeItem('fp_email');
    localStorage.removeItem('fp_role');
    localStorage.removeItem('fp_idasignado');
    localStorage.removeItem('fp_tenant_id');
    localStorage.removeItem('fp_subrole');
    try {
      sessionStorage.removeItem('fp_selected_client');
    } catch {
      // ignore
    }
  }

  get isAuthenticated(): boolean {
    return this._currentUser$.value !== null;
  }

  get currentUser(): User | null {
    return this._currentUser$.value;
  }

  get tenantId(): string {
    return (
      localStorage.getItem('fp_tenant_id') ||
      localStorage.getItem('fp_idasignado') ||
      localStorage.getItem('fp_id') ||
      ''
    );
  }
}
