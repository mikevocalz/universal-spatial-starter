import { use, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { payloadTransport } from '@acme/app/account/auth-client';
import { ModelPreview } from '@acme/spatial/model-preview';
import { Button } from '@acme/ui/Button';
import { ScrollView } from '@acme/ui/scroll-view';
import { H1, H2, Text, View } from '@acme/ui/tw';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { AdminPrincipalContext } from '../../admin/context';

type Product = { id: number | string; title: string; spatialModel?: { bunnyUrl?: string; status?: string } | null };

export default function AdminProducts() {
  const principal = use(AdminPrincipalContext);
  return principal ? <Directory key={principal} /> : null;
}

function Directory() {
  const store = useInstanceStore(() => ({ page: 1, pages: 1, retry: 0, selected: null as Product | null,
    products: [] as Product[], notice: '' }));
  const { page, pages, retry, selected, products, notice } = useStore(store);
  useFocusEffect(useCallback(() => {
    const abort = new AbortController();
    store.setState({ selected: null, products: [], notice: 'Loading products…' });
    void (async () => {
      const transport = payloadTransport();
      const url = new URL('/payload-api/products', transport.baseUrl);
      url.search = new URLSearchParams({ page: String(page), limit: '20', depth: '1', draft: 'true', sort: 'handle',
        'select[title]': 'true', 'select[spatialModel]': 'true' }).toString();
      const response = await fetch(url.toString(), { headers: await transport.headers?.(), credentials: transport.credentials,
        signal: abort.signal, redirect: 'error', cache: 'no-store' });
      if (!response.ok) throw Error();
      const data = await response.json();
      if (!Array.isArray(data.docs)) throw Error();
      if (!abort.signal.aborted) store.setState({ products: data.docs, pages: data.totalPages, notice: data.docs.length ? '' : 'No products found.' });
    })().catch(() => { if (!abort.signal.aborted) store.setState({ notice: 'Could not load the product catalog.' }); });
    return () => { abort.abort(); store.setState({ selected: null, products: [], notice: '' }); };
  }, [page, retry, store]));
  return <ScrollView contentInsetAdjustmentBehavior="automatic"><View className="gap-4 p-5">
    <H1 className="text-3xl font-semibold text-text">Products</H1>
    {selected ? <>
      <Button title="Back to products" onPress={() => store.setState({ selected: null })} />
      <H2>{selected.title}</H2>
      {selected.spatialModel?.bunnyUrl ? <ModelPreview url={selected.spatialModel.bunnyUrl} label={selected.title} /> : <Text>No model attached.</Text>}
    </> : <>
      {notice && <Text>{notice}</Text>}
      {notice.startsWith('Could not') && <Button title="Retry" onPress={() => store.setState({ retry: retry + 1 })} />}
      {products.map(product => <Button key={product.id} title={product.title} onPress={() => store.setState({ selected: product })} />)}
      {page > 1 && <Button title="Previous page" onPress={() => store.setState({ page: page - 1 })} />}
      {page < pages && <Button title="Next page" onPress={() => store.setState({ page: page + 1 })} />}
    </>}
  </View></ScrollView>;
}
