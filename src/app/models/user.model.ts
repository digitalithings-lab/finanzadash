export type UserRole = 'accountant' | 'client';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  idasignado: string;
  tenantId?: string;
  subRole?: string;
}
