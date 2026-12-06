import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { JournalArticle } from '../../../../components/journal/JournalRead';
import { Script } from '@acme/ui/html/elements';
import { journalArticleJsonLd, journalOrigin } from '@acme/payload/journal/seo';
import { journalReadEnabled, journalPost, journalThread } from '../../../../lib/journal';

type Props = { params: Promise<{slug:string}> };
export function generateStaticParams() {
  // This impossible public slug is a static validation sample for Next.
  return [{ slug:'_journal' }];
}
export default function Page(props: Props) {
  if (!journalReadEnabled()) notFound();
  return <Suspense><ArticleRoute {...props}/></Suspense>;
}
async function ArticleRoute({ params }: Props) {
  const { slug } = await params;
  if (slug === '_journal') notFound();
  const [story, thread] = await Promise.all([journalPost(slug), journalThread(slug)]);
  if (!story) notFound();
  return <>
    <Script type="application/ld+json">{journalArticleJsonLd(story, journalOrigin(process.env.ATELIER_SITE_ORIGIN))}</Script>
    <JournalArticle story={story} thread={thread}/>
  </>;
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (slug === '_journal') return { robots: { index: false, follow: false } };
  const story = await journalPost(slug);
  return story ? { title:story.title, description:story.excerpt || story.deck,
    alternates:{ canonical:'/blog/' + story.slug },
    openGraph:{ type:'article', title:story.title, publishedTime:story.publishedAt, modifiedTime:story.modifiedAt } } :
    { robots:{ index:false, follow:false } };
}
