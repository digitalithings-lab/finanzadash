import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { ThemePreference, ThemeService } from '../../../services/theme.service';
import { ToastService } from '../../../services/toast.service';
import { IconComponent } from '../../../shared/icon/icon.component';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-client-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="fp-page-container">
      <div class="fp-page-header">
        <div>
          <h1 class="fp-page-title">Mi Perfil</h1>
          <p class="fp-page-subtitle">Información de tu cuenta, apariencia y despacho contable en NOX</p>
        </div>
      </div>

      <div class="profile-grid">
        <div class="fp-card profile-hero">
          <div class="profile-avatar">{{ userName.charAt(0).toUpperCase() }}</div>
          <div class="profile-identity">
            <h2>{{ userName }}</h2>
            <p>{{ form.correo || userEmail || 'Sin correo registrado' }}</p>
            <span class="badge badge-primary">{{ form.tipo === 'juridica' ? 'Persona Jurídica' : 'Persona Natural' }}</span>
          </div>

          <div class="accountant-box">
            <p class="fp-label" style="margin: 0 0 6px;">Tu Despacho / Contable Asignado</p>
            <p style="margin: 0; font-size: 14px; font-weight: 700; color: var(--fp-text);">
              {{ responsableNombre || contableNombre || ('Contable #' + idAsignado) }}
            </p>
            <p *ngIf="responsableCorreo" style="margin: 2px 0 0; font-size: 12px; color: var(--fp-text-secondary);">
              {{ responsableCorreo }}
            </p>
            <p *ngIf="contableNombre && responsableNombre && contableNombre !== responsableNombre" style="margin: 4px 0 0; font-size: 11px; color: var(--fp-text-secondary);">
              Despacho: {{ contableNombre }}
            </p>
          </div>
        </div>

        <div class="right-stack">
          <div class="fp-card profile-details">
            <h3>Editar Datos de mi Cuenta</h3>

            <div class="form-grid">
              <div>
                <label class="fp-label">Nombre</label>
                <input type="text" [(ngModel)]="form.nombre" class="fp-field-input" style="margin-top: 5px;" placeholder="Tu nombre" />
              </div>
              <div>
                <label class="fp-label">Apellido</label>
                <input type="text" [(ngModel)]="form.apellido" class="fp-field-input" style="margin-top: 5px;" placeholder="Tu apellido" />
              </div>
            </div>

            <div class="form-grid" style="margin-top: 12px;">
              <div>
                <label class="fp-label">Correo Electrónico</label>
                <input type="email" [(ngModel)]="form.correo" class="fp-field-input" style="margin-top: 5px;" placeholder="correo@ejemplo.com" />
              </div>
              <div>
                <label class="fp-label">Usuario</label>
                <input type="text" [(ngModel)]="form.usuario" class="fp-field-input" style="margin-top: 5px;" placeholder="usuario" />
              </div>
            </div>

            <div style="margin-top: 12px;">
              <label class="fp-label">Nueva Contraseña (opcional)</label>
              <div class="pw-row">
                <input
                  [type]="showPassword ? 'text' : 'password'"
                  [(ngModel)]="form.password"
                  class="fp-field-input"
                  placeholder="Dejar vacío para mantener la actual"
                />
                <button
                  type="button"
                  class="fp-btn fp-btn-ghost fp-btn-sm"
                  [attr.aria-label]="showPassword ? 'Ocultar' : 'Mostrar'"
                  (click)="showPassword = !showPassword"
                >
                  <app-icon [name]="showPassword ? 'eye-off' : 'eye'" [size]="17"></app-icon>
                </button>
              </div>
            </div>

            <div class="detail-row" style="margin-top: 16px;">
              <span class="detail-label">Estado de Sesión</span>
              <span class="badge badge-success">Activa y sincronizada</span>
            </div>

            <div class="profile-actions">
              <button type="button" class="fp-btn fp-btn-danger-ghost" (click)="logout()">
                <app-icon name="log-out" [size]="18"></app-icon>
                <span>Cerrar sesión</span>
              </button>
              <button type="button" class="fp-btn fp-btn-primary" [disabled]="saving || !form.nombre.trim()" (click)="guardarPerfil()">
                <span>{{ saving ? 'Guardando...' : 'Guardar Cambios' }}</span>
              </button>
            </div>
          </div>

          <!-- Apariencia (3 estados: Sistema / Claro / Oscuro) -->
          <div class="fp-card appearance-card">
            <h3>Apariencia</h3>
            <p class="appearance-sub">Elige si deseas seguir la configuración de tu dispositivo o fijar un tema.</p>
            <div class="theme-options" role="radiogroup" aria-label="Tema de apariencia">
              <button
                type="button"
                role="radio"
                [attr.aria-checked]="theme.preference === 'system'"
                class="theme-opt"
                [class.theme-opt--active]="theme.preference === 'system'"
                (click)="setTheme('system')"
              >
                <app-icon name="monitor" [size]="18"></app-icon>
                <span>Sistema ({{ theme.systemScheme === 'dark' ? 'Oscuro' : 'Claro' }})</span>
              </button>
              <button
                type="button"
                role="radio"
                [attr.aria-checked]="theme.preference === 'light'"
                class="theme-opt"
                [class.theme-opt--active]="theme.preference === 'light'"
                (click)="setTheme('light')"
              >
                <app-icon name="sun" [size]="18"></app-icon>
                <span>Claro</span>
              </button>
              <button
                type="button"
                role="radio"
                [attr.aria-checked]="theme.preference === 'dark'"
                class="theme-opt"
                [class.theme-opt--active]="theme.preference === 'dark'"
                (click)="setTheme('dark')"
              >
                <app-icon name="moon" [size]="18"></app-icon>
                <span>Oscuro</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .profile-grid {
      display: grid;
      grid-template-columns: 320px 1fr;
      gap: 20px;
      align-items: start;
    }

    .right-stack {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    @media (max-width: 820px) {
      .profile-grid {
        grid-template-columns: 1fr;
      }
    }

    .profile-hero {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding: 28px 22px;
    }

    .profile-avatar {
      width: 78px;
      height: 78px;
      border-radius: 22px;
      background: linear-gradient(135deg, #24384D, #3D9A8F);
      color: #FFFFFF;
      font-size: 30px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 14px;
    }

    .profile-identity h2 { margin: 0 0 4px; font-size: 20px; font-weight: 800; color: var(--fp-text); }
    .profile-identity p { margin: 0 0 12px; font-size: 13px; color: var(--fp-text-secondary); word-break: break-word; }

    .accountant-box {
      width: 100%;
      margin-top: 20px;
      padding: 14px;
      border-radius: 14px;
      background: var(--fp-bg);
      border: 1px solid var(--fp-border);
      text-align: left;
    }

    .profile-details h3,
    .appearance-card h3 { margin: 0 0 14px; font-size: 16px; font-weight: 800; color: var(--fp-text); }

    .appearance-sub {
      margin: -8px 0 14px;
      font-size: 13px;
      color: var(--fp-text-secondary);
    }

    .theme-options {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
    }

    @media (max-width: 600px) {
      .theme-options { grid-template-columns: 1fr; }
    }

    .theme-opt {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 11px 12px;
      border-radius: 12px;
      border: 1.5px solid var(--fp-border);
      background: var(--fp-bg);
      color: var(--fp-text-secondary);
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      transition: border-color 0.15s, background 0.15s, color 0.15s;

      &:hover {
        border-color: var(--fp-secondary);
        color: var(--fp-text);
      }

      &--active {
        border-color: var(--fp-primary);
        background: var(--fp-primary-soft);
        color: var(--fp-primary);
      }
    }

    .form-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }

    @media (max-width: 560px) {
      .form-grid { grid-template-columns: 1fr; }
    }

    .pw-row {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: 5px;
    }

    .detail-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 0;
      border-top: 1px solid var(--fp-border-subtle);
      border-bottom: 1px solid var(--fp-border-subtle);
    }

    .detail-label { font-size: 13px; color: var(--fp-text-secondary); }

    .profile-actions {
      margin-top: 18px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
  `],
})
export class ClientProfileComponent implements OnInit {
  saving = false;
  showPassword = false;
  contableNombre = '';
  responsableNombre = '';
  responsableCorreo = '';
  form = {
    id: localStorage.getItem('fp_id') ?? '',
    nombre: '',
    apellido: '',
    correo: localStorage.getItem('fp_email') ?? '',
    usuario: '',
    tipo: 'natural',
    password: ''
  };

  get userName(): string {
    return localStorage.getItem('fp_name') ?? 'Cliente';
  }
  get userEmail(): string {
    return localStorage.getItem('fp_email') ?? '';
  }
  get idAsignado(): string {
    return localStorage.getItem('fp_idasignado') ?? '';
  }

  constructor(
    private authService: AuthService,
    private router: Router,
    private http: HttpClient,
    private toast: ToastService,
    public theme: ThemeService
  ) {}

  ngOnInit(): void {
    const parts = this.userName.split(' ');
    this.form.nombre = parts[0] || '';
    this.form.apellido = parts.slice(1).join(' ') || '';

    const id = localStorage.getItem('fp_id');
    if (!id) return;
    this.http.post<any>(environment.url + 'getperfilcliente', { id }).subscribe({
      next: resp => {
        if (resp?.ok && resp.data) {
          const d = resp.data;
          this.form.nombre = d.nombre || this.form.nombre;
          this.form.apellido = d.apellido || this.form.apellido;
          this.form.correo = d.correo || this.form.correo;
          this.form.usuario = d.usuario || '';
          this.form.tipo = d.tipo || 'natural';
          this.contableNombre = d.contable?.nombre || '';
          this.responsableNombre = d.responsable?.nombre || '';
          this.responsableCorreo = d.responsable?.correo || '';
        }
      }
    });
  }

  setTheme(pref: ThemePreference): void {
    this.theme.setPreference(pref);
  }

  guardarPerfil(): void {
    if (this.saving || !this.form.nombre.trim()) return;
    this.saving = true;
    this.http.post<any>(environment.url + 'updatecliente', {
      id: this.form.id,
      nombre: this.form.nombre.trim(),
      apellido: this.form.apellido.trim(),
      correo: this.form.correo.trim(),
      usuario: this.form.usuario.trim(),
      tipo: this.form.tipo,
      password: this.form.password.trim() || undefined
    }).subscribe({
      next: resp => {
        this.saving = false;
        if (resp?.ok || resp?.success) {
          const fullName = `${this.form.nombre.trim()} ${this.form.apellido.trim()}`.trim();
          localStorage.setItem('fp_name', fullName);
          localStorage.setItem('fp_email', this.form.correo.trim());
          this.form.password = '';
          this.toast.show('Perfil actualizado correctamente.', 'success');
        } else {
          this.toast.show('No se pudo actualizar el perfil.', 'warning');
        }
      },
      error: () => {
        this.saving = false;
        this.toast.show('Error al actualizar el perfil.', 'danger');
      }
    });
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
