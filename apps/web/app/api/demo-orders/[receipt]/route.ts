import { demoOrder } from '@acme/payload/demo/orders';

async function handle(req: Request, { params }: { params: Promise<{ receipt: string }> }) {
  return demoOrder(req, (await params).receipt);
}
export { handle as GET, handle as POST };
