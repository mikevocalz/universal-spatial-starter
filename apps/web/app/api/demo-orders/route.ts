import { demoOrderHistory, enabled, newDemoCart } from '@acme/payload/demo/orders';

export const POST = newDemoCart;


export async function GET(req: Request) {
  if (!enabled()) return new Response(null, { status: 404 });
  const { demoCustomer } = await import('@acme/payload/demo/account');
  return demoOrderHistory(await demoCustomer(req));
}
