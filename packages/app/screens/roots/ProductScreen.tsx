'use client';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { Photo } from '@acme/ui/Photo';
import { H1, H2, Main, P, ScrollView, Section, Text, View } from '@acme/ui/tw';
import { ProductModelStage } from '@acme/spatial/product-model';
import { contentCopy } from '../../content/copy';
import { fetchProduct, type Load } from '../../content/load';
import { contentOrigin } from '../../content/origin';
import type { ProductView } from '../../content/model';
import { photoSource, SectionList } from '../../content/PageSections';
import { LoadFailed, PageSkeleton, ProductMissing } from '../../content/states';
import { useLoad } from '../../content/use-load';
import { formatDimensions } from '../../storefront/dimensions';

const display = 'font-display text-text';
const reading = 'font-sans text-text';
const action =
  'min-h-12 items-center justify-center self-start bg-cta px-7 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

/**
 * A product's page from its Payload content: gallery, design note,
 * dimensions, materials, the approved 3D model and the merchant's blocks.
 * Price, stock and the bag come from Medusa (ATELIER Prompt 3, M5); until
 * then the ordering panel sends the customer to a designer.
 */
function ProductBody({ product }: { product: ProductView }) {
  const [lead, ...rest] = product.gallery;
  return (
    <Main className="w-full max-w-content-wide gap-16 self-center px-4 pb-24 pt-8 md:px-10">
      <View className="gap-10 lg:flex-row lg:items-start">
        <View className="gap-6 lg:basis-7/12">
          {lead ? <Photo image={photoSource(lead)} alt={lead.alt} className="aspect-[4/5] w-full bg-surface-sunken" sizes="(min-width: 64rem) 55vw, 100vw" priority /> : null}
          {product.model ? (
            <Section aria-labelledby="product-model" className="gap-3">
              <H2 id="product-model" className={`${display} my-0 text-xl font-semibold`}>{contentCopy.modelHeading}</H2>
              <ProductModelStage model={product.model} label={contentCopy.modelLabel(product.title)} unavailable={contentCopy.modelUnavailable} />
            </Section>
          ) : null}
          {rest.map((image, i) => (
            <Photo key={i} image={photoSource(image)} alt={image.alt} className="aspect-[3/2] w-full bg-surface-sunken" sizes="(min-width: 64rem) 55vw, 100vw" />
          ))}
        </View>

        <Section aria-labelledby="product-title" className="gap-6 lg:sticky lg:top-6 lg:min-w-0 lg:flex-1">
          {product.collection ? <Text className={`${reading} text-sm text-text-muted`}>{product.collection}</Text> : null}
          <H1 id="product-title" className={`${display} my-0 text-4xl font-bold leading-none md:text-5xl`}>{product.title}</H1>
          <P className={`${reading} my-0 text-lg leading-relaxed`}>{product.designNote}</P>

          {product.dimensionsMm ? (
            <View className="gap-1">
              <Text className={`${reading} text-sm font-semibold`}>{contentCopy.dimensionsLabel}</Text>
              <Text className={`${reading} text-base text-text-muted`}>{formatDimensions(product.dimensionsMm)}</Text>
            </View>
          ) : null}

          {product.materials.length > 0 ? (
            <View className="gap-2">
              <Text className={`${reading} text-sm font-semibold`}>{contentCopy.materialsLabel}</Text>
              <View className="border-t border-border">
                {product.materials.map((m) => (
                  <View key={m.key} className="min-h-14 flex-row items-center gap-4 border-b border-border px-1">
                    {m.swatch ? <Photo image={photoSource(m.swatch)} alt="" className="h-10 w-10 bg-surface-sunken" sizes="40px" /> : <View className="h-10 w-10 bg-surface-sunken" />}
                    <Text className={`${reading} flex-1 text-base`}>{m.name}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {product.care ? (
            <View className="gap-1">
              <Text className={`${reading} text-sm font-semibold`}>{contentCopy.careLabel}</Text>
              <Text className={`${reading} text-base leading-relaxed text-text-muted`}>{product.care}</Text>
            </View>
          ) : null}

          <View className="gap-3 border-t border-border pt-6">
            <Text className={`${reading} text-sm font-semibold`}>{contentCopy.orderingHeading}</Text>
            <Text className={`${reading} text-base leading-relaxed text-text-muted`}>{contentCopy.orderingBody}</Text>
            <Link href="/inbox">
              <View className={action}>
                <Text className="font-sans text-base font-semibold text-on-cta">{contentCopy.orderingAction}</Text>
              </View>
            </Link>
          </View>
        </Section>
      </View>
      <SectionList sections={product.sections} />
    </Main>
  );
}

export function ProductScreen({ handle, initial }: { handle: string; initial?: Load<ProductView> }) {
  const { load, retry } = useLoad(initial, () => fetchProduct(contentOrigin(), handle, Platform.OS === 'web' ? 'web' : 'app'));
  return (
    <ScrollView className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
      {load.state === 'ready' ? <ProductBody product={load.value} /> : load.state === 'missing' ? <ProductMissing /> : load.state === 'error' ? <LoadFailed onRetry={retry} /> : <PageSkeleton />}
    </ScrollView>
  );
}
