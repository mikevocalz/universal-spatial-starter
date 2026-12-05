type Customer = Readonly<{ id: string; name: string; email: string }>;
export type CustomersPage = Readonly<{ page: number; customers: readonly Customer[]; hasNextPage: boolean }>;
export type CustomersResult = { kind: 'ready'; data: CustomersPage } | { kind: 'denied' | 'error' };

export function parseCustomersPage(input: unknown, principal: string, page: number): CustomersPage | null {
  if (!input || typeof input !== 'object' || !principal ||
      !('principalId' in input) || input.principalId !== principal ||
      !('page' in input) || input.page !== page ||
      !('hasNextPage' in input) || typeof input.hasNextPage !== 'boolean' ||
      !('customers' in input) || !Array.isArray(input.customers) || input.customers.length > 20) return null;
  const customers: Customer[] = [];
  const ids = new Set<string>();
  for (const row of input.customers as unknown[]) {
    if (!row || typeof row !== 'object' || !('id' in row) || typeof row.id !== 'string' || !row.id || ids.has(row.id) ||
        !('name' in row) || typeof row.name !== 'string' || !('email' in row) || typeof row.email !== 'string' || !row.email) return null;
    ids.add(row.id);
    customers.push({ id: row.id, name: row.name, email: row.email });
  }
  return { page, customers, hasNextPage: input.hasNextPage };
}

type Transport = {
  baseUrl: string;
  credentials?: RequestCredentials;
  headers?: () => Promise<Record<string, string>>;
};

/** The fixed path is bound to the same Payload origin as the admin overview. */
export async function fetchAdminCustomers(
  transport: Transport, principal: string, page: number, signal: AbortSignal, request = fetch, term = '',
): Promise<CustomersResult> {
  try {
    const headers = await transport.headers?.();
    if (signal.aborted) return { kind: 'error' };
    const path = '/payload-api/admin-workspace/customers';
    const response = await request(new URL(term ? `${path}/search` : `${path}?page=${page}`, transport.baseUrl).toString(), {
      ...(term ? {
        headers: { ...headers, 'Content-Type': 'application/json' },
        method: 'POST', body: JSON.stringify({ page, term }),
      } : { method: 'GET', headers }),
      credentials: transport.credentials, redirect: 'error', cache: 'no-store', signal,
    });
    if (response.status === 401 || response.status === 403) return { kind: 'denied' };
    const data = response.ok ? parseCustomersPage(await response.json(), principal, page) : null;
    return data ? { kind: 'ready', data } : { kind: 'error' };
  } catch {
    return { kind: 'error' };
  }
}
