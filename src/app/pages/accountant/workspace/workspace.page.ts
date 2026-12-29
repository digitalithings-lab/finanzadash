import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Client } from '../../../models/client.model';
import { AuthService } from '../../../services/auth.service';
import { ClientService } from '../../../services/client.service';
import { ThemeService } from '../../../services/theme.service';

@Component({
  selector: 'app-workspace',
  templateUrl: './workspace.page.html',
  styleUrls: ['./workspace.page.scss'],
  standalone: false,
})
export class WorkspacePage implements OnInit {
  client: Client | null = null;
  peachtreeModalOpen = false;

  get tenantId(): string {
    return this.authService.tenantId;
  }

  constructor(
    private clientService: ClientService,
    private authService: AuthService,
    private router: Router,
    public theme: ThemeService
  ) {}

  ngOnInit(): void {
    this.clientService.selectedClient$.subscribe(c => {
      this.client = c;
      if (!c) this.router.navigate(['/accountant/portfolio']);
    });
  }

  goBack(): void {
    this.clientService.clearSelection();
    this.router.navigate(['/accountant/portfolio']);
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
