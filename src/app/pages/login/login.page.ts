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
      this.router.navigate(['/client/dashboard']);
    }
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

    this.authService.loginClient(payload).subscribe({
      next: resp => {
        if (resp?.success === true && resp?.usuario) {
          this.handleSuccess(resp.usuario, userInput);
        } else {
          this.isLoading = false;
          this.error = 'Usuario o contraseña incorrectos. Verifica tus credenciales.';
        }
      },
      error: err => {
        this.isLoading = false;
        this.error =
          err?.status === 401 || err?.status === 404
            ? 'Usuario o contraseña incorrectos. Verifica tus credenciales.'
            : 'No pudimos conectar con el servidor. Verifica tu conexión e intenta de nuevo.';
      },
    });
  }

  private handleSuccess(usuario: any, loginInput: string): void {
    this.isLoading = false;
    const fullName = `${usuario.nombre || ''} ${usuario.apellido || ''}`.trim() || loginInput;
    const tenantId = String(usuario.idasignado || '');

    this.authService.setSession({
      id: String(usuario.id),
      name: fullName,
      email: loginInput,
      role: 'client',
      idasignado: tenantId,
      tenantId,
      subRole: 'Cliente',
    });

    this.router.navigate(['/client/dashboard']);
  }
}
