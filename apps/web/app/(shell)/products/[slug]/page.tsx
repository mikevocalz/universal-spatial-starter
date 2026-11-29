import { SEED_PRODUCTS } from '@acme/assets/seed/catalog';
import { ProductScreen } from '@acme/app/screens/roots/ProductScreen';

type Params = { params: Promise<{ slug: string }> };

// The root layout requires static output (ensureStatic = 'navigation'), which
// needs at least one parameter set: the seed catalog's handles. A handle
// published later is generated on its first request. The product itself is
// read in the browser, so an approved or swapped model shows on the next
// load (docs/evidence/W5/DECISIONS.md, D4).
export function generateStaticParams() {
  return SEED_PRODUCTS.map((product) => ({ slug: product.slug }));
}

export default async function Page({ params }: Params) {
  const { slug } = await params;
  // Keyed so moving between two products starts a fresh read.
  return <ProductScreen key={slug} handle={slug} />;
}

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  const seed = SEED_PRODUCTS.find((product) => product.slug === slug);
  return seed ? { title: seed.title, description: seed.designNote } : {};
}
