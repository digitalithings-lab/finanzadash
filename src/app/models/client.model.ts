export interface Client {
  id: string;
  name: string;
  businessName: string;
  logoUrl: string;
  email: string;
  usuario?: string;
  tipo?: 'natural' | 'juridica' | string;
  responsable?: string | null;
  pendingDocuments: string[];
  docsPendientes?: number;
  ingresos?: number;
  egresos?: number;
  utilidad?: number;
  etapa?: string;
  cxcPendiente?: number;
  cxpPendiente?: number;
}
