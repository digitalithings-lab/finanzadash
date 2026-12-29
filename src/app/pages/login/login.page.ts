import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from 'src/app/services/auth.service';
import { ThemeService } from 'src/app/services/theme.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: false,
})
export class LoginPage implements OnInit {
  loginForm: FormGroup;
  mode: 'client' | 'staff' = 'client';
  isLoading = false;
  showPassword = false;
  error = '';

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private authService: AuthService,
    public theme: ThemeService,
  ) {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required]],
      password: ['', Validators.required],
    });
  }

  ngOnInit(): void {
    const user = this.authService.currentUser;
    if (user) {
      this.router.navigate([user.role === 'accountant' ? '/accountant/portfolio' : '/client/dashboard']);
    }
  }

  setMode(mode: 'client' | 'staff'): void {
    this.mode = mode;
    this.error = '';
  }

  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  login(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    const userInput = String(this.loginForm.value.email || '').trim();
    const password = String(this.loginForm.value.password || '');
    const payload = { user: userInput, password };

    this.isLoading = true;
    this.error = '';

    const primary$ = this.mode === 'client'
      ? this.authService.loginClient(payload)
      : this.authService.loginStaff(payload);

    primary$.subscribe({
      next: resp => {
        if (resp?.success === true && resp?.usuario) {
          this.handleSuccess(resp.usuario, this.mode === 'staff' ? 'accountant' : 'client', userInput);
        } else {
          this.tryFallbackLogin(payload);
        }
      },
      error: err => {
        if (err?.status === 401 || err?.status === 404) {
          this.tryFallbackLogin(payload);
        } else {
          this.isLoading = false;
          this.error = 'No pudimos conectar con el servidor. Verifica tu conexión e intenta de nuevo.';
        }
      },
    });
  }

  private tryFallbackLogin(payload: { user: string; password: string }): void {
    const fallbackMode: 'client' | 'staff' = this.mode === 'client' ? 'staff' : 'client';
    const fallback$ = fallbackMode === 'client'
      ? this.authService.loginClient(payload)
      : this.authService.loginStaff(payload);

    fallback$.subscribe({
      next: resp => {
        if (resp?.success === true && resp?.usuario) {
          this.handleSuccess(resp.usuario, fallbackMode === 'staff' ? 'accountant' : 'client', payload.user);
        } else {
          this.isLoading = false;
          this.error = 'Usuario o contraseña incorrectos. Verifica tus credenciales.';
        }
      },
      error: err => {
        this.isLoading = false;
        this.error =
          err?.status === 401
            ? 'Usuario o contraseña incorrectos. Verifica tus credenciales.'
            : 'No pudimos conectar con el servidor. Intenta nuevamente.';
      },
    });
  }

  private handleSuccess(usuario: any, role: 'client' | 'accountant', loginInput: string): void {
    this.isLoading = false;
    const fullName = `${usuario.nombre || ''} ${usuario.apellido || ''}`.trim() || loginInput;
    const tenantId =
      role === 'accountant'
        ? String(usuario.idcreador || usuario.id || '')
        : String(usuario.idasignado || '');

    this.authService.setSession({
      id: String(usuario.id),
      name: fullName,
      email: loginInput,
      role,
      idasignado: String(usuario.idasignado ?? tenantId),
      tenantId,
      subRole: role === 'accountant' ? (usuario.role || 'Administrador') : 'Cliente',
    });

    this.router.navigate([role === 'accountant' ? '/accountant/portfolio' : '/client/dashboard']);
  }
}
