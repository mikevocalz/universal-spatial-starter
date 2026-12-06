import { demoOrder, enabled } from '@acme/payload/demo/orders';

async function handle(req: Request, { params }: { params: Promise<{ receipt: string }> }) {
  const needsCustomer = enabled() && req.method === 'POST' && req.headers.get('x-atelier-demo') === 'order';
  const customer = needsCustomer ? await (await import('@acme/payload/demo/account')).demoCustomer(req) : null;
  return demoOrder(req, (await params).receipt, customer);
}
export { handle as GET, handle as POST };
