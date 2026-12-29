import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Client } from '../../../models/client.model';
import { AuthService } from '../../../services/auth.service';
import { ClientService, FirmSummary } from '../../../services/client.service';
import { ThemeService } from '../../../services/theme.service';

@Component({
  selector: 'app-portfolio',
  templateUrl: './portfolio.page.html',
  styleUrls: ['./portfolio.page.scss'],
  standalone: false,
})
export class PortfolioPage implements OnInit {
  searchQuery = '';
  tipoFilter: 'all' | 'natural' | 'juridica' = 'all';
  loading = true;
  clients: Client[] = [];
  summary: FirmSummary | null = null;

  get staffName(): string {
    return localStorage.getItem('fp_name') || 'Equipo Contable';
  }

  get staffRole(): string {
    return localStorage.getItem('fp_subrole') || 'Contable';
  }

  constructor(
    private clientService: ClientService,
    private authService: AuthService,
    private router: Router,
    public theme: ThemeService
  ) {}

  ngOnInit(): void {
    this.clientService.firmSummary$.subscribe(s => (this.summary = s));
    this.refresh();
  }

  refresh(): void {
    this.loading = true;
    this.clientService.loadClients().subscribe({
      next: list => {
        this.loading = false;
        this.clients = list;
      },
      error: () => {
        this.loading = false;
      },
    });
  }

  getFilteredClients(): Client[] {
    let list = this.searchQuery.trim()
      ? this.clientService.searchClients(this.searchQuery)
      : this.clients;
    if (this.tipoFilter !== 'all') {
      list = list.filter(c => (c.tipo || 'natural').toLowerCase() === this.tipoFilter);
    }
    return list;
  }

  selectClient(client: Client): void {
    this.clientService.selectClient(client);
    this.router.navigate(['/accountant/workspace/dashboard']);
  }

  stageLabel(etapa?: string): string {
    const map: Record<string, string> = {
      documentos: 'Documentos',
      registro: 'Registro',
      revision: 'Revisión',
      cierre: 'Cierre',
      declaracion: 'Declaración',
    };
    return map[(etapa || '').toLowerCase()] || 'Documentos';
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(amount) || 0);
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
