import { createContext } from 'react';
import type { AdminOverview } from './overview';

export const AdminOverviewContext = createContext<AdminOverview | null>(null);

export const AdminPrincipalContext = createContext<string | null>(null);
